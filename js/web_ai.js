/* 盘感公开版的 AI 接线（GitHub Pages 上没有 claude.ai 运行环境）。
   优先级：用户自己填的 AI 接口（只存在本机浏览器）> 发布者的 AI 中转（按邀请码限额）> 离线讲解。
   window.claude.use('sample') 返回一个按此顺序分派的函数，应用其余代码不用改。 */
(function () {
  if (window.claude) return;
  const C = window.PANGAN_WEB || {};
  const BYO_KEY = 'pangan-byo-ai';
  const SYSTEM = '你在「盘感」里工作：一个投资判断训练平台，用户是准备投研、VC/PE、券商研究所求职的学生。硬规则：不推荐任何具体股票、基金或理财产品，不给买卖点、目标价和仓位；不编造行情或新闻原因，不知道就直说；只做判断训练和教育。按用户消息里给出的格式作答。';
  const byo = () => { try { const o = JSON.parse(localStorage.getItem(BYO_KEY) || 'null'); return o && o.key && o.url && o.model ? o : null; } catch (e) { return null; } };
  const fail = (code, msg) => { const x = new Error(msg); x.code = code; return x; };

  const callByo = async (b, prompt, o) => {
    let r, j;
    try {
      if (b.kind === 'anthropic') {
        r = await fetch(b.url.replace(/\/$/, '') + '/v1/messages', { method: 'POST', signal: o.signal, headers: { 'content-type': 'application/json', 'x-api-key': b.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
          body: JSON.stringify({ model: b.model, max_tokens: 2000, system: SYSTEM, messages: [{ role: 'user', content: prompt }] }) });
      } else {
        r = await fetch(b.url.replace(/\/$/, '') + '/chat/completions', { method: 'POST', signal: o.signal, headers: { 'content-type': 'application/json', 'authorization': 'Bearer ' + b.key },
          body: JSON.stringify({ model: b.model, max_tokens: 2000, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: prompt }] }) });
      }
    } catch (e) { throw fail('offline', '连不上你填的 AI 接口（可能是地址不对，或该服务商不允许网页直接调用）'); }
    j = await r.json().catch(() => ({}));
    if (!r.ok) throw fail('upstream', '你的 AI 接口报错 ' + r.status + (j.error && j.error.message ? '：' + String(j.error.message).slice(0, 80) : ''));
    const text = b.kind === 'anthropic' ? (j.content || []).filter(x => x.type === 'text').map(x => x.text).join('') : (((j.choices || [])[0] || {}).message || {}).content || '';
    return text;
  };
  const callProxy = async (prompt, o) => {
    const code = (window.PG && PG.P && PG.P.invite) || '';
    let r;
    try { r = await fetch(C.aiUrl.replace(/\/$/, '') + '/v1/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code, prompt }), signal: o.signal }); }
    catch (e) { throw fail('offline', 'AI 连不上'); }
    const j = await r.json().catch(() => ({}));
    if (!r.ok) {
      const x = fail(j.code || 'upstream', j.message || ('HTTP ' + r.status));
      if (j.reset_at) x.message += '，' + new Date(j.reset_at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' }) + ' 后恢复（也可以在问铜板里接入你自己的 AI）';
      throw x;
    }
    return j.text || '';
  };
  const ask = async (prompt, o = {}) => {
    const b = byo();
    let text;
    if (b) text = await callByo(b, String(prompt), o);
    else if (C.aiUrl) text = await callProxy(String(prompt), o);
    else throw fail('offline', '没有可用的 AI');
    if (o.onText) { try { o.onText({ text }); } catch (e) { } }
    return { text };
  };
  ask.json = async (p, o) => {
    const t = (await ask(p, o)).text.replace(/^```(?:json)?/i, '').replace(/```$/, '');
    const i = t.indexOf('{'), k = t.lastIndexOf('}');
    return JSON.parse(t.slice(i, k + 1));
  };
  window.claude = { use: async name => name === 'sample' ? ask : null };

  /* ---------- 隐藏入口：问铜板底部的小齿轮 → 接入自己的 AI ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const PRESET = {
    openai: { url: 'https://api.deepseek.com', model: 'deepseek-chat', hint: 'OpenAI 兼容格式：DeepSeek、Kimi、通义、智谱、硅基流动、OpenRouter 等大多支持。地址填到 /v1 或服务商文档给的 base_url 为止。' },
    anthropic: { url: 'https://api.anthropic.com', model: 'claude-opus-5-5', hint: 'Anthropic 官方接口（Claude）。' }
  };
  const panel = host => {
    const cur = byo() || { kind: 'openai', url: '', model: '', key: '' };
    host.innerHTML = `<div class="card" style="margin-top:8px"><h3 style="margin:0 0 6px">接入你自己的 AI</h3>
      <p class="tiny muted" style="margin:0 0 8px">填写后，铜板对话和 AI 复盘都走你自己的接口。Key 只保存在这台设备的浏览器里，直接发给你填的服务商，不经过盘感的服务器。</p>
      <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:6px"><label class="tiny"><input type="radio" name="bk" value="openai" ${cur.kind !== 'anthropic' ? 'checked' : ''}> OpenAI 兼容</label><label class="tiny"><input type="radio" name="bk" value="anthropic" ${cur.kind === 'anthropic' ? 'checked' : ''}> Anthropic</label></div>
      <p class="tiny muted" id="bh" style="margin:0 0 6px"></p>
      <input id="bu" type="text" placeholder="接口地址" value="${esc(cur.url)}" style="width:100%;margin-bottom:6px" autocomplete="off">
      <input id="bm" type="text" placeholder="模型名" value="${esc(cur.model)}" style="width:100%;margin-bottom:6px" autocomplete="off">
      <input id="bkey" type="password" placeholder="API Key" value="${esc(cur.key)}" style="width:100%;margin-bottom:8px" autocomplete="off">
      <div class="row" style="gap:6px"><button class="btn pri sm" id="bs" type="button">保存并测试</button><button class="btn sm" id="bc" type="button">清除</button></div>
      <p class="tiny" id="bmsg" style="margin:6px 0 0"></p></div>`;
    const q = s => host.querySelector(s);
    const kind = () => host.querySelector('input[name=bk]:checked').value;
    const hint = () => { const p = PRESET[kind()]; q('#bh').textContent = p.hint; q('#bu').placeholder = '接口地址，例如 ' + p.url; q('#bm').placeholder = '模型名，例如 ' + p.model; };
    host.querySelectorAll('input[name=bk]').forEach(r => r.onchange = hint); hint();
    q('#bs').onclick = async () => {
      const b = { kind: kind(), url: q('#bu').value.trim() || PRESET[kind()].url, model: q('#bm').value.trim() || PRESET[kind()].model, key: q('#bkey').value.trim() };
      if (!b.key) { q('#bmsg').textContent = '请填写 API Key。'; return; }
      q('#bmsg').textContent = '测试中…';
      try { const t = await callByo(b, '请只回复“连接成功”四个字。', {}); localStorage.setItem(BYO_KEY, JSON.stringify(b)); q('#bmsg').textContent = '已保存，测试回复：' + String(t).slice(0, 40); }
      catch (e) { q('#bmsg').textContent = '没保存：' + e.message; }
    };
    q('#bc').onclick = () => { localStorage.removeItem(BYO_KEY); q('#bkey').value = ''; q('#bmsg').textContent = '已清除，恢复默认 AI。'; };
  };
  const hook = () => {
    const room = window.Q && Q.ROOMS && Q.ROOMS.chat; if (!room || !room.tabs || !room.tabs[0]) return setTimeout(hook, 300);
    const t = room.tabs[0], orig = t.render;
    t.render = function (el) {
      orig.apply(this, arguments);
      const disc = el.querySelector('.disc'); if (!disc) return;
      const g = document.createElement('a'); g.href = '#'; g.textContent = ' ⚙'; g.title = '接入自己的 AI'; g.style.cssText = 'opacity:.35;text-decoration:none;color:inherit';
      const box = document.createElement('div');
      g.onclick = e => { e.preventDefault(); if (box.innerHTML) box.innerHTML = ''; else panel(box); };
      disc.appendChild(g); disc.after(box);
    };
  };
  hook();
})();
