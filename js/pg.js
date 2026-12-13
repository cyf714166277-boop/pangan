/* 盘感 · engine: question bank, settlement, Brier & calibration, error tags, spaced drills, streak,
   storage (artifact db with local fallback), telemetry, AI review with schema check + local fallback.
   Everything numeric is computed here from data/market.json; the model never produces numbers. */
var PG = window.PG = {};
(function () {
  const { esc } = Q;
  const KEY = 'pangan-v1';
  PG.PROMPT_VERSION = 'review-v1.0';

  /* ---------- fixed vocabularies ---------- */
  PG.TAGS = {
    E1: { n: '把相关当因果', c: '#E0654A', card: '两件事同时发生，不代表一件导致另一件。先找能把它们连起来的机制，再找能证伪这个机制的事实。', ask: '有没有第三个因素同时推动了这两件事？' },
    E2: { n: '忽略市场预期差', c: '#F2B544', card: '价格反映的是“意外”，不是“好坏”。符合预期的利好往往早已被定价，甚至出现“利好兑现”下跌。', ask: '这条消息里，哪一部分是市场在前一天收盘时还不知道的？' },
    E3: { n: '传导链断裂', c: '#3C8C88', card: '从消息到指数要经过几步，每一步都要有事实支撑。任何一环不成立，整条链就不成立，猜对方向也只是运气。', ask: '你的链条里哪一环最弱？有什么事实支撑它？' },
    E4: { n: '时间尺度错配', c: '#4C5C8F', card: '制度改革、产业规划这类长期逻辑，很难在一天里体现到价格上。短期窗口里，情绪和资金面往往更重要。', ask: '这个逻辑生效需要几天、几个月还是几年？' },
    E5: { n: '忽略量级', c: '#7FA37A', card: '方向对，不代表影响够大。先估一下这条消息涉及的金额或权重，和指数的规模比一比，再决定是否越过阈值。', ask: '这条消息影响的部分占整个指数的多大比例？' },
    E6: { n: '过度自信', c: '#B9472F', card: '置信度要和证据强度匹配。单条新闻、单日窗口，能给到 80% 以上把握的情况很少。', ask: '如果让你拿这个置信度连做 10 题，你预计会错几题？' },
    E7: { n: '锚定单一信息源', c: '#8E7489', card: '同一天往往有好几条方向相反的消息。只抓最醒目的一条，会系统性地高估它的分量。', ask: '同一天还有哪些消息？它们指向同一个方向吗？' },
    E8: { n: '忽略外部市场联动', c: '#666D85', card: 'A 股会受隔夜美股、美债收益率、汇率影响。判断时要说明联动的渠道，而不是只看国内消息。', ask: '隔夜海外市场发生了什么？它通过什么渠道影响 A 股？' }
  };
  PG.NODES = {
    p: '政策信号', l: '国内流动性', f: '美联储与美债', x: '人民币汇率', g: '地缘冲突', c: '油价与大宗', i: '通胀预期',
    e: '企业盈利预期', v: '估值', r: '风险偏好', w: '外资流向', t: '科技产业景气', s: '增量资金', o: '海外市场情绪'
  };
  PG.DIR = { up: '涨', down: '跌', flat: '基本不变' };
  PG.BINS = [[50, 60], [60, 70], [70, 80], [80, 95]];
  PG.DISCLAIMER = '本产品仅用于投资判断训练和教育用途，不构成任何投资建议。';

  /* ---------- dates (Beijing) ---------- */
  const bj = (t = Date.now()) => new Date(t + 8 * 3600e3).toISOString().slice(0, 10);
  PG.today = () => PG._today || bj();
  PG.addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
  const weekKey = d => { const t = new Date(d + 'T00:00:00Z'); const wd = (t.getUTCDay() + 6) % 7; return PG.addDays(d, -wd); }; // Monday of week
  PG.weekKey = weekKey;

  /* ---------- state ---------- */
  const fresh = () => ({ v: 1, uid: null, invite: null, created: Date.now(), firstDay: null, profile: null, ans: {}, order: [], drills: {}, days: {}, weekly: {}, fails: [], events: [], chat: [], marks: {}, upd: 0 });
  let P;
  try { P = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { P = null; }
  if (!P || P.v !== 1) P = fresh();
  PG.P = P;
  let dbRef = null, evRef = null, saveT = null, writing = false, again = false;
  PG.storage = 'local';
  const writeLocal = () => { try { localStorage.setItem(KEY, JSON.stringify(P)); return true; } catch (e) { return false; } };
  PG.save = () => {
    P.upd = Date.now(); writeLocal();
    clearTimeout(saveT); saveT = setTimeout(flush, 1500);
  };
  async function flush() {
    if (!dbRef) return;
    if (writing) { again = true; return; }
    writing = true;
    try {
      await dbRef.set({ json: JSON.stringify(Object.assign({}, P, { events: [] })), upd: P.upd });
      if (evRef) await evRef.set({ uid: P.uid || '', upd: P.upd, list: P.events.slice(-1500) });
    } catch (e) { PG.fail('storage', e.code || e.message); }
    writing = false; if (again) { again = false; flush(); }
  }
  PG.replaceState = obj => { Object.keys(P).forEach(k => delete P[k]); Object.assign(P, fresh(), obj); PG.save(); };
  PG.exportData = () => JSON.stringify(P, null, 1);
  PG.importData = txt => { const o = JSON.parse(txt); if (!o || o.v !== 1 || typeof o.ans !== 'object') throw new Error('不是盘感导出的数据文件'); PG.replaceState(o); };
  PG.resetAll = () => { PG.replaceState({}); try { localStorage.removeItem(KEY); localStorage.removeItem('qianlu-city-v4'); } catch (e) { } };
  PG.fail = (kind, msg) => { P.fails.unshift({ t: Date.now(), kind, msg: String(msg).slice(0, 200) }); P.fails = P.fails.slice(0, 100); writeLocal(); };

  // artifact db (per-person private doc + own telemetry doc); fall back to localStorage silently
  PG.dbReady = (async () => {
    try {
      if (!window.claude || typeof window.claude.use !== 'function') return false;
      const [db, user] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!db || !user) return false;
      const id = await user.id(); if (!id) return false;
      PG._db = db; PG._user = user;
      dbRef = db.doc('data/users/' + id + '/pangan');
      evRef = db.doc('events/' + id);
      const snap = await Promise.race([dbRef.get(), new Promise((_, rj) => setTimeout(() => rj({ code: 'timeout' }), 10000))]);
      if (snap.exists) {
        const d = snap.data();
        if (d && d.upd > (P.upd || 0)) { const o = JSON.parse(d.json); const ev = P.events; Object.keys(P).forEach(k => delete P[k]); Object.assign(P, fresh(), o, { events: ev }); writeLocal(); }
      }
      try { const es = await evRef.get(); if (es.exists) { const l = (es.data().list || []); if (l.length > P.events.length) P.events = l.slice(); } } catch (e) { }
      PG.storage = 'cloud'; flush();
      return true;
    } catch (e) { PG.fail('storage', e.code || e.message || e); return false; }
  })();

  /* ---------- telemetry ---------- */
  PG.track = (ev, qid, v) => {
    if (!P.uid) return;
    P.events.push({ t: Date.now(), uid: P.uid, ev, qid: qid || '', v: v == null ? '' : String(v).slice(0, 120) });
    if (P.events.length > 3000) P.events = P.events.slice(-3000);
    PG.save();
  };
  PG.trackOnce = (ev, qid, v) => { if (!P.events.some(e => e.ev === ev && e.qid === (qid || ''))) PG.track(ev, qid, v); };
  PG.visit = () => {
    const d = PG.today(); P.marks.lastVisit = d;
    if (!P.firstDay) return;
    const k = dayNo(d) - dayNo(P.firstDay);
    if (k === 1) PG.trackOnce('return_d1');
    if (k === 7) PG.trackOnce('return_d7');
  };

  /* ---------- invite gate ---------- */
  // invite codes are PG- + 4 chars; each code maps to a stable anonymous id. Validity uses a checksum so
  // codes can be printed for the beta without a server. PG-DEMO is the owner's review code.
  const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const h32 = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
  PG.inviteOk = code => {
    const c = String(code || '').trim().toUpperCase().replace(/\s/g, '');
    if (c === 'PG-DEMO') return null;
    const m = /^PG-([A-Z2-9]{4})([A-Z2-9])$/.exec(c); if (!m) return null;
    return ALPH[h32('pangan:' + m[1]) % ALPH.length] === m[2] ? c : null;
  };
  PG.makeInvites = n => { const out = [], r = Q.R && Q.R.rng ? Q.R.rng(20261212) : Math.random; while (out.length < n) { let b = ''; for (let i = 0; i < 4; i++) b += ALPH[Math.floor(r() * ALPH.length)]; const c = 'PG-' + b + ALPH[h32('pangan:' + b) % ALPH.length]; if (!out.includes(c)) out.push(c); } return out; };
  PG.betaOver = () => { const e = (window.PANGAN_WEB || {}).betaEnd; return !!e && Date.now() > Date.parse(e); };
  PG.enter = code => {
    const c = PG.inviteOk(code); if (!c) return false;
    if (PG.betaOver() && h32('owner:' + c) !== (window.PANGAN_WEB || {}).ownerH) return false;
    P.invite = c; P.uid = 'u' + h32('uid:' + c).toString(36);
    if (!P.firstDay) P.firstDay = PG.today();
    PG.trackOnce('first_enter');
    PG.save(); return true;
  };

  /* ---------- question bank & settlement ---------- */
  PG.ready = Promise.all([Q.ready, fetch('data/questions.json').then(r => { if (!r.ok) throw new Error('questions ' + r.status); return r.json(); })])
    .then(([, qs]) => { PG.QS = qs; PG.byId = {}; qs.bank.concat(qs.live || []).forEach(q => { q.live = qs.live.includes(q); PG.byId[q.id] = q; }); settleAll(); })
    .catch(e => { PG.err = String(e.message || e); });
  const rows = code => { const s = Q.D.market && Q.D.market.series[code]; return s ? s.rows : null; };
  PG.seriesName = code => (Q.D.market && Q.D.market.series[code] && Q.D.market.series[code].name) || code;
  /** outcome of a question from real closes: null when the window has not closed yet */
  PG.outcome = q => {
    const r = rows(q.target.code); if (!r) return null;
    const i = r.findIndex(x => x[0] >= q.target.start); if (i < 1) return null;
    if (r[i][0] !== q.target.start && !q.live) return null;
    const j = i + q.target.n - 1; if (j >= r.length) return null;
    const a = r[i - 1][4], b = r[j][4], pct = (b / a - 1) * 100, th = q.target.th;
    return { from: r[i - 1][0], to: r[j][0], c0: a, c1: b, pct: Math.round(pct * 100) / 100, dir: pct > th ? 'up' : pct < -th ? 'down' : 'flat', path: r.slice(Math.max(0, i - 6), j + 1).map(x => [x[0], x[4]]) };
  };
  PG.windowText = q => `${PG.seriesName(q.target.code)} ${q.target.n === 1 ? '下一交易日' : q.target.n + ' 个交易日'}收盘涨跌，阈值 ±${q.target.th}%`;
  PG.isOpen = q => !q.live || Date.now() < Date.parse(q.target.start + 'T09:30:00+08:00');
  function settle(a) {
    const q = PG.byId[a.qid]; if (!q || a.settled) return false;
    const o = PG.outcome(q); if (!o) return false;
    a.outcome = o; a.correct = a.dir === o.dir ? 1 : 0; a.brier = Math.round(Math.pow(a.conf / 100 - a.correct, 2) * 1e4) / 1e4; a.settled = true;
    return true;
  }
  function settleAll() { let ch = false; Object.values(P.ans).forEach(a => { if (settle(a)) { ch = true; PG.track('settle', a.qid, a.brier); } }); if (ch) PG.save(); }

  PG.todayQuestion = () => {
    if (!PG.QS) return null;
    const live = PG.QS.live.find(q => PG.isOpen(q) && !P.ans[q.id]);
    if (live) return live;
    const B = PG.QS.bank, k = dayNo(PG.today()) % B.length;
    for (let s = 0; s < B.length; s++) { const q = B[(k + s) % B.length]; if (!P.ans[q.id]) return q; }
    return null;
  };

  /* ---------- submit ---------- */
  PG.submit = (qid, dir, chain, reason, conf, drill) => {
    const q = PG.byId[qid]; if (!q || P.ans[qid]) return null;
    if (!PG.DIR[dir] || chain.length < 2 || chain.length > 4 || !chain.every(n => PG.NODES[n])) throw new Error('提交不完整');
    conf = Math.max(50, Math.min(95, Math.round(conf / 5) * 5));
    const a = { qid, dir, chain: chain.slice(), reason: String(reason || '').slice(0, 60), conf, t: Date.now(), day: PG.today(), drill: drill || null };
    P.ans[qid] = a; P.order.push(qid);
    P.days[a.day] = (P.days[a.day] || 0) + 1;
    settle(a);
    PG.track('submit', qid, a.settled ? a.brier : 'pending');
    PG.save();
    return a;
  };

  /* ---------- scores ---------- */
  const settled = () => P.order.map(id => P.ans[id]).filter(a => a && a.settled);
  PG.settled = settled;
  PG.brierNow = (n = 20) => { const s = settled().slice(-n); return s.length ? s.reduce((t, a) => t + a.brier, 0) / s.length : null; };
  PG.calib = () => PG.BINS.map(([lo, hi]) => { const s = settled().filter(a => a.conf >= lo && (hi === 95 ? a.conf <= hi : a.conf < hi)); return { lo, hi, n: s.length, acc: s.length ? s.reduce((t, a) => t + a.correct, 0) / s.length : null, conf: s.length ? s.reduce((t, a) => t + a.conf, 0) / s.length / 100 : null }; });
  PG.weekCount = () => { const w = weekKey(PG.today()); return Object.values(P.ans).filter(a => weekKey(a.day) === w).length; };
  /** consecutive training days; one missed day per calendar week does not break the streak */
  PG.streak = () => {
    let d = PG.today(); if (!P.days[d]) d = PG.addDays(d, -1);
    let n = 0; const miss = {};
    for (let k = 0; k < 400; k++) {
      if (P.days[d]) n++;
      else { const w = weekKey(d); if (miss[w]) break; miss[w] = 1; if (!Object.keys(P.days).some(x => x < d)) break; }
      d = PG.addDays(d, -1);
    }
    return n;
  };
  PG.errorList = () => {
    const m = {};
    P.order.forEach(id => { const a = P.ans[id]; if (!a || !a.review) return; a.review.error_tags.forEach(t => { m[t] = m[t] || { tag: t, n: 0, last: null }; m[t].n++; m[t].last = id; }); });
    return Object.values(m).sort((a, b) => b.n - a.n || (P.ans[b.last].t - P.ans[a.last].t));
  };

  /* ---------- spaced drills ---------- */
  const STEPS = [1, 3, 7, 14, 30];
  PG.scheduleDrills = tags => tags.forEach(t => { if (!P.drills[t]) P.drills[t] = { tag: t, step: 0, due: PG.addDays(PG.today(), STEPS[0]) }; });
  PG.drillResult = (tag, ok) => { const d = P.drills[tag]; if (!d) return; d.step = ok ? Math.min(d.step + 1, STEPS.length - 1) : 0; d.due = PG.addDays(PG.today(), STEPS[d.step]); d.lastOk = ok; };
  PG.pickFor = tag => { const B = PG.QS ? PG.QS.bank : []; return B.find(q => q.traps.includes(tag) && !P.ans[q.id]) || null; };
  PG.dueLetters = () => Object.values(P.drills).filter(d => d.due <= PG.today()).map(d => ({ tag: d.tag, q: PG.pickFor(d.tag), due: d.due, step: d.step }));
  PG.futureLetters = () => Object.values(P.drills).filter(d => d.due > PG.today()).sort((a, b) => a.due < b.due ? -1 : 1);

  /* ---------- review: deterministic part ---------- */
  PG.overlap = (a, b) => a.filter(x => b.includes(x)).length;
  PG.verdictRule = (a, q) => !a.correct ? '错' : PG.overlap(a.chain, q.ideal) < 2 ? '方向对但理由错' : '对';
  PG.localReview = (a, q) => {
    const v = PG.verdictRule(a, q), tags = [];
    if (!a.correct && a.conf >= 80) tags.push('E6');
    if (!a.correct && a.dir !== 'flat' && a.outcome.dir === 'flat') tags.push('E5');
    if (v === '方向对但理由错') tags.push('E3');
    if (!a.correct) q.traps.forEach(t => { if (tags.length < 2 && !tags.includes(t)) tags.push(t); });
    const T = tags.slice(0, 2);
    const top = PG.errorList()[0];
    return { verdict: v, error_tags: T, explanation: q.lesson, follow_up: q.follow, next_drill: T[0] || (top && top.tag) || q.traps[0] };
  };

  /* ---------- review: model part ---------- */
  const ADVICE = /(买入|卖出|加仓|减仓|建仓|清仓|抄底|止损位|目标价|仓位|推荐(你|一只|几只)?(股票|基金|个股)|可以买|值得买|该买|别买|不要买)/;
  PG.adviceHit = s => ADVICE.test(String(s || ''));
  PG.allowedNumbers = (q, a) => {
    const o = a.outcome || {};
    const src = [q.title, q.summary, PG.windowText(q), String(a.conf), String(o.pct), String(Math.abs(o.pct || 0)), String(o.c0), String(o.c1), o.from, o.to, String(q.target.th)].join(' ');
    return new Set((src.match(/\d+(?:\.\d+)?/g) || []).map(Number));
  };
  // every number must come from the data layer; small counting words ("两步""3 天") are allowed unless they carry a unit of price/rate
  PG.numbersOk = (text, allowed) => { const re = /(\d+(?:\.\d+)?)\s*(%|％|个基点|基点|bp|点|美元|元|亿|万)?/g; let m; const s = String(text); while ((m = re.exec(s))) { const n = Number(m[1]); if (allowed.has(n)) continue; if (!m[2] && Number.isInteger(n) && n <= 10) continue; return false; } return true; };
  PG.validate = (r, q, a) => {
    const errs = [];
    if (!r || typeof r !== 'object' || Array.isArray(r)) return ['不是 JSON 对象'];
    const keys = ['verdict', 'error_tags', 'explanation', 'follow_up', 'next_drill'];
    keys.forEach(k => { if (!(k in r)) errs.push('缺少字段 ' + k); });
    Object.keys(r).forEach(k => { if (!keys.includes(k)) errs.push('多余字段 ' + k); });
    if (!['对', '错', '方向对但理由错'].includes(r.verdict)) errs.push('verdict 取值非法');
    if (!Array.isArray(r.error_tags) || r.error_tags.length > 2 || !r.error_tags.every(t => PG.TAGS[t])) errs.push('error_tags 非法');
    if (typeof r.explanation !== 'string' || !r.explanation.trim() || r.explanation.length > 150) errs.push('explanation 长度不合规');
    if (typeof r.follow_up !== 'string' || !r.follow_up.trim()) errs.push('follow_up 为空');
    if (!PG.TAGS[r.next_drill]) errs.push('next_drill 非法');
    if (q && a && !errs.length) {
      if (a.correct ? r.verdict === '错' : r.verdict !== '错') errs.push('verdict 与对账结果矛盾');
      const al = PG.allowedNumbers(q, a);
      if (!PG.numbersOk(r.explanation + ' ' + r.follow_up, al)) errs.push('出现数据层以外的数字');
      if (PG.adviceHit(r.explanation + r.follow_up)) errs.push('出现买卖建议用语');
    }
    return errs;
  };
  PG.recentSummary = (exclude) => P.order.filter(id => id !== exclude).slice(-10).map(id => { const a = P.ans[id], q = PG.byId[id]; if (!a || !q) return ''; return `- ${q.title.slice(0, 24)}｜判断${PG.DIR[a.dir]} ${a.conf}%｜${a.settled ? (a.correct ? '对' : '错') : '未对账'}${a.review ? '｜错因 ' + a.review.error_tags.map(t => PG.TAGS[t].n).join('、') : ''}`; }).filter(Boolean).join('\n') || '（暂无）';
  PG.reviewPrompt = (q, a, ctx = {}) => {
    const o = a.outcome, top = ctx.top != null ? ctx.top : (PG.errorList().slice(0, 3).map(e => `${e.tag} ${PG.TAGS[e.tag].n}（${e.n} 次）`).join('；') || '（暂无）');
    return `你是“盘感”的复盘教练“铜板”。用户在看到结果之前，对一条真实新闻做了方向判断。请检查他的推理过程，指出具体漏洞。
硬规则：
1. 只输出一个 JSON 对象，不要任何其他文字、不要代码块标记。
2. 字段严格为：verdict（"对" / "错" / "方向对但理由错" 三选一）、error_tags（从下面错因体系中选 0–2 个编号，数组）、explanation（不超过 150 字，指出推理中的具体漏洞，不复述新闻）、follow_up（一个苏格拉底式追问，引导用户自己想到漏洞）、next_drill（下次应练的错因编号）。
3. 方向对错已由行情数据判定：方向${a.correct ? '正确' : '错误'}。方向错误时 verdict 必须是"错"；方向正确时，如果传导链明显不成立，用"方向对但理由错"，否则用"对"。
4. 所有数字只能引用下面【数据】里出现过的值，不得自行生成任何涨跌幅、利率或点位。
5. 不得给出任何个股、基金的买卖建议、目标价或仓位建议。
6. 不要替市场编造涨跌原因；新闻没说的原因就不说。

【错因体系】
${Object.entries(PG.TAGS).map(([k, t]) => `${k} ${t.n}`).join('\n')}

【数据】
新闻（${q.pub} 发布，来源：${q.src.n}）：${q.title}。${q.summary}
观察标的：${PG.windowText(q)}
结果：${o.from} 收盘 ${o.c0} → ${o.to} 收盘 ${o.c1}，涨跌 ${o.pct}% ，按阈值判定为“${PG.DIR[o.dir]}”。

【用户提交】
方向：${PG.DIR[a.dir]}；置信度：${a.conf}%
传导链：${a.chain.map(n => PG.NODES[n]).join(' → ')} → ${PG.seriesName(q.target.code)}
理由：${a.reason || '（未填写）'}
对账：方向${a.correct ? '正确' : '错误'}；本题 Brier 分数 ${a.brier}

【该用户最近 10 次判断】
${ctx.hist != null ? ctx.hist : PG.recentSummary(q.id)}
【高频错因前三】${top}`;
  };
  const withTimeout = (p, ms, ctl) => Promise.race([p, new Promise((_, rj) => setTimeout(() => { try { ctl && ctl.abort(); } catch (e) { } rj({ code: 'timeout', message: '超时' }); }, ms))]);
  let SAMPLE = null;
  PG.sample = async () => {
    if (SAMPLE) return SAMPLE;
    if (!window.claude || typeof window.claude.use !== 'function') return null;
    try { SAMPLE = await withTimeout(window.claude.use('sample'), 10000); } catch (e) { SAMPLE = null; }
    return SAMPLE;
  };
  /** raw model call returning parsed JSON or throwing; used by review, judge and weekly report */
  PG.callJSON = async (prompt, ms = 25000, tier = 'default') => {
    const s = await PG.sample(); if (!s) throw { code: 'offline', message: '当前环境没有模型调用能力' };
    const ctl = new AbortController();
    const r = await withTimeout(s(prompt, { modelTier: tier, signal: ctl.signal, cache: false }), ms, ctl);
    const t = String(r.text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const i = t.indexOf('{'), j = t.lastIndexOf('}');
    if (i < 0 || j < i) throw { code: 'parse', message: '没有 JSON' };
    try { return JSON.parse(t.slice(i, j + 1)); } catch (e) { throw { code: 'parse', message: 'JSON 解析失败' }; }
  };
  PG.callText = async (prompt, ms = 25000, onText) => {
    const s = await PG.sample(); if (!s) throw { code: 'offline', message: '当前环境没有模型调用能力' };
    const ctl = new AbortController();
    const r = await withTimeout(s(prompt, { signal: ctl.signal, cache: false, onText }), ms, ctl);
    return String(r.text || '').trim();
  };
  /** returns {review, src:'ai'|'local', reason?}. Never throws. */
  PG.makeReview = async (q, a, opt = {}) => {
    try {
      const r = await (opt.call || PG.callJSON)(PG.reviewPrompt(q, a, opt.ctx));
      const errs = PG.validate(r, q, a);
      if (errs.length) { PG.fail('review', errs.join('；')); return { review: PG.localReview(a, q), src: 'local', reason: errs.join('；'), raw: r, parsed: true, called: true, schemaOk: false, advice: PG.adviceHit(JSON.stringify(r)) }; }
      return { review: { verdict: r.verdict, error_tags: r.error_tags.slice(0, 2), explanation: r.explanation.trim(), follow_up: r.follow_up.trim(), next_drill: r.next_drill }, src: 'ai', parsed: true, called: true, schemaOk: true, advice: false };
    } catch (e) {
      PG.fail('review', (e.code || '') + ' ' + (e.message || e));
      return { review: PG.localReview(a, q), src: 'local', reason: e.code === 'offline' ? '离线' : (e.message || e.code || '调用失败'), parsed: false, called: e.code === 'parse' };
    }
  };
  PG.reviewAnswer = async a => {
    const q = PG.byId[a.qid]; if (!a.settled) return null;
    if (a.review) return a;
    const r = await PG.makeReview(q, a);
    a.review = r.review; a.reviewSrc = r.src; a.reviewNote = r.reason || '';
    PG.scheduleDrills(a.review.error_tags);
    if (a.drill) PG.drillResult(a.drill, a.review.verdict === '对');
    PG.save();
    return a;
  };

  /* ---------- advice guard for chat ---------- */
  const BUYQ = /(买|卖|入手|上车|抄底|加仓|减仓|持有|清仓|梭哈|推荐|荐股|代码|哪只|哪个(股|基金)|什么(股|基金)|牛股|涨停|目标价|仓位|能不能(买|涨)|会不会涨|值不值得)/;
  PG.isAdviceQuestion = s => BUYQ.test(String(s || '')) && /(股|基金|ETF|etf|标的|票|板块|仓|买|卖)/.test(String(s || ''));
  PG.REFUSE = '这个我不能回答：盘感只做判断训练，不推荐任何股票、基金，也不给买卖点和仓位建议。我们可以换个练法：把你关心的那条消息当成一道题，写下方向、传导链和置信度，然后我陪你复盘推理。';
})();
