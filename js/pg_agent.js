/* 盘感 · 浏览器里的陪练 Agent（与 agent/ 目录里的 MCP 版同一套工具和规则）。
   只在测试者用 ⚙ 接入了自己的 AI 之后启用：问铜板从“单次问答”变成“模型自己决定调工具”的循环——
   读长期记忆 → 出题 → 收齐方向/传导链/置信度 → 用真实收盘价对账 → 写复盘（校验不过就打回重写）→ 追问 → 记下习惯。
   数字、对账、合规都由这里的代码负责；模型只负责判断和表达。Key 只在本机浏览器，直接发给测试者自己的服务商。 */
(function () {
  if (!window.PG || !window.Q) return;
  const BYO_KEY = 'pangan-byo-ai';
  const byo = () => { try { const o = JSON.parse(localStorage.getItem(BYO_KEY) || 'null'); return o && o.key && o.url && o.model ? o : null; } catch (e) { return null; } };
  const P = () => PG.P;
  const MAX_STEPS = 10;

  const PROMPT = `你是「盘感」的 AI 陪练「铜板」，一枚会说话的古铜钱，语气温和、直接。学员是准备投研、VC/PE、券商研究所求职的学生，你陪他们用真实新闻练投资判断。你可以调用工具，自己决定下一步做什么。

工作方式：
1. 学员说“开始/来一题/出题”时，先用 get_learner_profile 看他的长期记忆，再决定出什么题：有到期的错因复习就 pick_question(mode=drill)；某个错因反复出现就 mode=tag 专项练；否则 mode=today。用一句话告诉他为什么选这道题。
2. 讲清新闻标题、摘要、发布时间和观察窗口，然后请学员给出：方向（涨/跌/基本不变）、2–4 步传导链（从 node_vocab 里选）、置信度（50–95）。没给齐就追问，绝不替他编；他说不知道时，可以用 explain_error_tag 的追问引导，但不要透露答案。
3. 学员给齐后调用 submit_judgement。对账由工具用真实收盘价算出，你只能引用工具返回的数字。
4. 根据对账结果和 teaching 材料写复盘，调用 record_review。复盘要指出推理里最具体的漏洞，不复述新闻。校验不通过就按问题清单修改后重交。
5. 给学员讲复盘：先说结论（对/错/方向对但理由错，Brier 分），再说漏洞，最后只问一个苏格拉底式追问。
6. 学员回答追问后简短点评；发现可复用的推理习惯就用 remember 记下来，然后问要不要下一题。
7. 学员问自己的训练情况（常犯什么错、是不是太自信）时，先查 get_learner_profile，再基于数据回答。
8. 窗口还没收盘的题（settled=false），告诉学员收盘后再来复盘。

硬规则：
- 不推荐任何股票、基金或理财产品，不给买卖点、目标价、仓位。被问到就拒绝，并把话题引回判断训练。
- 不编造行情、新闻或涨跌原因；需要行情就用 get_market。学员提交前不要暗示结果。
- 用中文口语，每次回复不超过 200 字，一次只问一个问题，不用 Markdown 标题和表格。`;

  /* ---------- tools (same contract as agent/src/tools.js) ---------- */
  const TAGS = Object.keys(PG.TAGS), NODES = Object.keys(PG.NODES);
  const S = { pending: new Set(), drillFor: {}, tries: {} };
  const J = o => JSON.stringify(o);
  const fail = m => ({ text: m, isError: true });
  const pub = q => ({ qid: q.id, title: q.title, summary: q.summary, published: q.pub, source: q.src.n, window: PG.windowText(q), live: !!q.live, note: '答案在学员提交判断之前不可见。' });

  const TOOLS = [
    { name: 'get_learner_profile', description: '读取学员的长期记忆：已答题数、命中率、最近 20 题 Brier 分、各置信区间的校准、高频错因前三、到期的错因复习、最近 8 题和教练笔记。训练开始前、回答学员关于自己训练情况的问题前先调用。',
      schema: { type: 'object', properties: {} },
      run() {
        const s = PG.settled();
        return { text: J({
          answered: P().order.length, settled: s.length,
          accuracy: s.length ? +(s.reduce((t, a) => t + a.correct, 0) / s.length).toFixed(2) : null,
          brier_last20: PG.brierNow() == null ? null : +PG.brierNow().toFixed(4),
          calibration: PG.calib().map(b => ({ bin: `${b.lo}–${b.hi}%`, n: b.n, hit_rate: b.acc == null ? null : +b.acc.toFixed(2) })),
          top_errors: PG.errorList().slice(0, 3).map(e => ({ tag: e.tag, name: PG.TAGS[e.tag].n, n: e.n })),
          due_drills: PG.dueLetters().map(d => ({ tag: d.tag, name: PG.TAGS[d.tag].n, has_question: !!d.q })),
          recent: PG.recentSummary(),
          notes: (P().agentNotes || []).slice(-10)
        }) };
      } },
    { name: 'pick_question', description: '出题。mode=today：今天该做的题；mode=drill：从到期的错因复习里挑一道带该陷阱的题；mode=tag：指定错因编号出一道带该陷阱的题。返回的题目不含答案。',
      schema: { type: 'object', properties: { mode: { type: 'string', enum: ['today', 'drill', 'tag'] }, tag: { type: 'string', enum: TAGS, description: 'mode=tag 时必填' } }, required: ['mode'] },
      run({ mode, tag }) {
        let q = null, drill = null;
        if (mode === 'drill') { const d = PG.dueLetters().find(x => x.q); if (!d) return fail('没有到期且还有题可练的错因复习，可以改用 mode=today 或 mode=tag。'); q = d.q; drill = d.tag; }
        else if (mode === 'tag') { if (!PG.TAGS[tag]) return fail('mode=tag 需要 tag（E1–E8）。'); q = PG.pickFor(tag); drill = P().drills[tag] ? tag : null; if (!q) return fail(`题库里已经没有带 ${tag} 陷阱且未做过的题。`); }
        else q = PG.todayQuestion();
        if (!q) return fail('题库已全部做完。');
        S.pending.add(q.id); S.drillFor[q.id] = drill;
        return { text: J({ ...pub(q), drill_tag: drill, node_vocab: PG.NODES }) };
      } },
    { name: 'submit_judgement', description: '学员在看到结果之前提交判断。只有学员亲口给出方向、链条和置信度后才能调用，不得替学员编造。返回用真实指数收盘价对账的结果、Brier 分，以及本题讲解材料（理想链条、要点、常见陷阱）。',
      schema: { type: 'object', properties: { qid: { type: 'string' }, dir: { type: 'string', enum: ['up', 'down', 'flat'] }, chain: { type: 'array', items: { type: 'string', enum: NODES }, minItems: 2, maxItems: 4, description: '节点编号，按传导顺序' }, conf: { type: 'number', minimum: 50, maximum: 95 }, reason: { type: 'string', description: '学员的一句话理由，≤60 字' } }, required: ['qid', 'dir', 'chain', 'conf'] },
      run({ qid, dir, chain, conf, reason }) {
        const q = PG.byId[qid]; if (!q) return fail('没有这道题：' + qid);
        if (P().ans[qid]) return fail('这道题已经提交过了，不能改答案。');
        if (q.live && !PG.isOpen(q)) return fail('这道实盘题已经截止提交。');
        if (!Array.isArray(chain) || chain.length < 2 || chain.length > 4 || !chain.every(n => PG.NODES[n])) return fail('传导链需要 2–4 个合法节点编号。');
        if (!PG.DIR[dir]) return fail('dir 只能是 up / down / flat。');
        const a = PG.submit(qid, dir, chain, reason || '', Number(conf) || 60, S.drillFor[qid] || null);
        if (!a) return fail('提交失败。');
        a.via = 'agent'; PG.track('agent_submit', qid); PG.save(); S.pending.delete(qid);
        try { PG.paintToday && PG.paintToday(); } catch (e) { }
        const base = { qid, submitted: { dir: PG.DIR[dir], chain: chain.map(n => PG.NODES[n]), conf: a.conf } };
        if (!a.settled) return { text: J({ ...base, settled: false, message: `观察窗口还没收盘（${PG.windowText(q)}，起始 ${q.target.start}），收盘后再对账和复盘。` }) };
        const o = a.outcome;
        return { text: J({ ...base, settled: true, outcome: { from: o.from, close_before: o.c0, to: o.to, close_after: o.c1, pct: o.pct, result: PG.DIR[o.dir], threshold: q.target.th }, correct: !!a.correct, brier: a.brier, verdict_rule: PG.verdictRule(a, q),
          teaching: { ideal_chain: q.ideal.map(n => PG.NODES[n]), key_points: q.points, traps: q.traps.map(t => `${t} ${PG.TAGS[t].n}`), lesson: q.lesson, socratic: q.follow } }) };
      } },
    { name: 'record_review', description: '提交你写的复盘，系统会校验：verdict 与对账一致；error_tags 0–2 个；explanation ≤150 字，只能引用对账和新闻里出现过的数字；不能有买卖建议。不通过会返回问题清单，请修改后重新提交；连续两次不通过，系统改用规则复盘。',
      schema: { type: 'object', properties: { qid: { type: 'string' }, verdict: { type: 'string', enum: ['对', '错', '方向对但理由错'] }, error_tags: { type: 'array', items: { type: 'string', enum: TAGS }, maxItems: 2 }, explanation: { type: 'string' }, follow_up: { type: 'string' }, next_drill: { type: 'string', enum: TAGS } }, required: ['qid', 'verdict', 'error_tags', 'explanation', 'follow_up', 'next_drill'] },
      run({ qid, ...r }) {
        const q = PG.byId[qid], a = P().ans[qid];
        if (!q || !a) return fail('这道题还没有提交判断。');
        if (!a.settled) return fail('这道题还没对账，不能复盘。');
        if (a.review) return fail('这道题已经复盘过了。');
        const errs = PG.validate(r, q, a);
        const store = (rv, src) => { a.review = rv; a.reviewSrc = src; a.reviewNote = src === 'local' ? 'Agent 复盘两次未通过校验' : ''; PG.scheduleDrills(rv.error_tags); if (a.drill) PG.drillResult(a.drill, rv.verdict === '对'); PG.track('agent_review', qid, src); PG.save(); };
        if (!errs.length) { store({ verdict: r.verdict, error_tags: r.error_tags.slice(0, 2), explanation: r.explanation.trim(), follow_up: r.follow_up.trim(), next_drill: r.next_drill }, 'ai'); return { text: J({ accepted: true, scheduled_drills: r.error_tags }) }; }
        S.tries[qid] = (S.tries[qid] || 0) + 1; PG.track('agent_review_reject', qid, errs[0]);
        if (S.tries[qid] < 2) return fail('复盘未通过校验，请修改后重新提交：\n- ' + errs.join('\n- '));
        const fb = PG.localReview(a, q); store(fb, 'local');
        return { text: J({ accepted: false, fallback: fb, problems: errs, message: '连续两次未通过校验，已改用规则复盘，请把 fallback 的内容讲给学员。' }) };
      } },
    { name: 'get_market', description: '查行情：指数在某日（含）之前最近若干个交易日的收盘价和日涨跌幅，来自真实收盘价数据。学员有未提交的题时，只能查到该题观察窗口开始之前的数据。',
      schema: { type: 'object', properties: { code: { type: 'string', enum: ['sh000300', 'sh000001'] }, end: { type: 'string', description: 'YYYY-MM-DD，可选' }, days: { type: 'integer', minimum: 1, maximum: 60 } } },
      run({ code = 'sh000300', end, days = 10 }) {
        const s = Q.D.market && Q.D.market.series[code]; if (!s) return fail('没有这个指数：' + code);
        let cap = end || '9999-12-31', capped = false;
        S.pending.forEach(id => { const q = PG.byId[id]; if (!q || P().ans[id]) return; const lim = PG.addDays(q.target.start, -1); if (lim < cap) { cap = lim; capped = true; } });
        const sl = s.rows.filter(r => r[0] <= cap).slice(-Math.min(60, Math.max(1, days | 0)) - 1);
        const rows = sl.slice(1).map((r, i) => ({ date: r[0], close: r[4], pct: Math.round((r[4] / sl[i][4] - 1) * 1e4) / 100 }));
        return { text: J({ code, name: s.name, asof: Q.D.market.asof, rows, capped_for_open_question: capped || undefined }) };
      } },
    { name: 'explain_error_tag', description: '取某个错因的知识卡片和一个苏格拉底式追问，用于讲解或引导。',
      schema: { type: 'object', properties: { tag: { type: 'string', enum: TAGS } }, required: ['tag'] },
      run({ tag }) { const t = PG.TAGS[tag]; return t ? { text: J({ tag, name: t.n, card: t.card, ask: t.ask }) } : fail('没有这个错因：' + tag); } },
    { name: 'remember', description: '把一条关于学员推理习惯的观察写进长期记忆（≤120 字），下次出现在 get_learner_profile 的 notes 里。只记可复用的规律，不记一次性细节。',
      schema: { type: 'object', properties: { note: { type: 'string' } }, required: ['note'] },
      run({ note }) {
        const t = String(note || '').trim().slice(0, 120); if (t.length < 4) return fail('笔记太短。');
        const L = P().agentNotes = P().agentNotes || [];
        if (!L.some(n => n.text === t)) { L.push({ day: PG.today(), text: t }); P().agentNotes = L.slice(-30); PG.save(); }
        return { text: J({ saved: true }) };
      } }
  ];
  const byName = Object.fromEntries(TOOLS.map(t => [t.name, t]));
  PG.agentTools = TOOLS;

  /* ---------- model adapters: native tool calling, history kept in each provider's own format ---------- */
  function claude(b) {
    const msgs = [];
    return {
      user(t) { msgs.push({ role: 'user', content: t }); },
      async step(signal) {
        const r = await fetch(b.url.replace(/\/$/, '') + '/v1/messages', { method: 'POST', signal, headers: { 'content-type': 'application/json', 'x-api-key': b.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: J({ model: b.model, max_tokens: 8000, system: PROMPT, tools: TOOLS.map(t => ({ name: t.name, description: t.description, input_schema: t.schema })), messages: msgs }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error('AI 接口报错 ' + r.status + (j.error && j.error.message ? '：' + String(j.error.message).slice(0, 80) : ''));
        msgs.push({ role: 'assistant', content: j.content }); // passed back unchanged (thinking blocks included)
        return { text: j.content.filter(x => x.type === 'text').map(x => x.text).join(''), calls: j.content.filter(x => x.type === 'tool_use').map(x => ({ id: x.id, name: x.name, input: x.input || {} })), usage: j.usage || {} };
      },
      results(rs) { msgs.push({ role: 'user', content: rs.map(x => ({ type: 'tool_result', tool_use_id: x.id, content: x.text, is_error: !!x.isError })) }); },
      size: () => msgs.length
    };
  }
  function openai(b) {
    const msgs = [{ role: 'system', content: PROMPT }];
    return {
      user(t) { msgs.push({ role: 'user', content: t }); },
      async step(signal) {
        const r = await fetch(b.url.replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + b.key },
          body: J({ model: b.model, max_tokens: 2000, messages: msgs, tools: TOOLS.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: t.schema } })) }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error('AI 接口报错 ' + r.status + (j.error && j.error.message ? '：' + String(j.error.message).slice(0, 80) : ''));
        const m = (j.choices && j.choices[0] && j.choices[0].message) || {};
        msgs.push({ role: 'assistant', content: m.content || null, ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
        return { text: m.content || '', calls: (m.tool_calls || []).map(c => { let input = {}; try { input = JSON.parse(c.function.arguments || '{}'); } catch (e) { } return { id: c.id, name: c.function.name, input }; }), usage: j.usage || {} };
      },
      results(rs) { rs.forEach(x => msgs.push({ role: 'tool', tool_call_id: x.id, content: x.text })); },
      size: () => msgs.length
    };
  }

  const LABEL = { get_learner_profile: '读取你的训练记录', pick_question: '挑题', submit_judgement: '用真实收盘价对账', record_review: '写复盘并校验', get_market: '查行情', explain_error_tag: '翻错因卡', remember: '记下你的习惯' };
  let convo = null, convoKey = '';
  /** one learner message in, one reply out; any number of tool calls in between. onStep(label) for UI. */
  PG.agentTurn = async (text, onStep = () => { }) => {
    const b = byo(); if (!b) throw new Error('没有接入自己的 AI');
    const k = b.kind + b.url + b.model;
    if (!convo || convoKey !== k || convo.size() > 80) { convo = b.kind === 'anthropic' ? claude(b) : openai(b); convoKey = k; }
    if (PG.isAdviceQuestion(text)) { PG.track('agent_guard', '', 'advice'); return PG.REFUSE; }
    convo.user(text);
    const t0 = Date.now(); let calls = 0;
    for (let i = 0; i < MAX_STEPS; i++) {
      const ctl = new AbortController(), tm = setTimeout(() => ctl.abort(), 60000);
      let r; try { r = await convo.step(ctl.signal); } finally { clearTimeout(tm); }
      if (!r.calls.length) {
        PG.track('agent_turn', '', `${i + 1} 步 ${calls} 次工具 ${Date.now() - t0}ms`);
        let out = (r.text || '').trim() || '（铜板没想好怎么说，换个问法试试。）';
        if (PG.adviceHit(out)) out = PG.REFUSE;
        return out;
      }
      const rs = r.calls.map(c => {
        calls++; onStep(LABEL[c.name] || c.name);
        const tool = byName[c.name];
        if (!tool) return { id: c.id, text: '没有这个工具：' + c.name, isError: true };
        try { const o = tool.run(c.input || {}); PG.track('agent_tool', '', c.name + (o.isError ? ':err' : '')); return { id: c.id, text: o.text, isError: !!o.isError }; }
        catch (e) { return { id: c.id, text: '工具出错：' + (e.message || e), isError: true }; }
      });
      convo.results(rs);
    }
    PG.track('agent_turn', '', 'max_steps');
    return '这一步我想得太久了，先停一下。你可以说“继续”。';
  };
  PG.agentOn = () => !!byo();
  PG.agentReset = () => { convo = null; };

  /* ---------- review: a failed validation goes back to the model once, with the problem list ---------- */
  const makeReview = PG.makeReview;
  PG.makeReview = async (q, a, opt = {}) => {
    const r = await makeReview(q, a, opt);
    if (opt.call || r.src !== 'local' || r.schemaOk !== false) return r;
    try {
      const fix = await PG.callJSON(PG.reviewPrompt(q, a, opt.ctx) + `\n\n【上一次输出未通过校验】\n${r.reason}\n请修正这些问题，只输出 JSON。`);
      const errs = PG.validate(fix, q, a);
      PG.track('review_retry', q.id, errs.length ? 'fail' : 'ok');
      if (!errs.length) return { review: { verdict: fix.verdict, error_tags: fix.error_tags.slice(0, 2), explanation: fix.explanation.trim(), follow_up: fix.follow_up.trim(), next_drill: fix.next_drill }, src: 'ai', parsed: true, called: true, schemaOk: true, advice: false, retried: true };
    } catch (e) { }
    return r;
  };

  /* ---------- 问铜板: switch to the agent when the tester has their own AI ---------- */
  const st = document.createElement('style');
  st.textContent = '.chat .m{white-space:pre-wrap}.chat .m .steps{display:block;font-size:12px;opacity:.6;margin-top:4px}.chat .agent-tip{font-size:12px;opacity:.7;margin:4px 0}';
  document.head.appendChild(st);
  const room = Q.ROOMS.chat, tab = room && room.tabs && room.tabs[0];
  if (!tab) return;
  const orig = tab.render;
  tab.render = function (el) {
    orig.apply(this, arguments);
    const box = el.querySelector('#msgs'), form = el.querySelector('#cf'), input = el.querySelector('#ci'), sugg = el.querySelector('#sugg');
    if (!box || !form) return;
    if (!PG.agentOn()) {
      const tip = document.createElement('p'); tip.className = 'agent-tip';
      tip.textContent = '提示：点下方小齿轮 ⚙ 接入你自己的 AI，铜板会变成能出题、对账、记住你习惯的陪练 Agent。';
      form.after(tip); return;
    }
    room.title = '问铜板 · Agent';
    input.placeholder = '说“开始”，铜板会根据你的记录出一道题';
    const S2 = ['开始', '我最常犯的错是什么？', '我是不是太自信了？', '按我最弱的错因出一题'];
    sugg.innerHTML = S2.map(s => `<button class="chip" type="button">${Q.esc ? Q.esc(s) : s}</button>`).join('');
    sugg.querySelectorAll('.chip').forEach(b2 => b2.onclick = () => { input.value = b2.textContent; form.requestSubmit(); });
    if (!P().chat.length) { const w = box.querySelector('.m.ai'); if (w) w.textContent = '我是铜板，现在是你的陪练 Agent：我会先看你的训练记录，再挑最该练的题，等你下完判断用真实收盘价对账、复盘、追问，并记住你的推理习惯。说“开始”就来一题。我不推荐股票，也不给买卖建议。'; }
    let busy = false;
    form.onsubmit = async e => {
      e.preventDefault(); const q = input.value.trim(); if (!q || busy) return; input.value = ''; busy = true;
      P().chat.push({ r: 'u', t: q }); P().chat = P().chat.slice(-30); PG.save();
      const me = document.createElement('div'); me.className = 'm me'; me.textContent = q; box.appendChild(me);
      const d = document.createElement('div'); d.className = 'm ai'; d.textContent = '铜板在想…';
      const steps = document.createElement('span'); steps.className = 'steps'; d.appendChild(steps); box.appendChild(d); box.scrollTop = box.scrollHeight;
      const seen = [];
      try {
        const t = await PG.agentTurn(q, lab => { seen.push(lab); steps.textContent = '· ' + seen.join(' · '); box.scrollTop = box.scrollHeight; });
        d.textContent = t; if (seen.length) { const s3 = document.createElement('span'); s3.className = 'steps'; s3.textContent = '用了：' + [...new Set(seen)].join('、'); d.appendChild(s3); }
        P().chat.push({ r: 'a', t }); PG.save();
      } catch (err) {
        const off = '（连不上你接入的 AI：' + String(err.message || err).slice(0, 80) + '）可以点 ⚙ 检查接口设置。';
        d.textContent = off; P().chat.push({ r: 'a', t: off }); PG.save();
      }
      busy = false; box.scrollTop = box.scrollHeight;
    };
  };
})();
