/* 钱路城 v5 · core: state, data, AI guide, rooms, onboarding, avatar */
var Q = window.Q = {};
(function () {
  const KEY = 'qianlu-city-v4';
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (x, d = 2) => (x == null || isNaN(x)) ? '—' : Number(x).toLocaleString('zh-CN', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 1) => (x == null || isNaN(x)) ? '—' : (x > 0 ? '+' : '') + (x * 100).toFixed(d) + '%';
  const cls = x => x > 0 ? 'up' : x < 0 ? 'dn' : '';
  Object.assign(Q, { $, $$, esc, fmt, pct, cls });

  /* ---------- state ---------- */
  const fresh = () => ({ v: 4, stage: 'ob', profile: null, visited: {}, done: {}, journal: [], quiz: {}, trades: [], pos: null, chat: [] });
  let S;
  try { S = JSON.parse(localStorage.getItem(KEY) || 'null') || fresh(); } catch (e) { S = fresh(); }
  if (!S.v) S = fresh();
  Q.S = S;
  Q.save = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } };
  Q.reset = () => { try { localStorage.removeItem(KEY); } catch (e) { } location.reload(); };
  Q.log = (kind, text, data) => { S.journal.unshift({ t: Date.now(), kind, text, data: data || null }); S.journal = S.journal.slice(0, 200); Q.save(); };
  Q.toast = (t, ms = 2200) => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.appendChild(d); setTimeout(() => d.remove(), ms); };

  /* ---------- data ---------- */
  Q.D = { market: null, news: null, err: null };
  Q.ready = Promise.all([
    fetch('data/market.json').then(r => { if (!r.ok) throw new Error('market ' + r.status); return r.json(); }),
    fetch('data/news.json').then(r => { if (!r.ok) throw new Error('news ' + r.status); return r.json(); })
  ]).then(([m, n]) => { Q.D.market = m; Q.D.news = n; }).catch(e => { Q.D.err = String(e.message || e); });
  Q.series = code => {
    const s = Q.D.market && Q.D.market.series[code];
    if (!s) return null;
    if (!s._x) s._x = s.rows.map(r => ({ d: r[0], o: r[1], h: r[2], l: r[3], c: r[4], v: r[5] }));
    return s._x;
  };

  /* ---------- AI (sample capability) ---------- */
  let SAMPLE = null, sampleTried = false;
  const sampleP = new Promise(res => {
    let n = 0;
    const tryUse = () => {
      if (window.claude && typeof window.claude.use === 'function') {
        window.claude.use('sample').then(s => { SAMPLE = s; sampleTried = true; res(s); }).catch(() => { sampleTried = true; res(null); });
      } else if (n++ < 40) setTimeout(tryUse, 250); else { sampleTried = true; res(null); }
    };
    tryUse();
  });
  Q.hasAI = () => !!SAMPLE;
  const LV = { zero: '完全零基础（用生活类比，不用术语）', some: '有一点基础（可以用术语，但每个术语先解释）', trade: '自己交易过（可直接用常见术语，重点讲逻辑和风险）', pro: '金融相关背景（直接用专业语言）' };
  Q.RULES = () => `你是“铜板”，钱路城里的金融学习向导，一枚会说话的古铜钱。你的职责是帮助用户理解信息、建立自己的判断框架，而不是替用户做决定。
硬规则：
1. 不推荐任何具体股票、基金、理财产品，不给买卖时点、目标价、仓位建议。用户问“该不该买/会不会涨”，改为给出判断框架、需要核实的信息和风险。
2. 只依据提供给你的数据讲事实；不知道就直说，并告诉用户去哪里核实（交易所公告、巨潮资讯网、央行、统计局、公司年报）。
3. 区分“事实”“推理”“猜测”，推理链要讲清楚每一步。
4. 用户水平：${LV[(S.profile || {}).level] || LV.zero}。
5. 中文回答，200 字以内，结尾给一句“你可以自己观察：……”。`;
  Q.context = (extra) => {
    const p = S.profile || {};
    const j = S.journal.slice(0, 8).map(e => '- ' + e.text).join('\n');
    const n = Q.D.news;
    return `【用户】${p.name || '新居民'}；水平：${p.level || '未知'}；目标：${(p.goals || []).join('、')}；关注市场：${p.market || ''}。
【最近的学习记录】\n${j || '（暂无）'}
${n ? '【今日行情快照 ' + n.asof + '】' + n.snapshot.map(s => s.k + ' ' + s.v + ' ' + s.c).join('；') : ''}
${extra || ''}`;
  };
  Q.ai = async (prompt, opt = {}) => {
    await sampleP;
    if (!SAMPLE) { const e = new Error('offline'); e.code = 'offline'; throw e; }
    const input = typeof prompt === 'string' ? Q.RULES() + '\n\n' + prompt : prompt;
    const o = { modelTier: opt.tier || 'default' };
    if (opt.cache === false) o.cache = false;
    if (opt.onText) o.onText = opt.onText;
    if (opt.json) return SAMPLE.json(input, o);
    const r = await SAMPLE(input, o);
    return r.text;
  };
  Q.aiInto = async (el, prompt, fallback) => {
    el.hidden = false; el.textContent = '铜板在想…';
    try {
      const t = await Q.ai(prompt, { onText: ({ text }) => { el.textContent = text; } });
      el.textContent = t;
      return t;
    } catch (e) {
      el.textContent = (e.code === 'offline' || e.code === 'not_granted' || e.code === 'quota' || e.code === 'ended' || e.code === 'not_started' || e.code === 'bad_code') ? ((e.code !== 'offline' ? e.message + '。' : '') + (fallback || '铜板现在连不上 AI，下面的讲解是离线版。')) : '铜板暂时答不上来（' + (e.message || e.code) + '），稍后再试。';
    }
  };

  /* ---------- drawing helpers shared ---------- */
  Q.PAL = { paper: '#F1E4C6', paper2: '#E9D8B3', ink: '#2B2420', brick: '#B9472F', teal: '#2F6F73', mustard: '#E0A93B', sage: '#6E8B5B', navy: '#3D4F7A', rose: '#D98C7A', cream: '#FFF6E2' };
  Q.LOOK = {
    skin: ['#F3D2B3', '#E2B48C', '#C98E62', '#8E5B3A'],
    hair: ['#2B2420', '#6B3E26', '#B9472F', '#D9B06A'],
    hairStyle: [['short', '短发'], ['bob', '齐耳'], ['bun', '丸子头'], ['curly', '卷发']],
    hat: [['none', '不戴'], ['beret', '贝雷帽'], ['cap', '报童帽'], ['straw', '草帽']],
    coat: ['#B9472F', '#2F6F73', '#3D4F7A', '#6E8B5B', '#E0A93B', '#8C5A7A'],
    scarf: ['#E0A93B', '#F1E4C6', '#B9472F', '#2F6F73']
  };
  Q.drawKid = (g, x, y, s, L, frame = 0, face = 1) => {
    const P = Q.PAL, lw = 1.6 * s;
    g.save(); g.translate(x, y); g.scale(face * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
    g.strokeStyle = P.ink; g.lineWidth = lw / s;
    // shadow
    g.fillStyle = 'rgba(43,36,32,.22)'; g.beginPath(); g.ellipse(0, 0, 9, 3.2, 0, 0, 7); g.fill();
    // legs
    const sw = frame ? 2.4 : 0;
    g.fillStyle = P.ink;
    g.beginPath(); g.moveTo(-3, -8); g.lineTo(-3 - sw, -1); g.stroke();
    g.beginPath(); g.moveTo(3, -8); g.lineTo(3 + sw, -1); g.stroke();
    g.beginPath(); g.ellipse(-3 - sw, -0.8, 2.4, 1.4, 0, 0, 7); g.fill();
    g.beginPath(); g.ellipse(3 + sw, -0.8, 2.4, 1.4, 0, 0, 7); g.fill();
    // coat
    g.fillStyle = L.coat; g.beginPath(); g.moveTo(-6, -25); g.quadraticCurveTo(-9, -14, -8, -7); g.lineTo(8, -7); g.quadraticCurveTo(9, -14, 6, -25); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, -24); g.lineTo(0, -8); g.stroke();
    g.fillStyle = P.ink; g.beginPath(); g.arc(1.8, -18, .9, 0, 7); g.arc(1.8, -13, .9, 0, 7); g.fill();
    // arm
    g.fillStyle = L.coat; g.beginPath(); g.ellipse(6.5, -17 + (frame ? 1 : 0), 2.4, 6, frame ? -.25 : .15, 0, 7); g.fill(); g.stroke();
    // scarf
    g.fillStyle = L.scarf; g.beginPath(); g.moveTo(-6, -26); g.quadraticCurveTo(0, -22, 6, -26); g.lineTo(6, -24); g.quadraticCurveTo(0, -20, -6, -24); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-3, -24); g.lineTo(-5, -17); g.lineTo(-2, -17.5); g.closePath(); g.fill(); g.stroke();
    // head
    g.fillStyle = L.skin; g.beginPath(); g.arc(0, -33, 8.5, 0, 7); g.fill(); g.stroke();
    // hair
    g.fillStyle = L.hair;
    const st = L.hairStyle;
    g.beginPath();
    if (st === 'bob') { g.moveTo(-9, -30); g.quadraticCurveTo(-10, -43, 0, -42.5); g.quadraticCurveTo(10, -43, 9, -30); g.lineTo(6, -31); g.quadraticCurveTo(3, -37, -4, -36); g.lineTo(-6, -30); g.closePath(); }
    else if (st === 'curly') { for (let i = 0; i < 7; i++) { const a = Math.PI * (1.05 + i * 0.15); g.moveTo(Math.cos(a) * 8.5 + 3, -33 + Math.sin(a) * 8.5); g.arc(Math.cos(a) * 8.5, -33 + Math.sin(a) * 8.5, 3, 0, 7); } }
    else { g.moveTo(-8.6, -32); g.quadraticCurveTo(-9, -43, 1, -42.5); g.quadraticCurveTo(9.5, -42, 8.6, -33); g.quadraticCurveTo(3, -38, -3, -36.5); g.quadraticCurveTo(-6, -35, -8.6, -32); g.closePath(); }
    g.fill(); g.stroke();
    if (st === 'bun') { g.beginPath(); g.arc(-1, -44.5, 3.6, 0, 7); g.fill(); g.stroke(); }
    // face
    g.fillStyle = P.ink; g.beginPath(); g.arc(3, -32.5, 1, 0, 7); g.arc(6.4, -32.5, 1, 0, 7); g.fill();
    g.fillStyle = 'rgba(217,140,122,.7)'; g.beginPath(); g.ellipse(1.5, -29.5, 1.8, 1.1, 0, 0, 7); g.fill();
    g.beginPath(); g.moveTo(4, -29); g.quadraticCurveTo(5.2, -28, 6.4, -29); g.stroke();
    // hat
    if (L.hat === 'beret') { g.fillStyle = P.brick; g.beginPath(); g.ellipse(0, -40, 9.5, 3.8, -.12, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(0, -44); g.lineTo(0, -46); g.stroke(); }
    if (L.hat === 'cap') { g.fillStyle = P.navy; g.beginPath(); g.moveTo(-8.5, -38); g.quadraticCurveTo(0, -48, 8.5, -38.5); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.moveTo(3, -38.5); g.lineTo(12, -37.5); g.stroke(); }
    if (L.hat === 'straw') { g.fillStyle = P.mustard; g.beginPath(); g.ellipse(0, -39, 13, 3.4, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.moveTo(-6, -39.5); g.quadraticCurveTo(0, -49, 6, -39.5); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = P.brick; g.beginPath(); g.moveTo(-6, -41); g.lineTo(6, -41); g.stroke(); }
    g.restore();
  };
  Q.drawCoin = (g, cx, cy, r, t = 0) => {
    const P = Q.PAL;
    g.save(); g.translate(cx, cy + Math.sin(t / 380) * r * .06);
    g.lineWidth = r * .09; g.strokeStyle = P.ink;
    g.fillStyle = '#C98A1E'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#E8B54A'; g.beginPath(); g.arc(-r * .08, -r * .08, r * .8, 0, 7); g.fill();
    g.fillStyle = P.paper2; g.fillRect(-r * .2, -r * .62, r * .4, r * .4); g.strokeRect(-r * .2, -r * .62, r * .4, r * .4);
    g.fillStyle = P.ink; g.beginPath(); g.arc(-r * .32, r * .02, r * .1, 0, 7); g.arc(r * .32, r * .02, r * .1, 0, 7); g.fill();
    g.beginPath(); g.lineWidth = r * .08; g.arc(0, r * .18, r * .22, .2, Math.PI - .2); g.stroke();
    g.fillStyle = 'rgba(185,71,47,.5)'; g.beginPath(); g.ellipse(-r * .52, r * .2, r * .12, r * .07, 0, 0, 7); g.ellipse(r * .52, r * .2, r * .12, r * .07, 0, 0, 7); g.fill();
    g.restore();
  };

  /* ---------- stations ---------- */
  Q.ST = {
    academy: { name: '书院', sub: '学习路线与书单', why: '先看清整张地图：从管钱到股票、宏观、量化、创投，每一站读什么、练什么。' },
    news: { name: '晨报社', sub: '今日资讯，按你的水平改写', why: '每天的真实新闻被拆成“发生了什么、为什么重要、会影响谁”。' },
    tide: { name: '观潮塔', sub: '行情曲线、拐点与指标', why: '在真实的上证、沪深300 走势上，自动标出拐点并解释。' },
    exchange: { name: '交易所', sub: '盲测训练与交易规则', why: '用真实历史行情做不看答案的买卖练习，再熟悉 A 股、港股、美股的规则差异。' },
    quant: { name: '量化工坊', sub: '第一条策略与过拟合', why: '把一个简单的规则变成代码思路，在真实数据上回测，亲眼看见过拟合。' },
    vc: { name: '创投街', sub: '一级市场：估值、稀释、清算优先', why: '做一回早期基金分析师：算投后估值、看稀释、拆退出时谁拿多少钱。' },
    home: { name: '我的小屋', sub: '判断日志与铜板的记忆', why: '你做过的每次判断都记在这里，铜板据此调整讲解方式。' }
  };
  Q.route = () => {
    const g = (S.profile && S.profile.goals) || [];
    const r = ['academy', 'news', 'tide', 'exchange'];
    if (g.includes('quant')) r.push('quant');
    if (g.includes('vc')) r.push('vc');
    ['quant', 'vc'].forEach(x => { if (!r.includes(x)) r.push(x); });
    r.push('home');
    return r;
  };
  Q.next = () => Q.route().find(k => !S.visited[k] && k !== 'home') || 'news';

  /* ---------- rooms ---------- */
  Q.ROOMS = {};
  let cur = null;
  Q.openRoom = (id, tab) => {
    const R = Q.ROOMS[id]; if (!R) return;
    S.visited[id] = (S.visited[id] || 0) + 1; Q.save();
    const host = $('#roomHost');
    const st = Q.ST[id] || { name: R.title, sub: R.sub };
    host.innerHTML = `<div class="room" role="dialog" aria-modal="true" aria-label="${esc(st.name)}"><div class="book">
      <div class="bh"><canvas width="108" height="96"></canvas><div><h2>${esc(st.name)}</h2><div class="sub">${esc(st.sub)}</div></div>
      <button class="btn sm x" id="rx">回到城里</button></div>
      ${R.tabs.length > 1 ? `<div class="tabs" role="tablist">${R.tabs.map(t => `<button role="tab" data-t="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : ''}
      <div class="bb" id="rb"></div></div></div>`;
    const ic = $('.bh canvas', host); if (Q.drawIcon) Q.drawIcon(ic.getContext('2d'), id, 108, 96);
    $('#rx').onclick = Q.closeRoom;
    host.firstChild.addEventListener('click', e => { if (e.target === host.firstChild) Q.closeRoom(); });
    const show = tid => {
      const t = R.tabs.find(x => x.id === tid) || R.tabs[0];
      $$('.tabs button', host).forEach(b => b.setAttribute('aria-selected', b.dataset.t === t.id));
      const rb = $('#rb'); rb.innerHTML = ''; rb.scrollTop = 0;
      if (Q.D.err && t.needsData) { rb.innerHTML = `<div class="note">数据文件没有载入（${esc(Q.D.err)}）。刷新页面再试。</div>`; return; }
      t.render(rb);
    };
    $$('.tabs button', host).forEach(b => b.onclick = () => show(b.dataset.t));
    cur = id; Q.roomArg = tab;
    Q.ready.then(() => show(tab));
    document.addEventListener('keydown', escKey);
  };
  const escKey = e => { if (e.key === 'Escape') Q.closeRoom(); };
  Q.closeRoom = () => { $('#roomHost').innerHTML = ''; cur = null; document.removeEventListener('keydown', escKey); Q.guide(); };

  /* figure helper: svg box with ResizeObserver */
  Q.fig = (el, draw) => {
    const ro = new ResizeObserver(() => { const W = el.clientWidth, H = el.clientHeight; if (W > 0) el.innerHTML = draw(W, H); });
    ro.observe(el); el._ro = ro;
    return () => { const W = el.clientWidth, H = el.clientHeight; if (W > 0) el.innerHTML = draw(W, H); };
  };

  /* ---------- chat with 铜板 ---------- */
  Q.ROOMS.chat = {
    title: '问铜板', tabs: [{
      id: 'c', name: '对话', render(el) {
        el.innerHTML = `<div class="chat"><div class="msgs" id="msgs"></div>
        <div class="row" style="margin:6px 0" id="sugg"></div>
        <form class="chatin" id="cf"><input id="ci" type="text" placeholder="比如：美债收益率涨了，为什么 A 股科技股也会受影响？" autocomplete="off"><button class="btn pri">发送</button></form></div>`;
        const box = $('#msgs');
        const paint = () => {
          box.innerHTML = (S.chat.length ? '' : `<div class="m ai">我是铜板。今天的新闻、你看不懂的曲线、交易练习里的决定，都可以拿来问我。我不会告诉你买什么，但会陪你把道理想清楚。</div>`) +
            S.chat.map(m => `<div class="m ${m.r === 'u' ? 'me' : 'ai'}">${esc(m.t)}</div>`).join('');
          box.scrollTop = box.scrollHeight;
        };
        paint();
        const sug = ['今天最值得我花 5 分钟理解的是哪条新闻？', '美债逼近 5% 和我有什么关系？', '我该先读哪本书？', '根据我的学习记录，我最薄弱的是什么？'];
        $('#sugg').innerHTML = sug.map(s => `<button class="chip" type="button">${esc(s)}</button>`).join('');
        $$('#sugg .chip').forEach(b => b.onclick = () => { $('#ci').value = b.textContent; $('#cf').requestSubmit(); });
        $('#cf').onsubmit = async e => {
          e.preventDefault();
          const q = $('#ci').value.trim(); if (!q) return;
          $('#ci').value = '';
          S.chat.push({ r: 'u', t: q }); S.chat = S.chat.slice(-30); paint();
          const d = document.createElement('div'); d.className = 'm ai'; d.textContent = '铜板在想…'; box.appendChild(d); box.scrollTop = box.scrollHeight;
          const n = Q.D.news;
          const extra = n ? '【今日资讯标题】\n' + n.items.map(i => '- ' + i.title + '：' + i.one.pro).join('\n') : '';
          const hist = S.chat.slice(-8).map(m => (m.r === 'u' ? '用户：' : '铜板：') + m.t).join('\n');
          try {
            const t = await Q.ai(`${Q.context(extra)}\n\n【对话】\n${hist}\n\n请以铜板的身份回答用户最后一句。`, { cache: false, onText: ({ text }) => { d.textContent = text; box.scrollTop = box.scrollHeight; } });
            S.chat.push({ r: 'a', t }); Q.save();
            d.textContent = t;
          } catch (err) {
            const off = '（离线）我现在连不上 AI。你可以先去晨报社看今天的“影响链”，或者到书院按路线读第一本书。等 AI 恢复后，我就能结合你的记录回答。';
            d.textContent = off; S.chat.push({ r: 'a', t: off }); Q.save();
          }
        };
        setTimeout(() => $('#ci').focus(), 50);
      }
    }]
  };
  Q.ST.chat = { name: '问铜板', sub: '会记得你学过什么的向导' };

  /* ---------- onboarding ---------- */
  const QS = [
    { k: 'name', q: '先认识一下。你希望别人在城里怎么称呼你？', type: 'text', ph: '比如：小林' },
    { k: 'level', q: '你现在和投资的关系是？', opts: [['zero', '完全没碰过，没开过证券账户'], ['some', '买过基金或理财，股票只是听说'], ['trade', '开过户，自己买卖过股票'], ['pro', '学金融或在相关行业工作']] },
    { k: 'goals', q: '最想学会哪些？（可多选）', multi: true, opts: [['news', '看懂新闻，知道市场在发生什么'], ['stock', '学会分析和买卖股票的基本方法'], ['quant', '入门量化，用数据和代码做判断'], ['vc', '了解一级市场和风险投资'], ['money', '先把自己的钱管好']] },
    { k: 'market', q: '更想先熟悉哪个市场？', opts: [['A', 'A 股'], ['US', '美股和港股'], ['both', '都想看']] },
    { k: 'time', q: '每周大概能投入多少时间？', opts: [['10m', '每天 10 分钟'], ['2h', '每周 1–2 小时'], ['5h', '每周 3 小时以上']] }
  ];
  Q.onboard = () => {
    const host = $('#obHost');
    const P = { name: '', level: '', goals: [], market: '', time: '', look: { skin: Q.LOOK.skin[0], hair: Q.LOOK.hair[1], hairStyle: 'short', hat: 'beret', coat: Q.LOOK.coat[0], scarf: Q.LOOK.scarf[0] } };
    let i = 0;
    const step = () => {
      if (i < QS.length) {
        const s = QS[i];
        host.innerHTML = `<div class="ob"><div class="obp"><div class="tiny">入城登记 · ${i + 1} / ${QS.length + 1}</div><h2>${esc(s.q)}</h2>
        ${s.type === 'text' ? `<input type="text" id="obi" maxlength="12" placeholder="${esc(s.ph)}" style="width:100%;margin:14px 0" value="${esc(P[s.k])}">` :
            `<div class="choices">${s.opts.map(o => `<button class="opt" data-v="${o[0]}" aria-pressed="${s.multi ? P[s.k].includes(o[0]) : P[s.k] === o[0]}">${esc(o[1])}</button>`).join('')}</div>`}
        <div class="row" style="justify-content:space-between"><button class="btn" id="obb" ${i ? '' : 'disabled'}>上一步</button><button class="btn pri" id="obn">下一步</button></div></div></div>`;
        const ok = () => { $('#obn').disabled = s.type === 'text' ? !$('#obi').value.trim() : s.multi ? !P[s.k].length : !P[s.k]; };
        if (s.type === 'text') { const inp = $('#obi'); inp.oninput = ok; inp.onkeydown = e => { if (e.key === 'Enter' && inp.value.trim()) $('#obn').click(); }; setTimeout(() => inp.focus(), 30); }
        $$('.choices .opt', host).forEach(b => b.onclick = () => {
          if (s.multi) { const a = P[s.k], v = b.dataset.v; a.includes(v) ? a.splice(a.indexOf(v), 1) : a.push(v); b.setAttribute('aria-pressed', a.includes(v)); }
          else { P[s.k] = b.dataset.v; $$('.choices .opt', host).forEach(x => x.setAttribute('aria-pressed', x === b)); }
          ok();
          if (!s.multi) setTimeout(() => { i++; step(); }, 160);
        });
        ok();
        $('#obb').onclick = () => { i--; step(); };
        $('#obn').onclick = () => { if (s.type === 'text') P.name = $('#obi').value.trim(); i++; step(); };
      } else if (i === QS.length) {
        const L = Q.LOOK;
        const swc = (k, arr) => `<div class="sw" data-k="${k}">${arr.map(c => `<button style="background:${c}" data-v="${c}" aria-label="${c}" aria-pressed="${P.look[k] === c}"></button>`).join('')}</div>`;
        const swt = (k, arr) => `<div class="sw t" data-k="${k}">${arr.map(c => `<button data-v="${c[0]}" aria-pressed="${P.look[k] === c[0]}">${c[1]}</button>`).join('')}</div>`;
        host.innerHTML = `<div class="ob"><div class="obp"><div class="tiny">入城登记 · ${QS.length + 1} / ${QS.length + 1}</div><h2>画一个你自己</h2>
          <div class="avs" style="margin-top:12px"><canvas id="avc" width="400" height="480"></canvas><div>
          <div class="lab">肤色</div>${swc('skin', L.skin)}<div class="lab">发型</div>${swt('hairStyle', L.hairStyle)}<div class="lab">发色</div>${swc('hair', L.hair)}
          <div class="lab">帽子</div>${swt('hat', L.hat)}<div class="lab">外套</div>${swc('coat', L.coat)}<div class="lab">围巾</div>${swc('scarf', L.scarf)}
          <button class="btn sm" id="rnd">随机一下</button></div></div>
          <div class="row" style="justify-content:space-between;margin-top:16px"><button class="btn" id="obb">上一步</button><button class="btn pri" id="obn">看看我的路线</button></div></div></div>`;
        const cv = $('#avc'), g = cv.getContext('2d');
        let t0 = 0;
        const paint = () => { g.clearRect(0, 0, 400, 480); const sk = g.createLinearGradient(0, 0, 0, 330); sk.addColorStop(0, '#B9DFE3'); sk.addColorStop(1, '#F6EEE3'); g.fillStyle = sk; g.fillRect(0, 0, 400, 480); g.fillStyle = '#E9BF92'; g.fillRect(0, 330, 400, 150); g.fillStyle = '#CF7F6B'; g.beginPath(); g.moveTo(250, 330); g.lineTo(272, 268); g.lineTo(330, 262); g.lineTo(352, 330); g.closePath(); g.fill(); g.strokeStyle = '#2B2235'; g.lineWidth = 2; g.stroke(); g.fillStyle = 'rgba(94,79,150,.26)'; g.beginPath(); g.ellipse(236, 446, 70, 12, 0, 0, 7); g.fill(); Q.drawKid(g, 200, 446, 5.6, P.look, 0, 1); };
        paint();
        $$('.sw', host).forEach(w => $$('button', w).forEach(b => b.onclick = () => { P.look[w.dataset.k] = b.dataset.v; $$('button', w).forEach(x => x.setAttribute('aria-pressed', x === b)); paint(); }));
        $('#rnd').onclick = () => { const pick = a => a[Math.floor(Math.random() * a.length)]; P.look = { skin: pick(L.skin), hair: pick(L.hair), hairStyle: pick(L.hairStyle)[0], hat: pick(L.hat)[0], coat: pick(L.coat), scarf: pick(L.scarf) }; step(); };
        $('#obb').onclick = () => { i--; step(); };
        $('#obn').onclick = () => { i++; step(); };
      } else {
        S.profile = P;
        const r = Q.route();
        const lvTxt = { zero: '从零开始', some: '有一点基础', trade: '交易过', pro: '专业背景' }[P.level];
        host.innerHTML = `<div class="ob"><div class="obp"><div class="tiny">你的入城卡</div><h2>${esc(P.name)}，这是为你排的路线</h2>
          <p class="muted" style="margin:6px 0 12px">${lvTxt} · 关注 ${({ A: 'A 股', US: '美股和港股', both: 'A 股与海外' })[P.market]} · ${({ '10m': '每天 10 分钟', '2h': '每周 1–2 小时', '5h': '每周 3 小时以上' })[P.time]}。讲解深浅会按你的水平调整，之后随时能在小屋里改。</p>
          <ol style="padding-left:22px;margin:0">${r.map(k => `<li style="margin:6px 0"><b>${Q.ST[k].name}</b> · ${esc(Q.ST[k].why)}</li>`).join('')}</ol>
          <p class="note" style="margin-top:14px">钱路城只教方法、讲道理，不推荐任何具体股票或基金，也不替你做买卖决定。今天的资讯和行情是 2026 年 12 月 2 日的真实数据。</p>
          <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn pri" id="go">进城</button></div></div></div>`;
        $('#go').onclick = () => { S.stage = 'city'; Q.log('start', `${P.name} 入城，水平：${lvTxt}，目标：${P.goals.map(x => QS[2].opts.find(o => o[0] === x)[1]).join('；')}`); Q.save(); host.innerHTML = ''; Q.enterCity(); };
      }
    };
    step();
  };

  /* ---------- guide card ---------- */
  Q.guide = (text, acts) => {
    const gd = $('#guide'); if (!gd || S.stage !== 'city') return;
    gd.hidden = false; $('#side').hidden = false;
    const nx = Q.next();
    const st = Q.ST[nx];
    const n = Q.D.news;
    const dflt = !Object.keys(S.visited).length
      ? `${esc(S.profile.name)}，欢迎来到钱路城。先去<b>${st.name}</b>：${esc(st.why)}`
      : nx === 'news' && n ? `今天的大事：${esc(n.headline)}。去<b>晨报社</b>看看它们怎么连在一起。`
        : `下一站：<b>${st.name}</b>。${esc(st.why)}`;
    $('#gtext').innerHTML = text || dflt;
    const A = acts || [['带我去' + st.name, () => Q.walkTo(nx)], ['问铜板', () => Q.openRoom('chat')]];
    $('#gacts').innerHTML = A.map((a, i) => `<button class="btn sm ${i ? '' : 'pri'}" data-i="${i}">${esc(a[0])}</button>`).join('');
    $$('#gacts button').forEach(b => b.onclick = A[b.dataset.i][1]);
  };
})();
