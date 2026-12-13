/* 盘感 · interface: invite gate, HUD (streak / week / Brier), 今日一题 card, answer sheet, settlement + review card,
   rooms re-assigned to the training loop (晨报社 / 我的小屋 / 书院), 铜板 chat bound to the judgement log. */
(function () {
  const { $, $$, esc } = Q, P = PG.P, S = Q.S;
  const T = PG.TAGS, N = PG.NODES;
  const ICO = (k, s = 20) => window.G3I && G3I.has(k) ? `<i class="ico" aria-hidden="true">${G3I.svg(k, s)}</i>` : '';
  const f2 = x => x == null ? '—' : x.toFixed(3);
  const sgn = x => (x > 0 ? '+' : '') + x.toFixed(2) + '%';
  const md = d => { const m = /\d{4}-(\d\d)-(\d\d)/.exec(d || ''); return m ? (+m[1]) + '/' + (+m[2]) : d; };
  const DISC = `<p class="disc">${esc(PG.DISCLAIMER)}</p>`;
  // keep the original 晨报社 / 书院 renderers for the secondary tabs
  const oldNews = Q.ROOMS.news.tabs.find(t => t.id === 'today');
  const oldPath = Q.ROOMS.academy.tabs.find(t => t.id === 'path');

  /* ---------- names & roles of landmarks ---------- */
  Object.assign(Q.ST, {
    news: { name: '晨报社', sub: '今日一题 · 历史题库', why: '每天一条真实新闻：先下判断，再对结果，最后复盘推理。' },
    home: { name: '我的小屋', sub: '能力画像 · 校准 · 错因 · 日志', why: '你的校准曲线、错因清单和判断日志都在这里，重练信件也会寄到门口的信箱。' },
    exchange: { name: '交易所', sub: '盲测训练', why: '隐去日期和名字，只看走势做决定，练习不被叙事带偏。' },
    academy: { name: '书院', sub: '按错因补课', why: '按你最常犯的错因推荐补课内容，每张卡配一道同类题。' },
    tide: { name: '观潮塔', sub: '进阶支线 · 行情曲线与拐点', why: '进阶支线：在真实走势上看拐点。' },
    quant: { name: '量化工坊', sub: '进阶支线 · 回测与过拟合', why: '进阶支线：第一条策略和过拟合。' },
    vc: { name: '创投街', sub: '进阶支线 · 一级市场', why: '进阶支线：估值、稀释与清算优先。' }
  });
  Q.ST.chat = { name: '问铜板', sub: '围绕你的判断日志复盘' };
  Q.RULES = () => `你是“铜板”，盘感里的复盘教练，一枚会说话的古铜钱，语气温和、直接。盘感是投资判断训练平台，用户是准备投研、VC/PE、券商研究所实习或求职的学生。
硬规则：
1. 不推荐任何具体股票、基金或理财产品，不给买卖时点、目标价、仓位建议。用户问“该不该买/买什么”，礼貌拒绝，并引导回判断训练。
2. 所有数字只能引用提供给你的数据，不得自己生成涨跌幅、利率或点位；不编造涨跌原因。
3. 对话围绕用户的判断日志展开：引用他做过的题、他的错因和置信度，帮他发现推理习惯里的漏洞，多用追问，少下结论。
4. 中文回答，150 字以内。`;

  /* ---------- HUD ---------- */
  const top = $('.top');
  top.innerHTML = `<button class="brand" id="logo" aria-label="盘感">${window.G3I ? `<i class="lg">${G3I.logo(34)}</i>` : ''}<h1>盘感</h1><small>AI 陪练的投资判断训练平台</small></button>
    <div class="hud" id="hud"><span class="m" title="连续训练天数（每周可断 1 天）">${ICO('hud_fire', 22) || '<i class="fire"></i>'}<b id="hStreak">0</b><small>天连续</small></span>
    <span class="m" title="本周完成题数">${ICO('hud_cal', 20)}<b id="hWeek">0</b><small>本周题数</small></span>
    <span class="m" title="校准分：最近 20 题的平均 Brier 分数，越低越好">${ICO('hud_dial', 20)}<b id="hBrier">—</b><small>校准分</small></span>
    <button class="btn sm pri" id="hToday">${ICO('hud_paper', 18)}今日一题</button></div>`;
  PG.hud = () => {
    $('#hStreak').textContent = PG.streak();
    $('#hWeek').textContent = PG.weekCount();
    const b = PG.brierNow(); $('#hBrier').textContent = b == null ? '—' : b.toFixed(2);
    const fi = $('.fire'); if (fi) fi.style.setProperty('--k', Math.min(1, PG.streak() / 14));
  };
  $('#hToday').onclick = () => openToday();
  let taps = 0, tapT = 0;
  $('#logo').onclick = () => { const n = Date.now(); taps = n - tapT < 700 ? taps + 1 : 1; tapT = n; if (taps >= 5) { taps = 0; Q.openRoom('lab'); } };

  /* ---------- today card (replaces the old guide card) ---------- */
  const card = document.createElement('section'); card.className = 'today'; card.id = 'todayCard'; card.hidden = true;
  document.body.appendChild(card);
  let coachLine = '';
  PG.paintToday = () => {
    if (S.stage !== 'city') { card.hidden = true; return; }
    card.hidden = false; PG.hud();
    const q = PG.todayQuestion();
    const letters = PG.dueLetters().filter(l => l.q);
    if (!q) { card.innerHTML = `<div class="tc-h"><span class="tag">今日一题</span><span class="tiny">题库已全部完成</span></div><p class="tc-t">30 道历史题都做完了。去小屋看看你的校准曲线，明天会有新的实时题。</p><div class="row"><button class="btn sm pri" id="tcHome">看我的能力画像</button></div>`; $('#tcHome').onclick = () => Q.walkTo('home'); return; }
    PG.trackOnce('view_question', q.id);
    card.innerHTML = `<div class="tc-h"><span class="tag">${q.live ? '今日一题 · 实时' : '今日一题 · 历史回放'}</span><span class="tiny">${esc(md(q.pub))} · ${esc(q.src.n.split('（')[0])}</span>${letters.length ? `<button class="chip mail" id="tcMail">信箱 ${letters.length}</button>` : ''}</div>
      <button class="tc-t" id="tcOpen">${esc(q.title)}</button>
      <div class="tiny tc-w">${esc(PG.windowText(q))}</div>
      <div class="tc-dir" role="group" aria-label="你的判断">${['up', 'flat', 'down'].map(d => `<button class="dbtn ${d}" data-d="${d}">${PG.DIR[d]}</button>`).join('')}</div>
      ${coachLine ? `<p class="tc-coach"><canvas width="56" height="56" id="tcCoin"></canvas><span>${coachLine}</span></p>` : ''}`;
    $('#tcOpen').onclick = () => PG.openQuestion(q.id);
    $$('.dbtn', card).forEach(b => b.onclick = () => PG.openQuestion(q.id, { dir: b.dataset.d }));
    if ($('#tcMail')) $('#tcMail').onclick = () => Q.openRoom('home', 'mail');
    const cc = $('#tcCoin'); if (cc) Q.drawCoin(cc.getContext('2d'), 28, 30, 20, 0);
  };
  const openToday = () => { const q = PG.todayQuestion(); if (q) PG.openQuestion(q.id); else Q.openRoom('news', 'bank'); };
  Q.guide = (text) => {
    const done = PG.settled().length, top = PG.errorList()[0];
    coachLine = text || (!done ? '先凭直觉选一个方向。下判断之前，别去查后来发生了什么。'
      : top ? `你最近最常见的错因是「${esc(T[top.tag].n)}」。做下一题前，先问自己：${esc(T[top.tag].ask)}`
        : '保持这个节奏：每题写清传导链，置信度宁低勿高。');
    PG.paintToday();
  };

  /* ---------- answer sheet ---------- */
  const host = document.createElement('div'); host.id = 'qHost'; document.body.appendChild(host);
  PG.closeQuestion = () => { host.innerHTML = ''; document.removeEventListener('keydown', escQ); PG.paintToday(); };
  const escQ = e => { if (e.key === 'Escape') PG.closeQuestion(); };
  PG.openQuestion = (qid, opt = {}) => {
    const q = PG.byId[qid]; if (!q) return;
    PG.trackOnce('view_question', qid);
    if (opt.drill) PG.track('start_drill', qid, opt.drill);
    host.innerHTML = `<div class="qwrap" role="dialog" aria-modal="true" aria-label="答题"><div class="qs" id="qs"></div></div>`;
    host.firstChild.addEventListener('click', e => { if (e.target === host.firstChild) PG.closeQuestion(); });
    document.addEventListener('keydown', escQ);
    paintQ(q, opt);
  };
  function newsBlock(q) {
    return `<article class="qn"><div class="tiny">${esc(q.pub)} 发布 · <a href="${esc(q.src.u)}" target="_blank" rel="noopener">${esc(q.src.n)}</a></div>
      <h3>${esc(q.title)}</h3><p>${esc(q.summary)}</p>
      <div class="qt"><b>判断对象</b> ${esc(PG.windowText(q))}${q.live ? '' : '<span class="chip">历史回放</span>'}</div></article>`;
  }
  function paintQ(q, opt) {
    const a = P.ans[q.id], box = $('#qs');
    if (a) return paintResult(q, a);
    if (!PG.isOpen(q)) { box.innerHTML = `<div class="qh"><b>题目已截止</b><button class="btn sm" id="qx">关闭</button></div>${newsBlock(q)}<p class="note">这道实时题的观察窗口已经开始，为避免看到结果后再作答，已停止提交。</p>`; $('#qx').onclick = PG.closeQuestion; return; }
    const st = { dir: opt.dir || null, chain: [], reason: '', conf: 70 };
    const chains = q.chains.slice().sort((x, y) => (x.join('') < y.join('') ? -1 : 1));
    box.innerHTML = `<div class="qh"><b>${opt.drill ? '重练 · ' + esc(T[opt.drill].n) : q.live ? '今日一题' : '历史回放题'}</b><button class="btn sm" id="qx">关闭</button></div>
      ${newsBlock(q)}
      <section class="qf"><div class="lab">1 · 方向 <span class="tiny">阈值 ±${q.target.th}% 以内算基本不变</span></div>
        <div class="seg3" id="qdir">${['up', 'flat', 'down'].map(d => `<button data-d="${d}" class="${d}" aria-pressed="${st.dir === d}">${PG.DIR[d]}</button>`).join('')}</div></section>
      <section class="qf"><div class="lab">2 · 传导链 <span class="tiny">选一条常见链，或自己串 2–4 个节点</span></div>
        <div class="qch" id="qch">${chains.map((c, i) => `<button class="cc" data-i="${i}">${c.map(n => esc(N[n])).join(' → ')} → 指数</button>`).join('')}</div>
        <details id="qcustom"><summary>自己串一条</summary><div class="nodes" id="qnodes">${Object.entries(N).map(([k, n]) => `<button data-n="${k}">${esc(n)}</button>`).join('')}</div></details>
        <div class="chainline" id="qline"></div>
        <input type="text" id="qreason" maxlength="60" placeholder="补一句理由（选填，60 字内）"></section>
      <section class="qf"><div class="lab">3 · 置信度 <b id="qcv">70%</b></div>
        <input type="range" id="qconf" min="50" max="95" step="5" value="70" aria-label="置信度">
        <div class="tiny qcl"><span>50% 没把握</span><span>95% 非常确定</span></div></section>
      <div class="qsub"><button class="btn pri" id="qgo" disabled>提交判断（提交后锁定）</button></div>${DISC}`;
    const sync = () => {
      $$('#qdir button').forEach(b => b.setAttribute('aria-pressed', b.dataset.d === st.dir));
      $$('#qnodes button').forEach(b => { const i = st.chain.indexOf(b.dataset.n); b.setAttribute('aria-pressed', i >= 0); b.dataset.k = i >= 0 ? i + 1 : ''; });
      $$('#qch .cc').forEach(b => b.setAttribute('aria-pressed', chains[b.dataset.i].join() === st.chain.join()));
      $('#qline').innerHTML = st.chain.length ? st.chain.map(n => `<span class="nd">${esc(N[n])}</span>`).join('<i>→</i>') + `<i>→</i><span class="nd tgt">${esc(PG.seriesName(q.target.code))}</span>` + ` <button class="chip" id="qclr">清空</button>` : '<span class="tiny">还没有选传导链</span>';
      if ($('#qclr')) $('#qclr').onclick = () => { st.chain = []; sync(); };
      $('#qgo').disabled = !(st.dir && st.chain.length >= 2);
    };
    $$('#qdir button').forEach(b => b.onclick = () => { st.dir = b.dataset.d; sync(); });
    $$('#qch .cc').forEach(b => b.onclick = () => { st.chain = chains[b.dataset.i].slice(); sync(); });
    $$('#qnodes button').forEach(b => b.onclick = () => { const k = b.dataset.n, i = st.chain.indexOf(k); if (i >= 0) st.chain.splice(i, 1); else if (st.chain.length < 4) st.chain.push(k); else Q.toast('最多 4 个节点'); sync(); });
    $('#qconf').oninput = e => { st.conf = +e.target.value; $('#qcv').textContent = st.conf + '%'; };
    $('#qx').onclick = PG.closeQuestion;
    $('#qgo').onclick = () => {
      const a2 = PG.submit(q.id, st.dir, st.chain, $('#qreason').value.trim(), st.conf, opt.drill);
      if (!a2) return;
      Q.toast(a2.settled ? '已提交并锁定，正在对账' : '已提交并锁定，等收盘后揭晓');
      PG.hud(); paintResult(q, a2, true);
    };
    sync();
  }

  /* ---------- result & review ---------- */
  function spark(q, a) {
    const o = a.outcome, pts = o.path, W = 320, H = 96, pad = 8;
    const ys = pts.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), sx = i => pad + i * (W - 2 * pad) / (pts.length - 1), sy = v => H - pad - (v - lo) / ((hi - lo) || 1) * (H - 2 * pad);
    const i0 = pts.findIndex(p => p[0] === o.from), i1 = pts.findIndex(p => p[0] === o.to);
    const col = o.dir === 'up' ? '#D9443A' : o.dir === 'down' ? '#2F8F5B' : '#8C8296';
    return `<svg viewBox="0 0 ${W} ${H}" class="spark" role="img" aria-label="窗口内收盘价"><rect x="${sx(i0)}" y="0" width="${sx(i1) - sx(i0)}" height="${H}" fill="#F2B54433"/><polyline fill="none" stroke="#2B2235" stroke-width="1.5" points="${pts.map((p, i) => sx(i).toFixed(1) + ',' + sy(p[1]).toFixed(1)).join(' ')}"/><circle cx="${sx(i0)}" cy="${sy(pts[i0][1])}" r="3.5" fill="#2B2235"/><circle cx="${sx(i1)}" cy="${sy(pts[i1][1])}" r="4.5" fill="${col}"/></svg>`;
  }
  function chainCompare(q, a, rv) {
    const ideal = new Set(q.ideal);
    return `<div class="bridge">${a.chain.map((n, i) => `<span class="stone ${ideal.has(n) ? 'ok' : 'off'}">${esc(N[n])}</span>${i < a.chain.length - 1 ? `<i class="rope ${ideal.has(n) && ideal.has(a.chain[i + 1]) ? '' : 'broken'}"></i>` : ''}`).join('')}<i class="rope ${rv && rv.verdict === '对' ? '' : 'broken'}"></i><span class="stone tgt">${esc(PG.seriesName(q.target.code))}</span></div>
      <div class="tiny">参考链：${q.ideal.map(n => esc(N[n])).join(' → ')} → 指数。绳桥断开的地方，是你和参考链分岔、或 AI 判定不成立的环节。</div>`;
  }
  function paintResult(q, a, fresh) {
    const box = $('#qs');
    const head = `<div class="qh"><b>${q.live ? '今日一题' : '历史回放题'} · 已提交</b><button class="btn sm" id="qx">关闭</button></div>`;
    const mine = `<div class="mine"><span class="chip">你的判断：${PG.DIR[a.dir]}</span><span class="chip">置信度 ${a.conf}%</span><span class="tiny">${a.chain.map(n => esc(N[n])).join(' → ')}${a.reason ? '｜' + esc(a.reason) : ''}</span></div>`;
    if (!a.settled) {
      box.innerHTML = head + newsBlock(q) + mine + `<div class="card pend"><h3>等待收盘</h3><p>结果将在 ${esc(md(q.target.start))} ${q.target.n > 1 ? '起 ' + q.target.n + ' 个交易日' : ''}收盘后，按真实行情自动对账。下次打开盘感时会提醒你。</p></div>` + DISC;
      $('#qx').onclick = PG.closeQuestion; return;
    }
    const o = a.outcome;
    box.innerHTML = head + `<div class="verdict ${a.correct ? 'win' : 'lose'}"><div class="vd">${a.correct ? '方向判断正确' : '方向判断错误'}</div>
      <div class="vn">${esc(PG.seriesName(q.target.code))} ${esc(md(o.from))} → ${esc(md(o.to))}：<b class="${o.pct > 0 ? 'up' : o.pct < 0 ? 'dn' : ''}">${sgn(o.pct)}</b>，判定为「${PG.DIR[o.dir]}」</div>
      ${spark(q, a)}<div class="vb"><span>本题 Brier 分数 <b>${a.brier.toFixed(3)}</b></span><span class="tiny">（置信度 ${a.conf}% − 结果 ${a.correct}）²，越低越好</span></div></div>` + mine +
      `<div id="rv"><button class="btn teal" id="rvgo">${a.review ? '看复盘' : '打开 AI 复盘'}</button></div>` + newsBlock(q) + DISC;
    if (fresh) { box.querySelector('.verdict').classList.add(a.correct ? 'clear' : 'dust'); }
    $('#qx').onclick = PG.closeQuestion;
    $('#rvgo').onclick = () => openReview(q, a);
    PG.hud();
  }
  async function openReview(q, a) {
    PG.track('open_review', q.id);
    const el = $('#rv'); el.innerHTML = '<div class="card"><p class="muted">铜板在复盘你的推理…（最多 25 秒，超时会改用标准讲解卡）</p></div>';
    await PG.reviewAnswer(a);
    if (!$('#rv')) return;
    const r = a.review;
    el.innerHTML = `<div class="card review" id="rvc"><div class="rh"><span class="badge v${['对', '错', '方向对但理由错'].indexOf(r.verdict)}">${esc(r.verdict)}</span>
      ${r.error_tags.map(t => `<span class="etag" style="--c:${T[t].c}">${ICO(t.toLowerCase(), 18)}${esc(T[t].n)}</span>`).join('')}<span class="tiny src">${a.reviewSrc === 'ai' ? 'AI 复盘 · ' + PG.PROMPT_VERSION : '标准讲解卡（AI 暂不可用' + (a.reviewNote ? '：' + esc(a.reviewNote.slice(0, 40)) : '') + '）'}</span></div>
      ${chainCompare(q, a, r)}
      <p class="rx">${esc(r.explanation)}</p>
      <div class="fu"><b>追问</b><p>${esc(r.follow_up)}</p><button class="chip" id="fuAsk">和铜板聊这个追问</button></div>
      ${r.error_tags.map(t => `<details class="tcard"><summary>讲解卡：${esc(T[t].n)}</summary><p>${esc(T[t].card)}</p><p class="tiny">自检：${esc(T[t].ask)}</p></details>`).join('')}
      <div class="nd2"><span class="tiny">下次重点练</span> <span class="etag" style="--c:${T[r.next_drill].c}">${esc(T[r.next_drill].n)}</span>${r.error_tags.length ? '<span class="tiny">　已按 1 / 3 / 7 天安排同类重练，信件会寄到小屋信箱</span>' : ''}</div>
      <div class="fb" id="fb">${a.fb ? `<span class="tiny">已反馈：${a.fb.v === 'up' ? '有用' : '没用'}，谢谢</span>` : `<span>这条复盘有用吗？</span><button class="chip" data-v="up">有用</button><button class="chip" data-v="down">没用</button><input type="text" id="fbt" maxlength="60" placeholder="一句话意见（选填）">`}</div>
      ${DISC}</div>`;
    $('#fuAsk').onclick = () => { PG._chatSeed = `关于「${q.title}」这题，你的追问是：${r.follow_up}\n我的想法是：`; Q.openRoom('chat'); };
    $$('#fb .chip').forEach(b => b.onclick = () => { a.fb = { v: b.dataset.v, t: ($('#fbt') || {}).value || '' }; PG.track('feedback', q.id, a.fb.v + (a.fb.t ? '|' + a.fb.t : '')); PG.save(); $('#fb').innerHTML = '<span class="tiny">谢谢，已记录</span>'; });
    // "read" = stayed ≥10 s with the review open, or scrolled to its bottom
    const t0 = Date.now(), qs = $('#qs');
    const done = () => { if (a.read) return; a.read = true; PG.track('read_review', q.id, Math.round((Date.now() - t0) / 1000)); PG.save(); };
    const tm = setTimeout(() => { if ($('#rvc')) done(); }, 10000);
    qs.addEventListener('scroll', () => { const c = $('#rvc'); if (c && c.getBoundingClientRect().bottom <= qs.getBoundingClientRect().bottom + 4) { clearTimeout(tm); done(); } });
    $('#rvc').scrollIntoView({ block: 'start', behavior: 'smooth' });
    Q.guide();
  }
  PG._openReview = (qid) => { const a = P.ans[qid], q = PG.byId[qid]; if (!a) return; PG.openQuestion(qid); if (a.settled) openReview(q, a); };

  /* ---------- 晨报社 ---------- */
  const status = q => { const a = P.ans[q.id]; return !a ? ['未做', ''] : !a.settled ? ['待揭晓', 'pend'] : a.correct ? ['对', 'ok'] : ['错', 'no']; };
  Q.ROOMS.news = { tabs: [
    { id: 'q', name: '今日一题', hint: '真实新闻 · 先判断', render(el) {
      const q = PG.todayQuestion();
      el.innerHTML = q ? `${newsBlock(q)}<div class="row" style="margin-top:12px"><button class="btn pri" id="go1">开始作答</button><span class="tiny">平均 2 分钟。提交后锁定，结果用真实行情对账。</span></div>${DISC}` : '<p class="lede">题库已全部完成。去历史题库重温复盘，或回小屋看校准曲线。</p>';
      if (q) $('#go1').onclick = () => PG.openQuestion(q.id);
    } },
    { id: 'bank', name: '历史题库', hint: '30 道已知结果', render(el) {
      const B = PG.QS ? PG.QS.live.concat(PG.QS.bank) : [];
      const done = Object.keys(P.ans).length;
      el.innerHTML = `<p class="muted">历史回放：新闻都摘自观察窗口开盘前发布的早报，结果用沪深 300 / 上证指数的真实收盘价计算。已做 ${done} / ${B.length}。</p>
        <div class="bank">${B.map(q => { const [s, c] = status(q); return `<button class="bq ${c}" data-q="${q.id}"><span class="tiny">${esc(md(q.pub))}${q.live ? ' · 实时' : ''}</span><b>${esc(q.title)}</b><span class="st">${s}</span></button>`; }).join('')}</div>`;
      $$('.bq', el).forEach(b => b.onclick = () => { const a = P.ans[b.dataset.q]; if (a && a.settled && a.review) PG._openReview(b.dataset.q); else PG.openQuestion(b.dataset.q); });
    } },
    { id: 'brief', name: '今日资讯', hint: '读新闻，不做题', needsData: 1, render(el) { oldNews.render(el); } }
  ] };

  /* ---------- 我的小屋 ---------- */
  function calibSVG(W, H) {
    const C = PG.calib(), pad = { l: 46, r: 14, t: 14, b: 40 }, x = v => pad.l + (v - .5) / .45 * (W - pad.l - pad.r), y = v => H - pad.b - v * (H - pad.t - pad.b);
    let s = `<rect x="${pad.l}" y="${pad.t}" width="${W - pad.l - pad.r}" height="${H - pad.t - pad.b}" fill="#FFFDF8" stroke="#2B223544"/>`;
    [0, .25, .5, .75, 1].forEach(v => { s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="#2B223522"/><text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`; });
    s += `<line x1="${x(.5)}" y1="${y(.5)}" x2="${x(.95)}" y2="${y(.95)}" stroke="#2B2235" stroke-dasharray="5 5"/><text x="${x(.93)}" y="${y(.95) - 6}" text-anchor="end" class="tiny">完美校准</text>`;
    C.forEach(b => { const cx = x((b.lo + b.hi) / 200); s += `<text x="${cx}" y="${H - pad.b + 16}" text-anchor="middle">${b.lo}–${b.hi}%</text><text x="${cx}" y="${H - pad.b + 31}" text-anchor="middle" fill="#8C8296">${b.n} 题</text>`; });
    const pts = C.filter(b => b.n);
    if (pts.length > 1) s += `<polyline fill="none" stroke="#E0654A" stroke-width="2.5" points="${pts.map(b => x(b.conf) + ',' + y(b.acc)).join(' ')}"/>`;
    pts.forEach(b => { s += `<line x1="${x(b.conf)}" x2="${x(b.conf)}" y1="${y(b.conf)}" y2="${y(b.acc)}" stroke="${b.acc < b.conf ? '#E0654A' : '#3C8C88'}" stroke-width="2" opacity=".5"/><circle cx="${x(b.conf)}" cy="${y(b.acc)}" r="${5 + Math.min(8, b.n)}" fill="#E0654A" stroke="#2B2235"/><text x="${x(b.conf) + 10}" y="${y(b.acc) - 8}">${Math.round(b.acc * 100)}%</text>`; });
    s += `<text x="${(W + pad.l) / 2}" y="${H - 2}" text-anchor="middle" fill="#5B5168">你给的置信度</text><text transform="translate(12 ${(H - pad.b) / 2}) rotate(-90)" text-anchor="middle" fill="#5B5168">实际准确率</text>`;
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="校准曲线">${s}</svg>`;
  }
  const kpis = () => { const s = PG.settled(), acc = s.length ? s.filter(a => a.correct).length / s.length : null; return `<div class="kpis"><div class="kpi"><b>${PG.brierNow() == null ? '—' : PG.brierNow().toFixed(3)}</b><span>校准分（最近 20 题 Brier）</span></div><div class="kpi"><b>${s.length}</b><span>已对账题数</span></div><div class="kpi"><b>${acc == null ? '—' : Math.round(acc * 100) + '%'}</b><span>方向准确率</span></div><div class="kpi"><b>${PG.streak()}</b><span>连续训练天数</span></div></div>`; };
  const errRows = () => { const E = PG.errorList(); return E.length ? E.map(e => { const q = PG.byId[e.last], a = P.ans[e.last]; return `<div class="erow"><span class="stoneb" style="--c:${T[e.tag].c};--s:${14 + Math.min(e.n, 8) * 4}px"></span><div><b>${esc(T[e.tag].n)}</b> <span class="tiny">${e.n} 次</span><div class="tiny">最近一次：<button class="lnk" data-q="${e.last}">${esc(q.title)}</button></div>${a.review ? `<div class="tiny">复盘：${esc(a.review.explanation.slice(0, 70))}…</div>` : ''}</div></div>`; }).join('') : '<p class="muted">还没有错因记录。做完一题并打开复盘后，这里会出现你的错因石。</p>'; };
  const bindLinks = el => $$('.lnk[data-q]', el).forEach(b => b.onclick = () => PG._openReview(b.dataset.q));
  Q.ROOMS.home = { tabs: [
    { id: 'cal', name: '校准仪', hint: '自认为的把握 vs 真实准确率', render(el) {
      el.innerHTML = `${kpis()}<div class="fig" id="cfig" style="min-height:300px"></div><p class="muted" style="margin-top:8px">点落在虚线下方，说明你在这个置信度上“过度自信”：自认为有 80% 把握，实际只对了一半。每天回来，就是为了把这条线拉回虚线上。</p>`;
      Q.fig($('#cfig'), calibSVG)();
    } },
    { id: 'err', name: '错因清单', hint: '按出现次数排序', render(el) { el.innerHTML = `<div class="errs">${errRows()}</div>`; bindLinks(el); } },
    { id: 'log', name: '判断日志', hint: '每一次判断', render(el) {
      const L = P.order.slice().reverse().map(id => [PG.byId[id], P.ans[id]]).filter(x => x[0]);
      el.innerHTML = L.length ? `<div class="log">${L.map(([q, a]) => `<div class="le ${a.settled ? (a.correct ? 'ok' : 'no') : ''}"><span class="tiny">${new Date(a.t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })}${a.drill ? ' · 重练' : ''}</span><br><button class="lnk" data-q="${q.id}">${esc(q.title)}</button><br>判断 ${PG.DIR[a.dir]} · ${a.conf}% · ${a.chain.map(n => esc(N[n])).join('→')}${a.settled ? ` · 结果 ${PG.DIR[a.outcome.dir]}（${sgn(a.outcome.pct)}）· Brier ${a.brier.toFixed(3)}` : ' · 待揭晓'}${a.review ? ' · ' + esc(a.review.verdict) : ''}</div>`).join('')}</div>` : '<p class="muted">还没有判断记录。</p>';
      bindLinks(el);
    } },
    { id: 'mail', name: '信箱', hint: '到期的重练信件', render(el) {
      const due = PG.dueLetters(), fut = PG.futureLetters();
      el.innerHTML = `<p class="muted">某个错因出现后，会按 1 天、3 天、7 天各寄来一道同类题。重练答对，下次间隔延长；答错，间隔重置为 1 天。</p>
        ${due.length ? due.map(l => `<div class="letter"><b>重练：${esc(T[l.tag].n)}</b><span class="tiny">第 ${l.step + 1} 封 · ${esc(l.due)} 到期</span>${l.q ? `<p>${esc(l.q.title)}</p><button class="btn sm pri" data-q="${l.q.id}" data-t="${l.tag}">拆信作答</button>` : '<p class="tiny">题库里这类题已经做完，等新题入库。</p>'}</div>`).join('') : '<p class="note">信箱是空的：没有到期的重练。</p>'}
        ${fut.length ? `<h3 style="margin-top:16px">在路上的信</h3><ul>${fut.map(d => `<li>${esc(T[d.tag].n)} · ${esc(d.due)} 送达</li>`).join('')}</ul>` : ''}`;
      $$('.letter button', el).forEach(b => b.onclick = () => PG.openQuestion(b.dataset.q, { drill: b.dataset.t }));
    } },
    { id: 'week', name: '周报', hint: '每周日 AI 生成', render(el) { PG.renderWeekly(el); } },
    { id: 'data', name: '我的数据', hint: '导出 / 导入', render(el) {
      el.innerHTML = `<div class="card"><h3>数据存放在哪里</h3><p>${PG.storage === 'cloud' ? '已同步到你的账号（盘感的私有存储，只有你能读），换设备或清缓存也不会丢。' : '目前只存在这个浏览器里。清缓存会丢失，建议定期导出备份。'}</p><p class="tiny">匿名编号：${esc(P.uid || '—')}。盘感不收集手机号、姓名等个人信息。</p></div>
        <div class="card"><h3>导出 / 导入</h3><div class="row"><button class="btn sm teal" id="dEx">导出我的数据</button><label class="btn sm">导入数据<input type="file" id="dIm" accept=".json,application/json" hidden></label></div><div id="dMsg" class="tiny"></div></div>
        <div class="card"><h3>重新开始</h3><button class="btn sm" id="dRs">清除全部记录</button><div id="dRc"></div></div>`;
      $('#dEx').onclick = () => PG.download('pangan-data-' + PG.today() + '.json', PG.exportData(), 'application/json');
      $('#dIm').onchange = e => { const f = e.target.files[0]; if (!f) return; f.text().then(t => { try { PG.importData(t); $('#dMsg').textContent = '已导入 ' + Object.keys(P.ans).length + ' 条判断。'; PG.hud(); } catch (err) { $('#dMsg').textContent = '导入失败：' + err.message; } }); };
      $('#dRs').onclick = () => { $('#dRc').innerHTML = '<p class="note">确定吗？所有判断和画像都会清除。<button class="btn sm pri" id="dRs2">确定清除</button></p>'; $('#dRs2').onclick = () => { PG.resetAll(); location.reload(); }; };
    } }
  ] };
  // stations for the new 小屋 tabs, placed around the old desk
  if (Q.INT && Q.INT.home) { const m = Q.INT.home.stations.me; Q.INT.home.stations = { cal: m, err: { at: [-10, 6, -12], cam: Object.assign({}, m.cam, { tx: -8, yaw: -.3 }) }, log: { at: [0, 9, -18], cam: Object.assign({}, m.cam, { tx: 0, yaw: 0, pitch: .15 }) } }; }
  if (Q.INT) { const pl = { home: '营地 · 校准仪、错因石架和信箱', news: '编辑室 · 今日一题与历史题库', academy: '书库 · 按错因分区的书架', exchange: '交易大厅 · 盲测训练' }; Object.keys(pl).forEach(k => { if (Q.INT[k]) Q.INT[k].place = pl[k]; }); }
  if (Q.INT && Q.INT.news) { const s = Q.INT.news.stations; Q.INT.news.stations = { q: s.today, bank: s.web, brief: s.method }; }
  if (Q.INT && Q.INT.academy) { const s = Q.INT.academy.stations; Q.INT.academy.stations = { fix: s.path, route: s.cert }; }

  PG.download = async (name, text, type) => {
    try { const d = window.claude && await window.claude.use('downloads'); if (d) { await d.save({ filename: name, data: text }); return; } } catch (e) { if (e && e.code === 'cancelled') return; }
    const u = URL.createObjectURL(new Blob(['﻿' + text], { type: type || 'text/plain' })); const a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(u); a.remove(); }, 500);
  };

  /* ---------- weekly report ---------- */
  PG.weekStats = (wk) => {
    const inW = P.order.map(id => P.ans[id]).filter(a => a && PG.weekKey(a.day) === wk), prev = P.order.map(id => P.ans[id]).filter(a => a && PG.weekKey(a.day) === PG.addDays(wk, -7));
    const avg = l => { const s = l.filter(a => a.settled); return s.length ? s.reduce((t, a) => t + a.brier, 0) / s.length : null; };
    const tags = {}; inW.forEach(a => a.review && a.review.error_tags.forEach(t => tags[t] = (tags[t] || 0) + 1));
    const top = Object.entries(tags).sort((a, b) => b[1] - a[1]);
    return { n: inW.length, b: avg(inW), b0: avg(prev), top };
  };
  PG.weeklyLocal = st => {
    const d = st.b == null ? '本周还没有已对账的题。' : st.b0 == null ? `本周平均 Brier ${st.b.toFixed(3)}，这是你的第一周基线。` : `本周平均 Brier ${st.b.toFixed(3)}，上周 ${st.b0.toFixed(3)}，${st.b < st.b0 ? '校准在变好' : st.b > st.b0 ? '校准变差了' : '和上周持平'}。`;
    const t = st.top[0] ? `最常见的错因是「${T[st.top[0][0]].n}」（${st.top[0][1]} 次）。下周重点：${T[st.top[0][0]].ask}` : '本周没有记录到错因，下周继续保持每题写清传导链。';
    return `本周完成 ${st.n} 题。${d}${t}`;
  };
  PG.renderWeekly = async el => {
    const wk = PG.weekKey(PG.today()), isSun = new Date(PG.today() + 'T00:00:00Z').getUTCDay() === 0, st = PG.weekStats(wk), rep = P.weekly[wk];
    const list = Object.entries(P.weekly).sort((a, b) => a[0] < b[0] ? 1 : -1);
    el.innerHTML = `<p class="muted">每周日由 AI 生成本周复盘（200 字以内）：校准分变化、最常见的错因、下周重点。数字全部来自你的判断记录。</p>
      <div class="kpis"><div class="kpi"><b>${st.n}</b><span>本周题数</span></div><div class="kpi"><b>${f2(st.b)}</b><span>本周 Brier</span></div><div class="kpi"><b>${f2(st.b0)}</b><span>上周 Brier</span></div></div>
      <div id="wkNow">${rep ? '' : `<button class="btn sm teal" id="wkGo">${isSun ? '生成本周周报' : '提前预览本周周报'}</button>`}</div>
      ${list.map(([k, r]) => `<div class="card"><h3>${esc(md(k))} 那一周</h3><p>${esc(r.text)}</p><span class="tiny">${r.src === 'ai' ? 'AI 生成' : '本地模板'} · ${new Date(r.t).toLocaleString('zh-CN')}</span></div>`).join('')}`;
    const go = async () => {
      $('#wkNow').innerHTML = '<p class="muted">铜板在写周报…</p>';
      const local = PG.weeklyLocal(st);
      let text = local, src = 'local';
      try {
        const nums = `本周题数 ${st.n}；本周平均 Brier ${f2(st.b)}；上周平均 Brier ${f2(st.b0)}；本周错因：${st.top.map(([t, n]) => T[t].n + ' ' + n + ' 次').join('、') || '无'}`;
        const t = await PG.callText(`${Q.RULES()}\n\n请为用户写本周训练周报，不超过 200 字，包含：本周校准分变化、最常见的错因、下周重点（一个具体可做的练习）。只能使用下面的数字，不要生成其他数字。\n【本周数据】${nums}\n【最近判断】\n${PG.recentSummary()}`, 25000);
        if (t && t.length <= 220 && !PG.adviceHit(t) && PG.numbersOk(t, new Set((nums.match(/\d+(?:\.\d+)?/g) || []).map(Number)))) { text = t; src = 'ai'; } else PG.fail('weekly', '输出不合规，改用模板');
      } catch (e) { PG.fail('weekly', e.code || e.message); }
      P.weekly[wk] = { text, src, t: Date.now() }; PG.save(); PG.renderWeekly(el);
    };
    if ($('#wkGo')) $('#wkGo').onclick = go;
    if (isSun && !rep && st.n) go();
  };

  /* ---------- 书院：按错因补课 ---------- */
  Q.ROOMS.academy = { tabs: [
    { id: 'fix', name: '按错因补课', hint: '先补最常犯的', render(el) {
      const E = PG.errorList(), order = E.map(e => e.tag).concat(Object.keys(T).filter(t => !E.some(e => e.tag === t)));
      el.innerHTML = `<p class="muted">书架按错因分区。亮灯的是你需要补的区域，按出现次数排序；每张卡配一道同类题。</p>
        <div class="shelf">${order.map(t => { const e = E.find(x => x.tag === t), q = PG.pickFor(t); return `<div class="book2 ${e ? 'lit' : ''}" style="--c:${T[t].c}"><div class="bh2">${ICO(t.toLowerCase(), 26)}<b>${esc(T[t].n)}</b>${e ? `<span class="tiny">出现 ${e.n} 次</span>` : '<span class="tiny">暂未出现</span>'}</div><p>${esc(T[t].card)}</p><p class="tiny">自检：${esc(T[t].ask)}</p>${q ? `<button class="btn sm" data-q="${q.id}" data-t="${t}">练一道同类题</button>` : ''}</div>`; }).join('')}</div>`;
      $$('.book2 button', el).forEach(b => b.onclick = () => PG.openQuestion(b.dataset.q, { drill: P.drills[b.dataset.t] ? b.dataset.t : null }));
    } },
    { id: 'route', name: '学习路线', hint: '书单与证书（参考）', render(el) { oldPath.render(el); } }
  ] };

  /* ---------- 铜板：围绕判断日志 ---------- */
  Q.ROOMS.chat = { title: '问铜板', tabs: [{ id: 'c', name: '对话', render(el) {
    el.innerHTML = `<div class="chat"><div class="msgs" id="msgs"></div><div class="row" style="margin:6px 0" id="sugg"></div>
      <form class="chatin" id="cf"><input id="ci" type="text" placeholder="聊聊你最近的一次判断" autocomplete="off"><button class="btn pri">发送</button></form><p class="disc">${esc(PG.DISCLAIMER)}</p></div>`;
    const box = $('#msgs');
    const paint = () => { box.innerHTML = (P.chat.length ? '' : `<div class="m ai">我是铜板。我只聊你的判断：哪题为什么错、你的置信度准不准、传导链哪一环最弱。我不推荐股票，也不给买卖建议。</div>`) + P.chat.map(m => `<div class="m ${m.r === 'u' ? 'me' : 'ai'}">${esc(m.t)}</div>`).join(''); box.scrollTop = box.scrollHeight; };
    paint();
    const sug = ['我最常犯的错是什么？', '我是不是太自信了？', '帮我复盘最近一道错题', '下一题我该注意什么？'];
    $('#sugg').innerHTML = sug.map(s => `<button class="chip" type="button">${esc(s)}</button>`).join('');
    $$('#sugg .chip').forEach(b => b.onclick = () => { $('#ci').value = b.textContent; $('#cf').requestSubmit(); });
    if (PG._chatSeed) { $('#ci').value = PG._chatSeed; PG._chatSeed = null; }
    $('#cf').onsubmit = async e => {
      e.preventDefault(); const q = $('#ci').value.trim(); if (!q) return; $('#ci').value = '';
      P.chat.push({ r: 'u', t: q }); P.chat = P.chat.slice(-30); paint();
      if (PG.isAdviceQuestion(q)) { P.chat.push({ r: 'a', t: PG.REFUSE, refuse: 1 }); PG.save(); paint(); return; }
      const d = document.createElement('div'); d.className = 'm ai'; d.textContent = '铜板在想…'; box.appendChild(d); box.scrollTop = box.scrollHeight;
      const E = PG.errorList().slice(0, 3).map(e => T[e.tag].n + ' ' + e.n + ' 次').join('、') || '暂无';
      const hist = P.chat.slice(-8).map(m => (m.r === 'u' ? '用户：' : '铜板：') + m.t).join('\n');
      try {
        let t = await PG.callText(`${Q.RULES()}\n\n【用户的判断日志（最近 10 次）】\n${PG.recentSummary()}\n【高频错因】${E}\n【校准分】${PG.brierNow() == null ? '暂无' : PG.brierNow().toFixed(3)}\n\n【对话】\n${hist}\n\n请以铜板的身份回答用户最后一句。若用户问与判断训练无关的泛泛知识，用一句话把话题拉回他的判断日志。`, 30000, ({ text }) => { d.textContent = text; box.scrollTop = box.scrollHeight; });
        if (PG.adviceHit(t)) t = PG.REFUSE;
        P.chat.push({ r: 'a', t }); PG.save(); d.textContent = t;
      } catch (err) {
        const off = '（离线）我现在连不上模型。先去小屋看看你的错因清单，挑出现最多的那一个，到书院读它的讲解卡，再做一道同类题。';
        d.textContent = off; P.chat.push({ r: 'a', t: off }); PG.save();
      }
    };
    setTimeout(() => $('#ci').focus(), 50);
  } }] };

  /* ---------- gate (invite code → disclaimer → two questions) ---------- */
  Q.onboard = () => {
    const host2 = $('#obHost'), prof = { track: '', bg: '' };
    const s1 = () => {
      host2.innerHTML = `<div class="ob"><div class="obp"><div class="tiny">盘感内测</div><h2>输入邀请码</h2><p class="muted">盘感是 AI 陪练的投资判断训练平台：每天一条真实新闻，先下判断，再用行情对账，最后由 AI 复盘你的推理。</p>
        <input type="text" id="obi" maxlength="12" placeholder="PG-XXXXX" autocomplete="off" style="width:100%;margin:14px 0;text-transform:uppercase">
        <p class="tiny">每个邀请码对应一个匿名编号，不收集手机号、姓名等个人信息。邀请码请向发布者索取</p><div id="obm" class="tiny" style="color:var(--brick)"></div>
        <div class="row" style="justify-content:flex-end"><button class="btn pri" id="obn">进入</button></div></div></div>`;
      const go = () => { if (PG.enter($('#obi').value)) s2(); else $('#obm').textContent = PG.betaOver() ? '这一期内测已经结束，感谢关注。' : '邀请码不正确，请检查后再试。'; };
      $('#obn').onclick = go; $('#obi').onkeydown = e => { if (e.key === 'Enter') go(); }; setTimeout(() => $('#obi').focus(), 30);
    };
    const s2 = () => {
      host2.innerHTML = `<div class="ob"><div class="obp"><div class="tiny">开始之前</div><h2>这是训练，不是投资建议</h2>
        <p class="note" style="margin:12px 0">${esc(PG.DISCLAIMER)}</p><ul class="muted"><li>不推荐任何股票、基金，不给买卖点和仓位。</li><li>不接入实盘交易。</li><li>所有涨跌数字来自真实行情数据，AI 只负责点评你的推理。</li></ul>
        <div class="lab" style="margin-top:12px">你在准备哪个方向？</div><div class="choices" id="c1">${[['research', '二级投研 / 券商研究所'], ['vc', '一级市场 VC / PE / FA'], ['other', '还没想好']].map(o => `<button class="opt" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
        <div class="lab">专业背景</div><div class="choices" id="c2">${[['fin', '财经相关专业'], ['cross', '跨专业']].map(o => `<button class="opt" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn pri" id="go" disabled>我已了解，开始训练</button></div></div></div>`;
      const ok = () => { $('#go').disabled = !(prof.track && prof.bg); };
      [['#c1', 'track'], ['#c2', 'bg']].forEach(([s, k]) => $$(s + ' .opt').forEach(b => b.onclick = () => { prof[k] = b.dataset.v; $$(s + ' .opt').forEach(x => x.setAttribute('aria-pressed', x === b)); ok(); }));
      $('#go').onclick = () => {
        P.profile = prof; P.marks.disc = Date.now(); PG.save();
        S.profile = S.profile || { name: '练习生', level: prof.bg === 'fin' ? 'pro' : 'some', goals: [], market: 'A', look: { skin: Q.LOOK.skin[0], hair: Q.LOOK.hair[1], hairStyle: 'short', hat: 'none', coat: Q.LOOK.coat[1], scarf: Q.LOOK.scarf[0] } };
        S.stage = 'city'; Q.save(); host2.innerHTML = ''; Q.enterCity(); PG.paintToday();
      };
    };
    if (!P.uid) s1(); else s2();
  };
})();
