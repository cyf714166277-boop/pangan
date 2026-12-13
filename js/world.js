/* 钱路城 v5 · world: three US districts on one open plain, camera, avatar, travel, transitions */
(function () {
  if (Q.W3) return;
  const R = Q.R, { $, esc } = Q;
  const cv = document.getElementById('town'), ctx = cv.getContext('2d');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let W = 0, H = 0, DPR = 1;

  /* ---------- layout ---------- */
  const PL = { ca: [-215, 78], chi: [8, 66], ny: [212, 92], cen: [0, 205] };
  const PLR = { ca: 46, chi: 40, ny: 44, cen: 34 };
  const SITES = {
    academy: { x: -250, z: 6, door: [-250, 24], pl: 'ca', top: 62, name: '书院', place: '按错因补课', region: 'ca' },
    vc: { x: -142, z: 30, door: [-142, 50], pl: 'ca', top: 14, name: '创投街', place: '进阶支线 · 一级市场', region: 'ca' },
    home: { x: -300, z: 130, door: [-296, 148], pl: 'ca', top: 24, name: '我的小屋', place: '能力画像 · 校准仪', region: 'ca' },
    quant: { x: -36, z: 6, door: [-36, 28], pl: 'chi', top: 100, name: '量化工坊', place: '进阶支线 · 量化', region: 'chi' },
    tide: { x: 62, z: -32, door: [62, -12], pl: 'chi', top: 246, name: '观潮塔', place: '进阶支线 · 行情曲线', region: 'chi' },
    exchange: { x: 222, z: 0, door: [222, 30], pl: 'ny', top: 36, name: '交易所', place: '盲测训练', region: 'ny' },
    news: { x: 150, z: 118, door: [150, 150], pl: 'ny', top: 64, name: '晨报社', place: '今日一题 · 历史题库', region: 'ny' },
    clock: { x: 0, z: 168, door: [0, 182], pl: 'cen', top: 66, name: '宏观钟楼', place: '进阶支线 · 宏观', region: 'cen' }
  };
  Q.SITES = SITES;
  const LINKS = [['ca', 'cen'], ['chi', 'cen'], ['ny', 'cen'], ['ca', 'chi'], ['chi', 'ny']];
  const REGION_CAM = {
    all: null,
    ca: { tx: -215, tz: 50, ty: 0, yaw: .32, pitch: .42, dist: 270 },
    chi: { tx: 15, tz: 10, ty: 30, yaw: .05, pitch: .3, dist: 330 },
    ny: { tx: 200, tz: 55, ty: 10, yaw: -.3, pitch: .38, dist: 270 }
  };

  /* ---------- scene ---------- */
  const sc = R.scene();
  function build() {
    const r = R.rng(42);
    R.ground(sc, [[-3000, -3000], [3000, -3000], [3000, 3000], [-3000, 3000]], '#E9C9A3', { dots: 0 });
    // regional soil
    R.ground(sc, R.ring(-230, 70, 150, 14, .2, 120), '#EDC285', { dots: 3, seed: 11 });
    R.ground(sc, R.ring(10, 10, 112, 12, .1, 95), '#DDD3C8', { dots: 2, seed: 12 });
    R.ground(sc, R.ring(200, 50, 140, 12, 0, 115), '#D9CCD3', { dots: 2, seed: 13 });
    R.ground(sc, [[-600, -900], [-150, -900], [-150, -400], [-600, -400]], '#E9C9A3', { dots: 1.2, seed: 14 });
    // water: Pacific (west), Lake Michigan (north), East River (east)
    R.ground(sc, [[-3000, -3000], [-470, -3000], [-470, -120], [-500, 40], [-480, 200], [-520, 3000], [-3000, 3000]], '#79BEBB', { dots: .25, dash: true, seed: 21, line: true });
    R.ground(sc, [[-120, -3000], [190, -3000], [190, -80], [140, -64], [60, -66], [-40, -72], [-120, -90]], '#7DBEC0', { dots: .5, dash: true, seed: 22, line: true });
    R.ground(sc, [[330, -3000], [3000, -3000], [3000, 3000], [360, 3000], [350, 200], [330, 60]], '#78B6BC', { dots: .3, dash: true, seed: 23, line: true });
    // roads, then plazas over their ends
    const road = '#D9B896';
    LINKS.forEach(([a, b]) => R.road(sc, PL[a], PL[b], 9, road, { line: true, dots: 1.5 }));
    Object.values(SITES).forEach(s => { R.road(sc, PL[s.pl], s.door, 7, road, { line: true }); });
    const plc = { ca: '#F6DDB0', chi: '#ECE6DC', ny: '#EAE1E6', cen: '#F3E6D2' };
    Object.keys(PL).forEach(k => R.ground(sc, R.ring(PL[k][0], PL[k][1], PLR[k], 16, 0, PLR[k] * .78), plc[k], { y: .1, line: true, dots: 1.2, seed: 30 + k.length }));
    // forecourt inlays: a compass rose in each plaza
    Object.keys(PL).forEach(k => R.ground(sc, R.ring(PL[k][0], PL[k][1], 8, 8, Math.PI / 8, 6), '#E3B36F', { y: .15, line: true }));
    // landmarks
    Object.entries(SITES).forEach(([id, s]) => Q.BUILD[id](sc, s.x, s.z));
    // Chicago elevated train
    for (let x = -96; x <= 112; x += 16) R.box(sc, { x, z: 48, w: 1.4, d: 1.4, h: 9, col: '#6F6A80', lw: .6 });
    R.box(sc, { x: 8, z: 48, y: 9, w: 216, d: 4.4, h: 1.3, col: '#8A8499', lw: .8 });
    [[-20, '#D0D4DD'], [-8.6, '#D0D4DD'], [2.8, '#D0D4DD']].forEach(([x, c]) => R.box(sc, { x, z: 48, y: 10.3, w: 11, d: 3.4, h: 3.4, col: c, top: '#E4E7EE', bands: [[11.4, 12.9, '#4B5876'], [10.6, 11, '#D45A48']], lw: .8 }));
    // striped buttes out in the California desert
    [[-380, -250, 34, 38], [-470, -130, 26, 30], [-250, -340, 46, 48], [-560, -320, 52, 56], [-150, -420, 40, 44]].forEach(([x, z, h, rr], i) => {
      const bands = []; for (let y = 4; y < h; y += 7 + (i % 3)) bands.push([y, y + 2.2 + (i % 2), '#F2C7A6']);
      R.extrude(sc, { pts: R.ring(x, z, rr, 9, i, rr * .8), h, taper: .72, col: i % 2 ? '#D88D74' : '#CF7F6B', top: '#E7A68A', bands, lw: 1.1 });
      R.extrude(sc, { pts: R.ring(x + 3, z - 2, rr * .48, 8, i + 1, rr * .4), y: h, h: h * .4, taper: .6, col: '#DE9A80', top: '#EDB396', bands: [[h + 3, h + 5, '#F2C7A6']], lw: 1 });
    });
    // distant mountains & far skyline, washed out by haze
    for (let i = 0; i < 26; i++) {
      const a = i / 26 * Math.PI * 2 + r() * .1, x = Math.sin(a) * 1500, z = -Math.cos(a) * 1500;
      if (z < -600 && Math.abs(x) < 900) continue; // open lake horizon to the north
      const w = 260 + r() * 260;
      R.pyramid(sc, { x, z, w, d: w * .8, h: 110 + r() * 170, col: x < 0 ? '#E1A985' : '#B9A4BE', cast: false, lw: 1.3 });
    }
    // palms: palm drive to the campus, round the CA plaza
    for (let k = 0; k < 4; k++) { R.palm(sc, { x: -262, z: 32 + k * 11, h: 15 }); R.palm(sc, { x: -238, z: 32 + k * 11, h: 15 }); }
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; R.palm(sc, { x: PL.ca[0] + Math.cos(a) * (PLR.ca + 6), z: PL.ca[1] + Math.sin(a) * (PLR.ca * .78 + 6), h: 13 + (i % 3) * 2 }); }
    [[-100, 150], [-70, 220], [-380, 40], [-350, 200], [-180, 170]].forEach(([x, z]) => R.palm(sc, { x, z, h: 16 }));
    // Chicago & NY street trees
    [[-60, 60], [70, 70], [40, 100], [-30, 100]].forEach(([x, z]) => R.oak(sc, { x, z, s: .8, col: '#8AAE75' }));
    [[175, 70], [250, 70], [250, 112], [180, 125]].forEach(([x, z]) => R.oak(sc, { x, z, s: .75, col: '#93B27E' }));
    // central plaza: fountain + benches
    R.cyl(sc, { x: PL.cen[0], z: PL.cen[1], r: 7, h: 1.4, n: 12, col: '#E8DAC6', top: '#86C3C2' });
    R.cyl(sc, { x: PL.cen[0], z: PL.cen[1], r: 1.2, h: 4.2, n: 6, col: '#E8DAC6' });
    // desert scrub in the empty land
    let placed = 0;
    for (let t = 0; t < 900 && placed < 90; t++) {
      const x = -460 + r() * 800, z = -260 + r() * 520;
      if (Object.values(SITES).some(s => Math.hypot(x - s.x, z - s.z) < 52)) continue;
      if (Object.keys(PL).some(k => Math.hypot(x - PL[k][0], z - PL[k][1]) < PLR[k] + 14)) continue;
      if (z < -70 && x > -125 && x < 195) continue;
      if (x > 325) continue;
      placed++;
      if (r() < .78) R.shrub(sc, { x, z, r: 1.2 + r() * 1.6, col: r() < .5 ? '#9FB083' : '#C3B27A' });
      else R.extrude(sc, { pts: R.ring(x, z, 2 + r() * 3, 5, r() * 3, 1.6 + r() * 2), h: 1.5 + r() * 2.5, col: '#D49C83', top: '#E3B39A', lw: .8 });
    }
  }

  /* ---------- people ---------- */
  const me = { x: PL.cen[0] + 6, z: PL.cen[1] + 12, path: [], node: 'cen', frame: 0, face: 1, onArrive: null, walking: false };
  const NPC = [
    { x: -205, z: 90, look: { skin: '#E2B48C', hair: '#2B2420', hairStyle: 'bob', hat: 'none', coat: '#3D7F7B', scarf: '#F2B544' }, role: '研究生' },
    { x: -150, z: 64, look: { skin: '#F3D2B3', hair: '#D9B06A', hairStyle: 'short', hat: 'cap', coat: '#E9A07F', scarf: '#F1E4C6' }, role: '创业者' },
    { x: 14, z: 80, look: { skin: '#C98E62', hair: '#2B2420', hairStyle: 'curly', hat: 'none', coat: '#4C5C8F', scarf: '#E0654A' }, role: '期货交易员' },
    { x: -2, z: 54, look: { skin: '#F3D2B3', hair: '#6B3E26', hairStyle: 'bun', hat: 'none', coat: '#7FA37A', scarf: '#F2B544' }, role: '量化研究员' },
    { x: 205, z: 100, look: { skin: '#8E5B3A', hair: '#2B2420', hairStyle: 'short', hat: 'beret', coat: '#2F3450', scarf: '#C6B0E0' }, role: '分析师' },
    { x: 165, z: 158, look: { skin: '#E2B48C', hair: '#B9472F', hairStyle: 'short', hat: 'cap', coat: '#C97B63', scarf: '#F1E4C6' }, role: '报童' },
    { x: -8, z: 214, look: { skin: '#F3D2B3', hair: '#9A9A9A', hairStyle: 'bob', hat: 'straw', coat: '#B98FB6', scarf: '#F2DE97' }, role: '退休老人' }
  ];
  const H_PERSON = 3.6;
  const sprite = (p, isMe) => ({
    get x() { return p.x; }, get z() { return p.z; }, y: 0,
    draw(g, sx, sy, k, env) {
      const px = H_PERSON * k, s = px / 60;
      g.save(); g.globalAlpha = .26; g.fillStyle = env.pal.shadow; g.beginPath(); g.ellipse(sx + px * .35, sy, px * .42, px * .09, 0, 0, 7); g.fill(); g.restore();
      if (px >= 3) Q.drawKid(g, sx, sy, s, isMe ? ((Q.S.profile && Q.S.profile.look) || NPC[0].look) : p.look, isMe ? me.frame : 0, isMe ? me.face : (p.face || 1), env.pal.night);
      if (isMe) { const y = sy - Math.max(px, 6) - 10 - Math.sin((env.t || 0) / 260) * 2; g.save(); g.fillStyle = '#E0654A'; g.strokeStyle = env.pal.ink; g.lineWidth = 1.6; g.beginPath(); g.moveTo(sx, y + 8); g.lineTo(sx - 6, y - 2); g.lineTo(sx + 6, y - 2); g.closePath(); g.fill(); g.stroke(); g.restore(); }
    }
  });
  sc.sprites.push(sprite(me, true));
  NPC.forEach(n => sc.sprites.push(sprite(n, false)));

  /* ---------- camera ---------- */
  const asp = () => W / Math.max(H, 1);
  const fit = () => { const a = asp(); return a < 1 ? 560 / Math.pow(a, .85) : Math.max(600, 700 / Math.min(a, 1.7) * 1.05); };
  const home = () => asp() < 1 ? { tx: -10, ty: 0, tz: 45, yaw: 0, pitch: .8, dist: fit(), fov: 40 } : { tx: -25, ty: 0, tz: 40, yaw: 0, pitch: .52, dist: fit(), fov: 40 };
  let cam = R.cam(home()), tween = null, follow = false, hover = null, env = { cx: .5, cy: .5 };
  const tweenTo = (to, ms = 900, done) => { const from = Object.assign({}, cam); const t0 = performance.now(); tween = { from, to: Object.assign({}, cam, to), t0, ms: reduce ? 1 : ms, done }; kick(); };
  const clampCam = () => { cam.tx = Math.max(-420, Math.min(330, cam.tx)); cam.tz = Math.max(-260, Math.min(280, cam.tz)); cam.dist = Math.max(55, Math.min(fit() * 1.25, cam.dist)); cam.pitch = Math.max(.12, Math.min(1.2, cam.pitch)); };

  /* ---------- time of day = New York market clock ---------- */
  let palKey = null, palForce = null;
  const nyNow = () => { try { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' }).formatToParts(new Date()); const g = k => (p.find(x => x.type === k) || {}).value; return { h: +g('hour') % 24, m: +g('minute'), wd: g('weekday') }; } catch (e) { return { h: 12, m: 0, wd: 'Mon' }; } };
  const phase = () => {
    const { h, m, wd } = nyNow(), t = h + m / 60, wk = !['Sat', 'Sun'].includes(wd);
    const k = t >= 9.5 && t < 16 ? 'day' : (t >= 16 && t < 19.5) || (t >= 6 && t < 9.5) ? 'dusk' : 'night';
    const st = !wk ? '周末休市' : t >= 9.5 && t < 16 ? '美股开盘中' : t >= 4 && t < 9.5 ? '盘前' : t >= 16 && t < 20 ? '盘后' : '休市';
    return { k, label: `纽约 ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} · ${st}` };
  };
  const PHASES = ['day', 'dusk', 'night'], PH_NAME = { day: '白天', dusk: '黄昏', night: '夜晚' };
  const clouds = [{ a: -.5, e: .16, s: 180, n: 6, seed: 3 }, { a: .35, e: .22, s: 140, n: 5, seed: 8 }, { a: 1.2, e: .12, s: 200, n: 7, seed: 5 }, { a: -1.4, e: .2, s: 160, n: 5, seed: 9 }, { a: .9, e: .3, s: 110, n: 4, seed: 13 }, { a: 2.6, e: .18, s: 170, n: 6, seed: 2 }];

  /* ---------- draw ---------- */
  let dirty = true, lastHits = [], lastProj = null, costMs = 0;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1); W = innerWidth; H = innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
    if (!follow && !tween) { const d = fit(); if (cam.dist > d * 1.25) cam.dist = d; }
    dirty = true; kick();
  }
  function draw(t, quality) {
    const ph = phase(); const k = palForce || ph.k;
    if (k !== palKey) { palKey = k; const tc = $('#tod'); if (tc) tc.textContent = palForce ? `${PH_NAME[k]}（预览）` : ph.label; }
    const t0 = performance.now();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    const out = R.render(ctx, W, H, sc, cam, { pal: R.PAL[k], clouds, hover, quality, t, fogNear: 180, fogFar: 1700, cx: env.cx, cy: env.cy });
    costMs = costMs * .8 + (performance.now() - t0) * .2; Q._cost = costMs;
    lastHits = out.hits; lastProj = out.proj;
    placeLabels();
  }
  let raf = 0, lastIdle = 0;
  function kick() { if (!raf) raf = requestAnimationFrame(loop); }
  function loop(t) {
    raf = 0; let moving = false;
    if (tween) {
      const u = Math.min(1, (t - tween.t0) / tween.ms), e = R.ease(u);
      cam = R.lerpCam(tween.from, tween.to, e); moving = true;
      if (u >= 1) { const d = tween.done; tween = null; d && d(); }
    }
    if (me.walking) { stepWalk(); moving = true; }
    if (follow && !tween) { cam.tx += (me.x - cam.tx) * .12; cam.tz += (me.z - cam.tz) * .12; }
    const idle = !moving && !reduce && cityOn() && t - lastIdle > (costMs > 28 ? 400 : 90);
    if (moving || dirty || idle) { if (idle) lastIdle = t; draw(t, moving && costMs > 22 ? 0 : 1); dirty = false; }
    if (moving || (!reduce && cityOn())) raf = requestAnimationFrame(loop);
  }
  const cityOn = () => Q.S.stage === 'city' && !document.querySelector('#roomHost .room') && document.visibilityState === 'visible';
  document.addEventListener('visibilitychange', kick);

  /* ---------- labels ---------- */
  const lab = document.createElement('div'); lab.id = 'labels'; document.body.appendChild(lab);
  lab.innerHTML = Object.entries(SITES).map(([id, s]) => `<button class="lbl" data-id="${id}"><b>${esc(s.name)}</b><small>${esc(s.place)}</small></button>`).join('');
  lab.querySelectorAll('.lbl').forEach(b => { b.onclick = e => { e.stopPropagation(); Q.walkTo(b.dataset.id); }; b.onmouseenter = () => { hover = b.dataset.id; dirty = true; kick(); }; b.onmouseleave = () => { hover = null; dirty = true; kick(); }; });
  function placeLabels() {
    if (!lastProj) return;
    const on = Q.S.stage === 'city';
    lab.hidden = !on;
    lab.querySelectorAll('.lbl').forEach(b => {
      const s = SITES[b.dataset.id], p = lastProj([s.x, s.top + 8, s.z]);
      const vis = p && p[0] > -40 && p[0] < W + 40 && p[1] > 40 && p[1] < H - 20;
      b.style.visibility = vis ? 'visible' : 'hidden';
      if (vis) { b.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,-100%)`; b.classList.toggle('far', p[2] > 650); b.classList.toggle('hl', hover === b.dataset.id); }
    });
  }

  /* ---------- travel ---------- */
  const graph = () => { const g = {}; const link = (a, b) => { (g[a] = g[a] || []).push(b); (g[b] = g[b] || []).push(a); }; LINKS.forEach(([a, b]) => link(a, b)); Object.entries(SITES).forEach(([id, s]) => link('d:' + id, s.pl)); return g; };
  const G = graph();
  const nodeXY = n => n.startsWith('d:') ? SITES[n.slice(2)].door : PL[n];
  function route(from, to) {
    const prev = { [from]: null }, q = [from];
    while (q.length) { const n = q.shift(); if (n === to) break; (G[n] || []).forEach(m => { if (!(m in prev)) { prev[m] = n; q.push(m); } }); }
    const out = []; for (let n = to; n; n = prev[n]) out.unshift(n); return out;
  }
  function stepWalk() {
    const tgt = me.path[0]; if (!tgt) { me.walking = false; return; }
    const dx = tgt[0] - me.x, dz = tgt[1] - me.z, L = Math.hypot(dx, dz);
    const v = me.speed;
    if (L <= v) { me.x = tgt[0]; me.z = tgt[1]; me.path.shift(); if (!me.path.length) { me.walking = false; me.frame = 0; const f = me.onArrive; me.onArrive = null; f && f(); } }
    else { me.x += dx / L * v; me.z += dz / L * v; me.frame = (me.frame + .18) % 4; const sx = dx * Math.cos(cam.yaw) - dz * Math.sin(cam.yaw); if (Math.abs(sx) > .01) me.face = sx > 0 ? 1 : -1; }
  }
  const focusCam = id => { const s = SITES[id]; const tall = s.top > 90; return { tx: s.x, tz: s.z + (tall ? 10 : 18), ty: tall ? Math.min(60, s.top * .28) : Math.min(14, s.top * .3), yaw: cam.yaw * .3, pitch: tall ? .22 : .3, dist: tall ? 210 : 105 }; };
  Q.walkTo = id => {
    if (id === 'chat') { Q.openRoom('chat'); return; }
    const s = SITES[id]; if (!s) { Q.openRoom(id); return; }
    const target = id === 'clock' ? 'news' : id, arg = id === 'clock' ? 'rates' : undefined;
    const enter = () => transition(s, () => Q.openRoom(target, arg));
    if (reduce) { me.x = s.door[0]; me.z = s.door[1]; me.node = 'd:' + id; enter(); return; }
    const nodes = route(me.node, 'd:' + id);
    me.path = nodes.slice(me.node.startsWith('d:') ? 0 : 1).map(nodeXY);
    if (me.node.startsWith('d:')) me.path.unshift(nodeXY(me.node));
    const total = me.path.reduce((a, p, i) => a + Math.hypot(p[0] - (i ? me.path[i - 1][0] : me.x), p[1] - (i ? me.path[i - 1][1] : me.z)), 0);
    me.speed = Math.max(.55, total / 150); me.node = 'd:' + id; me.walking = true;
    me.onArrive = () => { follow = false; tweenTo(focusCam(id), 700, enter); };
    Q.closeRoom && document.querySelector('#roomHost .room') && Q.closeRoom(true);
    follow = false;
    tweenTo({ tx: me.x, tz: me.z, ty: 0, pitch: .46, dist: Math.min(cam.dist, total > 160 ? 300 : 190) }, 650, () => { follow = true; });
    kick();
  };
  function transition(s, cb) {
    const p = lastProj && lastProj([s.door[0], 4, s.door[1]]);
    Q.iris(p ? p[0] : W / 2, p ? p[1] : H / 2, cb);
  }
  Q.iris = (x, y, mid, out) => {
    let el = $('#iris'); if (!el) { el = document.createElement('div'); el.id = 'iris'; document.body.appendChild(el); }
    if (reduce) { mid && mid(); return; }
    el.style.setProperty('--x', x + 'px'); el.style.setProperty('--y', y + 'px');
    el.className = 'close';
    setTimeout(() => { mid && mid(); requestAnimationFrame(() => { el.style.setProperty('--x', (out ? out[0] : innerWidth / 2) + 'px'); el.style.setProperty('--y', (out ? out[1] : innerHeight / 2) + 'px'); el.className = 'open'; }); setTimeout(() => { el.className = ''; }, 700); }, 520);
  };
  Q.backToCity = () => { cam = R.cam(Object.assign({}, cam)); dirty = true; tweenTo({ dist: Math.min(fit(), cam.dist * 1.9), pitch: .44 }, 900); kick(); };

  /* ---------- input ---------- */
  const pts = new Map(); let drag = null;
  cv.addEventListener('pointerdown', e => { if (Q.S.stage !== 'city') return; cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); drag = { x: e.clientX, y: e.clientY, moved: false, pinch: pts.size === 2 ? dist2() : 0, d0: cam.dist }; follow = false; tween = null; });
  const dist2 = () => { const v = [...pts.values()]; return Math.hypot(v[0][0] - v[1][0], v[0][1] - v[1][1]); };
  cv.addEventListener('pointermove', e => {
    if (pts.has(e.pointerId)) pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (drag && pts.size === 2 && drag.pinch) { cam.dist = drag.d0 * drag.pinch / Math.max(20, dist2()); drag.moved = true; clampCam(); dirty = true; kick(); return; }
    if (drag && pts.size === 1) {
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) { const k = cam.dist / ((H / 2) / Math.tan(cam.fov * Math.PI / 360)); const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw); cam.tx -= (dx * c + dy * s / Math.sin(cam.pitch + .3)) * k; cam.tz -= (-dx * s + dy * c / Math.sin(cam.pitch + .3)) * k; drag.x = e.clientX; drag.y = e.clientY; clampCam(); dirty = true; kick(); }
      return;
    }
    const h = hitAt(e.clientX, e.clientY); if (h !== hover) { hover = h; cv.style.cursor = h ? 'pointer' : 'grab'; dirty = true; kick(); }
  });
  const end = e => { pts.delete(e.pointerId); const d = drag; if (pts.size === 0) drag = null; if (!d || d.moved || Q.S.stage !== 'city') return; const h = hitAt(e.clientX, e.clientY); if (h) Q.walkTo(h); };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; });
  cv.addEventListener('wheel', e => { if (Q.S.stage !== 'city') return; e.preventDefault(); follow = false; tween = null; cam.dist *= Math.exp(e.deltaY * .0012); clampCam(); dirty = true; kick(); }, { passive: false });
  function hitAt(x, y) { for (let i = lastHits.length - 1; i >= 0; i--) if (R.inPoly(x, y, lastHits[i].poly)) return lastHits[i].id; return null; }

  /* ---------- district bar ---------- */
  const bar = document.createElement('div'); bar.className = 'dist'; bar.id = 'dist'; bar.hidden = true;
  bar.innerHTML = `<div class="seg" role="group" aria-label="切换片区">${[['all', '全景'], ['ca', '加州'], ['chi', '芝加哥'], ['ny', '纽约']].map(([k, n]) => `<button data-r="${k}" aria-pressed="${k === 'all'}">${n}</button>`).join('')}</div>
    <button class="tod" id="tod" title="城里的光线跟着纽约交易时间走；点一下预览别的时段">纽约时间</button>
    <div class="rot"><button id="rotL" aria-label="向左转">⟲</button><button id="rotR" aria-label="向右转">⟳</button></div>`;
  document.body.appendChild(bar);
  bar.querySelectorAll('[data-r]').forEach(b => b.onclick = () => { bar.querySelectorAll('[data-r]').forEach(x => x.setAttribute('aria-pressed', x === b)); follow = false; const c = REGION_CAM[b.dataset.r]; tweenTo(c ? Object.assign({ fov: 40 }, c, { dist: c.dist * (asp() < 1 ? 1.6 : 1) }) : home(), 1100); });
  $('#tod').onclick = () => { const cur = palForce || phase().k; const nx = PHASES[(PHASES.indexOf(cur) + 1) % 3]; palForce = nx === phase().k ? null : nx; palKey = null; dirty = true; kick(); };
  $('#rotL').onclick = () => { follow = false; tweenTo({ yaw: cam.yaw - .5 }, 600); };
  $('#rotR').onclick = () => { follow = false; tweenTo({ yaw: cam.yaw + .5 }, 600); };

  /* ---------- icons for room headers ---------- */
  const iconCache = {};
  Q.drawIcon = (ig, id, w, h) => {
    const s = SITES[id]; if (!s) { Q.drawCoin(ig, w / 2, h / 2, Math.min(w, h) * .36, 0); return; }
    let isc = iconCache[id]; if (!isc) { isc = iconCache[id] = R.scene(); R.ground(isc, R.ring(s.x, s.z, 70, 10), '#EDD3B2'); Q.BUILD[id](isc, s.x, s.z); }
    const tall = s.top > 90;
    R.render(ig, w, h, isc, R.cam({ tx: s.x, tz: s.z, ty: s.top * .36, yaw: -.5, pitch: .32, dist: tall ? 420 : 150, fov: 40 }), { pal: R.PAL.day, sky: false, hits: false, lw: .55, fogNear: 2000, fogFar: 4000 });
  };

  Q.enterCity = () => {
    bar.hidden = false;
    Q.guide();
    // 盘感: the camera lands in front of 晨报社, where today's question lives
    const N = SITES.news, h0 = { tx: N.x - 10, ty: 8, tz: N.z + 10, yaw: -.3, pitch: asp() < 1 ? .55 : .42, dist: asp() < 1 ? 360 : 250, fov: 40 };
    if (!reduce) { cam = R.cam(Object.assign({}, h0, { dist: h0.dist * 1.5, pitch: .75, yaw: -.25 })); tweenTo(h0, 1800); }
    else cam = R.cam(h0);
    dirty = true; kick();
  };
  Q.cityKick = () => { dirty = true; kick(); };
  build();
  addEventListener('resize', resize); resize();
  // guide coin
  const gc = document.getElementById('gcv').getContext('2d');
  (function coin(ts) { gc.clearRect(0, 0, 112, 112); Q.drawCoin(gc, 56, 58, 40, reduce ? 0 : ts || 0); if (!reduce) requestAnimationFrame(coin); })();
})();
