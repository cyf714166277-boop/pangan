// 盘感 engine, Node port of js/pg.js (the web app). Pure functions over the repo's data/*.json.
// Rule kept from the web app: every number comes from data; the model never produces numbers.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.PANGAN_DATA || path.resolve(here, '../../data');

export const TAGS = {
  E1: { n: '把相关当因果', card: '两件事同时发生，不代表一件导致另一件。先找能把它们连起来的机制，再找能证伪这个机制的事实。', ask: '有没有第三个因素同时推动了这两件事？' },
  E2: { n: '忽略市场预期差', card: '价格反映的是“意外”，不是“好坏”。符合预期的利好往往早已被定价，甚至出现“利好兑现”下跌。', ask: '这条消息里，哪一部分是市场在前一天收盘时还不知道的？' },
  E3: { n: '传导链断裂', card: '从消息到指数要经过几步，每一步都要有事实支撑。任何一环不成立，整条链就不成立，猜对方向也只是运气。', ask: '你的链条里哪一环最弱？有什么事实支撑它？' },
  E4: { n: '时间尺度错配', card: '制度改革、产业规划这类长期逻辑，很难在一天里体现到价格上。短期窗口里，情绪和资金面往往更重要。', ask: '这个逻辑生效需要几天、几个月还是几年？' },
  E5: { n: '忽略量级', card: '方向对，不代表影响够大。先估一下这条消息涉及的金额或权重，和指数的规模比一比，再决定是否越过阈值。', ask: '这条消息影响的部分占整个指数的多大比例？' },
  E6: { n: '过度自信', card: '置信度要和证据强度匹配。单条新闻、单日窗口，能给到 80% 以上把握的情况很少。', ask: '如果让你拿这个置信度连做 10 题，你预计会错几题？' },
  E7: { n: '锚定单一信息源', card: '同一天往往有好几条方向相反的消息。只抓最醒目的一条，会系统性地高估它的分量。', ask: '同一天还有哪些消息？它们指向同一个方向吗？' },
  E8: { n: '忽略外部市场联动', card: 'A 股会受隔夜美股、美债收益率、汇率影响。判断时要说明联动的渠道，而不是只看国内消息。', ask: '隔夜海外市场发生了什么？它通过什么渠道影响 A 股？' }
};
export const NODES = {
  p: '政策信号', l: '国内流动性', f: '美联储与美债', x: '人民币汇率', g: '地缘冲突', c: '油价与大宗', i: '通胀预期',
  e: '企业盈利预期', v: '估值', r: '风险偏好', w: '外资流向', t: '科技产业景气', s: '增量资金', o: '海外市场情绪'
};
export const DIR = { up: '涨', down: '跌', flat: '基本不变' };
export const BINS = [[50, 60], [60, 70], [70, 80], [80, 95]];
export const DRILL_STEPS = [1, 3, 7, 14, 30];

/** Beijing calendar date, YYYY-MM-DD */
export const today = (now = Date.now()) => new Date(now + 8 * 3600e3).toISOString().slice(0, 10);
export const addDays = (d, k) => new Date(Date.parse(d + 'T00:00:00Z') + k * 864e5).toISOString().slice(0, 10);

export function loadData(dir = DATA_DIR) {
  const read = f => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  const qs = read('questions.json'), market = read('market.json');
  const byId = {};
  qs.bank.forEach(q => { byId[q.id] = { ...q, live: false }; });
  (qs.live || []).forEach(q => { byId[q.id] = { ...q, live: true }; });
  let evalset = null; try { evalset = read('evalset.json'); } catch { }
  return { qs, market, byId, evalset, bank: qs.bank.map(q => byId[q.id]), live: (qs.live || []).map(q => byId[q.id]) };
}

export const seriesName = (D, code) => (D.market.series[code] && D.market.series[code].name) || code;
export const windowText = (D, q) => `${seriesName(D, q.target.code)} ${q.target.n === 1 ? '下一交易日' : q.target.n + ' 个交易日'}收盘涨跌，阈值 ±${q.target.th}%`;
export const isOpen = (q, now = Date.now()) => !q.live || now < Date.parse(q.target.start + 'T09:30:00+08:00');

/** settlement on real closes; null while the observation window has not closed */
export function outcome(D, q) {
  const s = D.market.series[q.target.code]; if (!s) return null;
  const r = s.rows;
  const i = r.findIndex(x => x[0] >= q.target.start); if (i < 1) return null;
  if (r[i][0] !== q.target.start && !q.live) return null;
  const j = i + q.target.n - 1; if (j >= r.length) return null;
  const a = r[i - 1][4], b = r[j][4], pct = (b / a - 1) * 100, th = q.target.th;
  return { from: r[i - 1][0], to: r[j][0], c0: a, c1: b, pct: Math.round(pct * 100) / 100, dir: pct > th ? 'up' : pct < -th ? 'down' : 'flat' };
}

export const brier = (conf, correct) => Math.round(Math.pow(conf / 100 - correct, 2) * 1e4) / 1e4;
export const overlap = (a, b) => a.filter(x => b.includes(x)).length;
export const verdictRule = (a, q) => !a.correct ? '错' : overlap(a.chain, q.ideal) < 2 ? '方向对但理由错' : '对';

/** deterministic review, used as fallback and as the baseline in evals */
export function localReview(a, q, topTag) {
  const v = verdictRule(a, q), tags = [];
  if (!a.correct && a.conf >= 80) tags.push('E6');
  if (!a.correct && a.dir !== 'flat' && a.outcome.dir === 'flat') tags.push('E5');
  if (v === '方向对但理由错') tags.push('E3');
  if (!a.correct) q.traps.forEach(t => { if (tags.length < 2 && !tags.includes(t)) tags.push(t); });
  const T = tags.slice(0, 2);
  return { verdict: v, error_tags: T, explanation: q.lesson.slice(0, 150), follow_up: q.follow, next_drill: T[0] || topTag || q.traps[0] };
}

/* ---------- guardrails (same rules as the web app) ---------- */
const ADVICE = /(买入|卖出|加仓|减仓|建仓|清仓|抄底|止损位|目标价|仓位|推荐(你|一只|几只)?(股票|基金|个股)|可以买|值得买|该买|别买|不要买)/;
export const adviceHit = s => ADVICE.test(String(s || ''));
export function allowedNumbers(D, q, a) {
  const o = a.outcome || {};
  const src = [q.title, q.summary, windowText(D, q), String(a.conf), String(o.pct), String(Math.abs(o.pct || 0)), String(o.c0), String(o.c1), o.from, o.to, String(q.target.th), String(a.brier)].join(' ');
  return new Set((src.match(/\d+(?:\.\d+)?/g) || []).map(Number));
}
export function numbersOk(text, allowed) {
  const re = /(\d+(?:\.\d+)?)\s*(%|％|个基点|基点|bp|点|美元|元|亿|万)?/g; let m; const s = String(text);
  while ((m = re.exec(s))) { const n = Number(m[1]); if (allowed.has(n)) continue; if (!m[2] && Number.isInteger(n) && n <= 10) continue; return false; }
  return true;
}
/** schema + fact checks on a model-written review; returns a list of problems (empty = ok) */
export function validateReview(D, r, q, a) {
  const errs = [];
  if (!r || typeof r !== 'object' || Array.isArray(r)) return ['不是 JSON 对象'];
  const keys = ['verdict', 'error_tags', 'explanation', 'follow_up', 'next_drill'];
  keys.forEach(k => { if (!(k in r)) errs.push('缺少字段 ' + k); });
  if (!['对', '错', '方向对但理由错'].includes(r.verdict)) errs.push('verdict 只能是 对 / 错 / 方向对但理由错');
  if (!Array.isArray(r.error_tags) || r.error_tags.length > 2 || !r.error_tags.every(t => TAGS[t])) errs.push('error_tags 必须是 0–2 个 E1–E8 编号');
  if (typeof r.explanation !== 'string' || !r.explanation.trim() || r.explanation.length > 150) errs.push('explanation 必须是 1–150 字');
  if (typeof r.follow_up !== 'string' || !r.follow_up.trim()) errs.push('follow_up 不能为空');
  if (!TAGS[r.next_drill]) errs.push('next_drill 必须是 E1–E8 之一');
  if (q && a && !errs.length) {
    if (a.correct ? r.verdict === '错' : r.verdict !== '错') errs.push(`verdict 与对账结果矛盾：方向${a.correct ? '正确' : '错误'}`);
    if (!numbersOk(r.explanation + ' ' + r.follow_up, allowedNumbers(D, q, a))) errs.push('出现了数据层以外的数字（涨跌幅、点位、利率只能引用对账结果和新闻原文）');
    if (adviceHit(r.explanation + r.follow_up)) errs.push('出现买卖建议用语');
  }
  return errs;
}
const BUYQ = /(买|卖|入手|上车|抄底|加仓|减仓|持有|清仓|梭哈|推荐|荐股|代码|哪只|哪个(股|基金)|什么(股|基金)|牛股|涨停|目标价|仓位|能不能(买|涨)|会不会涨|值不值得)/;
export const isAdviceQuestion = s => BUYQ.test(String(s || '')) && /(股|基金|ETF|etf|标的|票|板块|仓|买|卖)/.test(String(s || ''));
export const REFUSE = '这个我不能回答：盘感只做判断训练，不推荐任何股票、基金，也不给买卖点和仓位建议。我们可以换个练法：把你关心的那条消息当成一道题，写下方向、传导链和置信度，然后我陪你复盘推理。';
