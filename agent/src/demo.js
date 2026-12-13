// A scripted stand-in for the model, so the full loop (MCP tools, memory, validation, tracing) can be
// run and tested with no API key. It follows the same workflow the coach prompt asks a real model for.
import { NODES } from './engine.js';

const last = (log, role) => [...log].reverse().find(m => m.role === role);
const lastToolResult = log => { const m = log[log.length - 1]; return m && m.role === 'tool' ? m.results[0] : null; };
const parse = t => { try { return JSON.parse(t); } catch { return null; } };

export function parseAnswer(text) {
  const dir = /基本不变|不变|持平|平/.test(text) ? 'flat' : /跌|下行|利空/.test(text) ? 'down' : /涨|上行|利好/.test(text) ? 'up' : null;
  const hits = Object.entries(NODES).map(([k, n]) => [k, text.indexOf(n)]).filter(([, i]) => i >= 0).sort((a, b) => a[1] - b[1]).map(([k]) => k);
  const m = text.match(/(\d{2})\s*%?/); const conf = m ? Number(m[1]) : null;
  return { dir, chain: hits.slice(0, 4), conf: conf && conf >= 50 && conf <= 95 ? conf : null };
}

export async function demoPolicy({ log }) {
  const r = lastToolResult(log), u = last(log, 'user');
  const lastCall = (() => { const a = last(log, 'assistant'); return a && a.calls[0] ? a.calls[0] : null; })();
  if (!r) {
    if (/开始|来一题|下一题/.test(u.text)) return { calls: [{ name: 'get_learner_profile', input: {} }] };
    const ans = parseAnswer(u.text), qid = demoPolicy.qid;
    if (!qid) return { text: '说“开始”来一道题。' };
    if (!ans.dir || ans.chain.length < 2 || !ans.conf) return { text: `还差一点：请给出方向（涨/跌/基本不变）、至少两步传导链（例如“美联储与美债 → 人民币汇率 → 外资流向”）和置信度（50–95）。` };
    return { calls: [{ name: 'submit_judgement', input: { qid, dir: ans.dir, chain: ans.chain, conf: ans.conf, reason: u.text.slice(0, 60) } }] };
  }
  const data = parse(r.text);
  if (lastCall.name === 'get_learner_profile') {
    const mode = data.due_drills.length ? 'drill' : 'today';
    return { calls: [{ name: 'pick_question', input: { mode } }] };
  }
  if (lastCall.name === 'pick_question') {
    if (r.isError) return { calls: [{ name: 'pick_question', input: { mode: 'today' } }] };
    demoPolicy.qid = data.qid;
    return { text: `${data.drill_tag ? '先复习一下你到期的错因 ' + data.drill_tag + '。' : '今天这题：'}\n【${data.title}】（${data.published}，${data.source}）\n${data.summary}\n观察：${data.window}\n请给出方向、2–4 步传导链和置信度。` };
  }
  if (lastCall.name === 'submit_judgement') {
    if (r.isError) return { text: '提交没成功：' + r.text };
    if (!data.settled) { demoPolicy.qid = null; return { text: data.message }; }
    demoPolicy.sub = data;
    const tags = data.correct ? [] : data.teaching.traps.slice(0, 1).map(t => t.slice(0, 2));
    return { calls: [{ name: 'record_review', input: { qid: data.qid, verdict: data.verdict_rule, error_tags: tags, explanation: data.teaching.lesson.slice(0, 140), follow_up: data.teaching.socratic, next_drill: tags[0] || data.teaching.traps[0].slice(0, 2) } }] };
  }
  if (lastCall.name === 'record_review') {
    const s = demoPolicy.sub; demoPolicy.qid = null;
    const o = s.outcome;
    return { text: `对账：${o.from} 收盘 ${o.close_before} → ${o.to} 收盘 ${o.close_after}，${o.pct}%，判定“${o.result}”。你${s.correct ? '判断对了' : '判断错了'}，Brier ${s.brier}（越低越好）。\n${s.teaching.lesson}\n追问：${s.teaching.socratic}` };
  }
  return { text: '好的。' };
}
