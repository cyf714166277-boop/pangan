/* 盘感 · world (three.js): eight landmarks round the oasis, the traveller, camera, travel and transitions.
   Same public API as the canvas world (Q.SITES, Q.walkTo, Q.enterCity, Q.backToCity, Q.iris, Q.drawIcon, Q.cityKick);
   when WebGL or three.js is missing, world.js runs instead. */
(function () {
  if (!window.G3 || !G3.ok) return;
  Q.W3 = true;
  const R = Q.R, { $, esc } = Q, POS = G3W.POS;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cv = document.getElementById('town');
  let stage;
  try { stage = new G3.Stage(cv); } catch (e) { Q.W3 = false; console.warn('G3 stage failed', e); return; }
  Q.G3stage = stage;
  const toward = ([x, z], d) => { const L = Math.hypot(x, z) || 1; return [x - x / L * d, z - z / L * d]; };
  const S0 = (k, p, top, r, name, place) => ({ x: p[0], z: p[1], door: toward(p, r + 8), top, r, name, place });
  const SITES = {
    news: S0('news', POS.news, 63, 16, '晨报社', '今日一题 · 历史题库'),
    home: S0('home', POS.home, 14, 14, '我的小屋', '能力画像 · 校准仪'),
    exchange: S0('exchange', POS.exch, 24, 22, '交易所', '盲测训练'),
    academy: S0('academy', POS.acad, 78, 12, '书院', '按错因补课'),
    tide: S0('tide', POS.tide, 42, 10, '观潮塔', '进阶支线 · 行情曲线'),
    clock: S0('clock', POS.clock, 54, 9, '宏观钟楼', '进阶支线 · 宏观'),
    quant: S0('quant', POS.quant, 30, 20, '量化工坊', '进阶支线 · 量化'),
    vc: S0('vc', POS.vc, 28, 14, '创投街', '进阶支线 · 一级市场')
  };
  Q.SITES = SITES;

  /* ---------- time of day follows the New York market clock ---------- */
  let todKey = null, todForce = null, actor = null;
  const nyNow = () => { try { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(new Date()); const g = k => (p.find(x => x.type === k) || {}).value; return { h: +g('hour') % 24, m: +g('minute'), wd: g('weekday') }; } catch (e) { return { h: 12, m: 0, wd: 'Mon' }; } };
  const phase = () => {
    const { h, m, wd } = nyNow(), t = h + m / 60, wk = !['Sat', 'Sun'].includes(wd);
    const k = t >= 9.5 && t < 16 ? 'noon' : t >= 4 && t < 9.5 ? 'dawn' : t >= 16 && t < 19.5 ? 'dusk' : 'night';
    const st = !wk ? '周末休市' : t >= 9.5 && t < 16 ? '美股开盘中' : t >= 4 && t < 9.5 ? '盘前' : t >= 16 && t < 20 ? '盘后' : '休市';
    return { k, label: `纽约 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${st}` };
  };
  const TODS = ['dawn', 'noon', 'dusk', 'night'], TOD_NAME = { dawn: '清晨', noon: '正午', dusk: '黄昏', night: '夜晚' };
  function applyTod() {
    const ph = phase(), k = todForce || ph.k; if (k === todKey) return;
    todKey = k; stage.set(G3.world(k), [140, 520, 560]);
    if (actor) stage.dyn.remove(actor);
    const sc = new G3K.Scene(3); sc.figure(0, 0, 0, { cloak: 'w', scarf: 'a' }); actor = stage.actor(sc, k);
    const tc = $('#tod'); if (tc) tc.textContent = todForce ? `${TOD_NAME[k]}（预览）` : ph.label;
  }

  /* ---------- camera ---------- */
  const asp = () => innerWidth / Math.max(innerHeight, 1);
  const HOME_D = G3.camFrom([250, 80, 150], [-20, 8, -20], 42), HOME_M = G3.camFrom([170, 95, 230], [-20, 22, -60], 62);
  const home = () => Object.assign({}, asp() < 1 ? HOME_M : HOME_D);
  let cam = home(), tween = null, follow = false, hover = null;
  const fogFor = c => { const n = Math.max(170, c.dist * .8), f = Math.max(680, c.dist * 2.4); return [n, f, f * 1.08]; };
  const tweenTo = (to, ms = 900, done) => { const from = Object.assign({}, cam); tween = { from, to: Object.assign({}, cam, to), t0: performance.now(), ms: reduce ? 1 : ms, done }; kick(); };
  const clampCam = () => { cam.tx = Math.max(-260, Math.min(260, cam.tx)); cam.tz = Math.max(-260, Math.min(260, cam.tz)); cam.dist = Math.max(18, Math.min(520, cam.dist)); cam.pitch = Math.max(.04, Math.min(1.25, cam.pitch)); };

  /* ---------- the traveller ---------- */
  const me = { x: SITES.news.door[0] + 4, z: SITES.news.door[1] + 6, path: [], frame: 0, heading: 0, walking: false, onArrive: null, at: 'news' };

  /* ---------- draw ---------- */
  let dirty = true, raf = 0, W = 0, H = 0;
  function resize() { W = innerWidth; H = innerHeight; stage.size(W, H); dirty = true; kick(); }
  function draw() {
    applyTod();
    const f = fogFor(cam); stage.U.fogN.value = f[0]; stage.U.fogF.value = f[1]; stage.U.lineOnly.value = f[2];
    if (actor) { actor.position.set(me.x, 0, me.z); actor.rotation.y = -me.heading; actor.children[0].position.y = me.walking ? Math.abs(Math.sin(me.frame * 1.6)) * .12 : 0; }
    stage.setCam(cam); stage.render(); placeLabels();
  }
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(t) {
    raf = 0; let moving = false;
    if (tween) { const u = Math.min(1, (t - tween.t0) / tween.ms), e = R.ease(u); cam = R.lerpCam(tween.from, tween.to, e); moving = true; if (u >= 1) { const d = tween.done; tween = null; d && d(); } }
    if (me.walking) { stepWalk(); moving = true; }
    if (follow && !tween) { cam.tx += (me.x - cam.tx) * .12; cam.tz += (me.z - cam.tz) * .12; }
    if ((moving || dirty) && cityOn()) { draw(); dirty = false; }
    if (moving) raf = requestAnimationFrame(loop);
  }
  const cityOn = () => Q.S.stage === 'city' && !document.querySelector('#roomHost .room.iroom') && document.visibilityState === 'visible';
  document.addEventListener('visibilitychange', () => { dirty = true; kick(); });

  /* ---------- labels ---------- */
  const lab = document.createElement('div'); lab.id = 'labels'; document.body.appendChild(lab);
  lab.innerHTML = Object.entries(SITES).map(([id, s]) => `<button class="lbl" data-id="${id}"><b>${esc(s.name)}</b><small>${esc(s.place)}</small></button>`).join('');
  lab.querySelectorAll('.lbl').forEach(b => { b.onclick = e => { e.stopPropagation(); Q.walkTo(b.dataset.id); }; b.onmouseenter = () => { hover = b.dataset.id; b.classList.add('hl'); }; b.onmouseleave = () => { hover = null; b.classList.remove('hl'); }; });
  function placeLabels() {
    lab.hidden = Q.S.stage !== 'city';
    lab.querySelectorAll('.lbl').forEach(b => {
      const s = SITES[b.dataset.id], p = stage.proj([s.x, s.top + 6, s.z]);
      const vis = p && p[0] > -40 && p[0] < W + 40 && p[1] > 40 && p[1] < H - 20;
      b.style.visibility = vis ? 'visible' : 'hidden';
      if (vis) { b.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; b.classList.toggle('far', p[2] > 380); }
    });
  }

  /* ---------- travel: round the oasis ring, then out along the path ---------- */
  const RING = 36;
  function plan(id) {
    const s = SITES[id], out = [];
    const a0 = Math.atan2(me.z, me.x), a1 = Math.atan2(s.door[1], s.door[0]);
    const near = Math.hypot(me.x - s.door[0], me.z - s.door[1]) < 40;
    if (!near) {
      out.push([Math.cos(a0) * RING, Math.sin(a0) * RING]);
      let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
      const n = Math.ceil(Math.abs(da) / .35); for (let i = 1; i <= n; i++) { const a = a0 + da * i / n; out.push([Math.cos(a) * RING, Math.sin(a) * RING]); }
    }
    out.push(s.door); return out;
  }
  function stepWalk() {
    const tgt = me.path[0]; if (!tgt) { me.walking = false; return; }
    const dx = tgt[0] - me.x, dz = tgt[1] - me.z, L = Math.hypot(dx, dz), v = me.speed;
    me.heading = Math.atan2(dz, dx);
    if (L <= v) { me.x = tgt[0]; me.z = tgt[1]; me.path.shift(); if (!me.path.length) { me.walking = false; me.frame = 0; const f = me.onArrive; me.onArrive = null; f && f(); } }
    else { me.x += dx / L * v; me.z += dz / L * v; me.frame += .18; }
  }
  const focusCam = id => { const s = SITES[id], tall = s.top > 50; return { tx: s.x, tz: s.z, ty: tall ? s.top * .42 : s.top * .45, yaw: Math.atan2(s.door[0] - s.x, s.door[1] - s.z) + .35, pitch: tall ? .16 : .24, dist: tall ? s.top * 1.7 : Math.max(48, s.r * 3.4), fov: asp() < 1 ? 58 : 44 }; };
  Q.walkTo = id => {
    if (id === 'chat') { Q.openRoom('chat'); return; }
    const s = SITES[id]; if (!s) { Q.openRoom(id); return; }
    const target = id === 'clock' ? 'news' : id, arg = id === 'clock' ? 'rates' : undefined;
    const enter = () => transition(s, () => Q.openRoom(target, arg));
    if (reduce) { me.x = s.door[0]; me.z = s.door[1]; enter(); return; }
    me.path = plan(id);
    const total = me.path.reduce((a, p, i) => a + Math.hypot(p[0] - (i ? me.path[i - 1][0] : me.x), p[1] - (i ? me.path[i - 1][1] : me.z)), 0);
    me.speed = Math.max(.5, total / 140); me.walking = true;
    me.onArrive = () => { follow = false; tweenTo(focusCam(id), 800, enter); };
    Q.closeRoom && document.querySelector('#roomHost .room') && Q.closeRoom(true);
    follow = false;
    tweenTo({ tx: me.x, tz: me.z, ty: 2, pitch: .5, dist: Math.min(Math.max(cam.dist, 90), total > 120 ? 170 : 110), fov: asp() < 1 ? 56 : 42 }, 650, () => { follow = true; });
    kick();
  };
  function transition(s, cb) { const p = stage.proj([s.door[0], 3, s.door[1]]); Q.iris(p ? p[0] : W / 2, p ? p[1] : H / 2, cb); }
  Q.iris = (x, y, mid, out) => {
    let el = $('#iris'); if (!el) { el = document.createElement('div'); el.id = 'iris'; document.body.appendChild(el); }
    if (reduce) { mid && mid(); return; }
    el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px'); el.className = 'close';
    setTimeout(() => { mid && mid(); requestAnimationFrame(() => { el.style.setProperty('--x', (out ? out[0] : innerWidth / 2) + 'px'); el.style.setProperty('--y', (out ? out[1] : innerHeight / 2) + 'px'); el.className = 'open'; }); setTimeout(() => { el.className = ''; }, 700); }, 520);
  };
  Q.backToCity = () => { dirty = true; tweenTo({ dist: Math.min(320, cam.dist * 1.7), pitch: Math.max(cam.pitch, .38) }, 900); kick(); };

  /* ---------- input ---------- */
  const pts = new Map(); let drag = null;
  const dist2 = () => { const v = [...pts.values()]; return Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); };
  cv.addEventListener('pointerdown', e => { if (Q.S.stage !== 'city') return; try { cv.setPointerCapture(e.pointerId); } catch (x) { } pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, moved: false, pinch: pts.size === 2 ? dist2() : 0, d0: cam.dist }; follow = false; tween = null; });
  cv.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (drag && pts.size === 2 && drag.pinch) { cam.dist = drag.d0 * drag.pinch / Math.max(20, dist2()); drag.moved = true; clampCam(); dirty = true; kick(); return; }
    if (drag && pts.size === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { const k = cam.dist * Math.tan(cam.fov * Math.PI / 360) * 2 / H, c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), sp = Math.max(.35, Math.sin(cam.pitch + .3)); cam.tx -= dx * k * c + dy * k * s / sp; cam.tz -= -dx * k * s + dy * k * c / sp; drag.x = e.clientX; drag.y = e.clientY; clampCam(); dirty = true; kick(); }
      return;
    }
    const h = hitAt(e.clientX, e.clientY); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; lab.querySelectorAll('.lbl').forEach(b => b.classList.toggle('hl', b.dataset.id === h)); }
  });
  const end = e => { pts.delete(e.pointerId); const d = drag; if (pts.size === 0) drag = null; if (!d || d.moved || Q.S.stage !== 'city') return; const h = hitAt(e.clientX, e.clientY); if (h) Q.walkTo(h); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; });
  cv.addEventListener('wheel', e => { if (Q.S.stage !== 'city') return; e.preventDefault(); follow = false; tween = null; cam.dist *= Math.exp(e.deltaY * .0012); clampCam(); dirty = true; kick(); }, { passive: false });
  function hitAt(x, y) {
    let best = null, bd = 1e9;
    Object.entries(SITES).forEach(([id, s]) => { const b = stage.proj([s.x, 0, s.z]), t = stage.proj([s.x, s.top, s.z]); if (!b || !t) return; const rp = Math.max(18, s.r / b[2] * (H / 2) / Math.tan(cam.fov * Math.PI / 360)); if (x < b[0] - rp || x > b[0] + rp || y > b[1] + 12 || y < t[1] - 12) return; if (b[2] < bd) { bd = b[2]; best = id; } });
    return best;
  }

  /* ---------- bar: overview, time of day, rotate ---------- */
  const bar = document.createElement('div'); bar.className = 'dist'; bar.id = 'dist'; bar.hidden = true;
  bar.innerHTML = `<div class="seg" role="group" aria-label="视角"><button data-r="all" aria-pressed="true">全景</button><button data-r="me">跟随我</button></div>
    <button class="tod" id="tod" title="光线跟着纽约交易时间走；点一下预览别的时段">纽约时间</button>
    <div class="rot"><button id="rotL" aria-label="向左转">⟲</button><button id="rotR" aria-label="向右转">⟳</button></div>`;
  document.body.appendChild(bar);
  bar.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { bar.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); follow = false; if (b.dataset.r === 'all') tweenTo(home(), 1100); else tweenTo({ tx: me.x, tz: me.z, ty: 2, pitch: .32, dist: 46, fov: asp() < 1 ? 58 : 44 }, 900, () => { follow = true; }); });
  $('#tod').onclick = () => { const cur = todForce || phase().k; const nx = TODS[(TODS.indexOf(cur) + 1) % TODS.length]; todForce = nx === phase().k ? null : nx; dirty = true; kick(); };
  $('#rotL').onclick = () => { follow = false; tweenTo({ yaw: cam.yaw - .5 }, 600); };
  $('#rotR').onclick = () => { follow = false; tweenTo({ yaw: cam.yaw + .5 }, 600); };
  setInterval(() => { if (!todForce && phase().k !== todKey) { dirty = true; kick(); } }, 60000);

  /* ---------- room-header icons: the landmark icon set ---------- */
  const ICON = { news: 'lm_news', home: 'lm_home', exchange: 'lm_exch', academy: 'lm_acad', tide: 'lm_tide', clock: 'lm_clock', quant: 'lm_quant', vc: 'lm_vc' };
  Q.drawIcon = (ig, id, w, h) => {
    const svg = window.G3I && G3I.svg(ICON[id] || 'hud_paper', 96); if (!svg) { Q.drawCoin(ig, w / 2, h / 2, Math.min(w, h) * .36, 0); return; }
    const img = new Image(); img.onload = () => { const s = Math.min(w, h) * .86; ig.clearRect(0, 0, w, h); ig.drawImage(img, (w - s) / 2, (h - s) / 2, s, s); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  };

  Q.enterCity = () => {
    bar.hidden = false; Q.guide();
    const N = SITES.news, h0 = asp() < 1 ? { tx: N.x + 4, ty: 22, tz: N.z + 6, yaw: .55, pitch: .26, dist: 170, fov: 58 } : { tx: N.x + 8, ty: 20, tz: N.z + 4, yaw: .62, pitch: .22, dist: 150, fov: 42 };
    if (!reduce) { cam = Object.assign({}, home(), { dist: home().dist * 1.15 }); tweenTo(h0, 2200); } else cam = h0;
    dirty = true; kick();
  };
  Q.cityKick = () => { dirty = true; kick(); };
  Q.g3stats = () => Object.assign(stage.stats(), { tod: todKey });
  addEventListener('resize', resize); resize();
  const gc = document.getElementById('gcv'); if (gc) { const g = gc.getContext('2d'); Q.drawCoin(g, 56, 58, 40, 0); }
})();
