/* 钱路城 v5 · interiors: every landmark has an inked, lit interior; each learning module is a station
   you walk the camera to. Overrides Q.openRoom / Q.closeRoom from core. */
(function () {
  const R = Q.R, { $, $$, esc, S } = Q;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const V = R.v;

  /* ---------- helpers ---------- */
  const W0 = 48, D0 = 34, H0 = 17, ZB = -20, ZF = 14; // room box: x ±24, z from -20 (back) to 14 (open front)
  function wall(sc, a, b, h, col, inside) {
    const f = R.face([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], h, b[1]], [a[0], h, a[1]]], col);
    if (V.dot(f.n, V.sub(inside, f.p[0])) < 0) { f.p.reverse(); f.n = V.mul(f.n, -1); }
    f.base = [a, b]; f.y0 = 0; f.y1 = h; f.noEdge = [false, false, false, false];
    return R.prim(sc, { layer: 0, cast: false, lw: 1.1 }, [f]);
  }
  function shell(sc, o) {
    const inside = [0, H0 / 2, -3];
    R.ground(sc, [[-30, ZB - 2], [30, ZB - 2], [30, ZF + 8], [-30, ZF + 8]], o.floor, { dots: 1.5, seed: 4 });
    if (o.planks) for (let x = -24; x < 24; x += o.planks) R.ground(sc, [[x, ZB], [x + o.planks * .5, ZB], [x + o.planks * .5, ZF], [x, ZF]], R.mix(R.hex(o.floor), [94, 79, 150], .07), { y: .02 });
    if (o.rug) R.ground(sc, o.rug[0], o.rug[1], { y: .04, line: true });
    const back = wall(sc, [-24, ZB], [24, ZB], H0, o.wall, inside);
    const left = wall(sc, [-24, ZF], [-24, ZB], H0, o.wall2 || o.wall, inside);
    const right = wall(sc, [24, ZB], [24, ZF], H0, o.wall2 || o.wall, inside);
    if (o.base) [back, left, right].forEach(w => R.decal(w, w.faces[0], w.faces[0].base[0], w.faces[0].base[1], 0, 1, 0, 1.6, o.base, { noLine: false }));
    return { back, left, right, bf: back.faces[0], lf: left.faces[0], rf: right.faces[0] };
  }
  // decal on a wall: u along the wall as seen from inside (0 = left end), y in world units
  const on = (w, u0, u1, y0, y1, col, x) => R.decal(w, w.faces[0], w.faces[0].base[0], w.faces[0].base[1], u0, u1, y0, y1, col, x);
  const glow = (w, u0, u1, y0, y1, col) => on(w, u0, u1, y0, y1, col, { emis: true });
  function lineOn(w, pts, col, t = .18) { // polyline [[u,y],...] drawn as thin emissive strokes on a wall
    const f = w.faces[0], [a, b] = f.base, off = V.mul(f.n, .2);
    const P = (u, y) => V.add([a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u], off);
    for (let i = 0; i < pts.length - 1; i++) { const [u1, y1] = pts[i], [u2, y2] = pts[i + 1]; w.decals.push({ p: [P(u1, y1 - t), P(u2, y2 - t), P(u2, y2 + t), P(u1, y1 + t)], n: f.n, col: R.hex(col), parent: f, emis: true, noLine: true }); }
  }
  const front = pr => pr.faces.find(f => f.n[2] > .9);
  const screen = (sc, x, y, z, w, h, col, glowCol, o = {}) => { const pr = R.box(sc, Object.assign({ x, z, y, w, d: .6, h, col, lw: .8, cast: false }, o)); const f = front(pr); if (f) R.decal(pr, f, f.base[0], f.base[1], .08, .92, y + h * .1, y + h * .9, glowCol, { emis: true, noLine: true }); return pr; };
  const desk = (sc, x, z, w = 7, d = 3.4, col = '#B98F6E') => { R.box(sc, { x, z, w, d, y: 2.6, h: .5, col, lw: .9 }); R.box(sc, { x: x - w / 2 + .6, z, w: .5, d: d - .4, h: 2.6, col: R.mix(R.hex(col), [60, 40, 70], .25), lw: .6 }); R.box(sc, { x: x + w / 2 - .6, z, w: .5, d: d - .4, h: 2.6, col: R.mix(R.hex(col), [60, 40, 70], .25), lw: .6 }); };
  const monitor = (sc, x, z, glowCol = '#9FE0D0') => { R.box(sc, { x, z: z - .6, y: 3.1, w: .5, d: .5, h: .8, col: '#4B4766', lw: .5, cast: false }); screen(sc, x, 3.9, z - .9, 2.8, 1.8, '#3E3A4C', glowCol); };
  const lamp = (sc, x, z, y = 3.1) => { R.cyl(sc, { x, z, y, r: .12, h: 1.6, n: 4, col: '#3E3A4C', lw: .5, cast: false }); R.cone(sc, { x, z, y: y + 1.4, r: .9, h: 1, n: 6, col: '#3C8C88', lw: .6 }); };
  const plant = (sc, x, z, s = 1) => { R.cyl(sc, { x, z, r: 1 * s, h: 1.6 * s, n: 6, col: '#D7774F', lw: .7 }); R.dome(sc, { x, z, y: 1.6 * s, r: 1.9 * s, ry: 2.4 * s, n: 6, rings: 2, col: '#6FA77E', lw: .7, twist: true }); };
  const shelf = (sc, x, z, w, h, col = '#9C7457', rot = 0, books = true) => {
    const pr = R.box(sc, { x, z, w, d: 1.6, h, col, rot, lw: .9 });
    if (books) { const dir = V.norm([-x, 0, -3 - z]); let f = null, bd = -2; pr.faces.forEach(q => { if (q.base && V.dot(q.n, dir) > bd) { bd = V.dot(q.n, dir); f = q; } }); const C = ['#E0654A', '#3C8C88', '#F2B544', '#4C5C8F', '#B9A7D8', '#7FA37A']; if (f) for (let r = 0; r < Math.floor(h / 2.2); r++) for (let k = 0; k < 6; k++) R.decal(pr, f, f.base[0], f.base[1], .06 + k * .148, .06 + k * .148 + .11, .4 + r * 2.2, .4 + r * 2.2 + 1.5, C[(k + r * 2) % 6], { thin: true }); }
    return pr;
  };
  const people = (sc, list) => list.forEach(p => sc.sprites.push({ x: p[0], z: p[1], y: 0, draw(g, sx, sy, k) { const px = 3.6 * k; g.save(); g.globalAlpha = .22; g.fillStyle = '#5E4F96'; g.beginPath(); g.ellipse(sx + px * .3, sy, px * .38, px * .08, 0, 0, 7); g.fill(); g.restore(); Q.drawKid(g, sx, sy, px / 60, p[2], 0, p[3] || 1); } }));
  const LK = [
    { skin: '#E2B48C', hair: '#2B2420', hairStyle: 'bob', hat: 'none', coat: '#3C8C88', scarf: '#F2B544' },
    { skin: '#C98E62', hair: '#2B2420', hairStyle: 'curly', hat: 'none', coat: '#4C5C8F', scarf: '#E0654A' },
    { skin: '#F3D2B3', hair: '#6B3E26', hairStyle: 'bun', hat: 'none', coat: '#7FA37A', scarf: '#F1E4C6' },
    { skin: '#8E5B3A', hair: '#2B2420', hairStyle: 'short', hat: 'cap', coat: '#C97B63', scarf: '#C6B0E0' },
    { skin: '#F3D2B3', hair: '#D9B06A', hairStyle: 'short', hat: 'none', coat: '#2F3450', scarf: '#F2B544' }
  ];
  const skyline = (w, u0, u1, y0, y1, dark) => { const r = R.rng(Math.round(u0 * 100 + y0)); let u = u0; while (u < u1 - .01) { const ww = .02 + r() * .035, hh = y0 + (y1 - y0) * (.25 + r() * .75); on(w, u, Math.min(u1, u + ww), y0, hh, dark, { thin: true, emis: true }); u += ww + r() * .008; } };
  const seriesPts = (code, n) => { const s = Q.series && Q.series(code); if (!s || !s.length) return null; const c = s.slice(-n).map(r => r.c); const lo = Math.min(...c), hi = Math.max(...c); return c.map((v, i) => [i / (c.length - 1), (v - lo) / (hi - lo || 1)]); };

  /* ---------- the interiors ---------- */
  const OV = { tx: 0, ty: 3, tz: -5, yaw: 0, pitch: .44, dist: 58, fov: 46 };
  const INT = Q.INT = {
    academy: {
      place: '加州 · 帕罗奥图校园 · 阅览大厅',
      build(sc) {
        const w = shell(sc, { floor: '#E5C49A', wall: '#F4E4C8', wall2: '#EFD9B6', planks: 3, base: '#C9926B', rug: [[[-9, -13], [9, -13], [9, 4], [-9, 4]], '#D4674A'] });
        [.12, .42, .72].forEach(u => { glow(w.back, u, u + .16, 4, 13.5, '#CDEDEC'); on(w.back, u + .075, u + .085, 4, 13.5, '#C9926B', { thin: true }); on(w.back, u, u + .16, 8.6, 9, '#C9926B', { thin: true }); });
        for (let z = -16; z <= 0; z += 8) { R.cyl(sc, { x: -19, z, r: .9, h: H0, n: 8, col: '#F1DDBA', lw: .8, cast: true }); R.cyl(sc, { x: 19, z, r: .9, h: H0, n: 8, col: '#F1DDBA', lw: .8 }); }
        R.box(sc, { x: 0, z: -4, w: 20, d: 4.6, y: 2.8, h: .6, col: '#9C7457' }); R.box(sc, { x: 0, z: -4, w: 18, d: 3.6, h: 2.8, col: '#7E5B49', lw: .7 });
        [-6, 0, 6].forEach(x => lamp(sc, x, -4, 3.4));
        shelf(sc, -13, -19, 9, 11); shelf(sc, 13, -19, 9, 11);
        // route board on the left wall
        glow(w.left, .2, .8, 3, 13, '#FBF1DC'); lineOn(w.left, [[.26, 5], [.36, 7.4], [.45, 6.6], [.55, 9.2], [.66, 8.4], [.74, 11.4]], '#E0654A', .22);
        [[.26, 5], [.45, 6.6], [.66, 8.4], [.74, 11.4]].forEach(([u, y]) => on(w.left, u - .012, u + .012, y - .5, y + .5, '#2B2235', { emis: true, noLine: true }));
        // certificate cabinet on the right
        R.box(sc, { x: 20, z: -9, w: 3, d: 9, h: 9, col: '#9C7457' }); [-12, -9, -6].forEach(z => screen(sc, 18.4, 4.5, z, 2, 2.6, '#F7EFD9', '#FFF8E6', { rot: Math.PI / 2 }));
        people(sc, [[-5, -1.4, LK[0]], [4, -7, LK[2], -1], [10, 4, LK[4], -1]]);
      },
      stations: { path: { at: [-22, 8, -3], cam: { tx: -17, ty: 7, tz: -3, yaw: 1.08, pitch: .1, dist: 24 } }, cert: { at: [19, 6, -9], cam: { tx: 17, ty: 4.5, tz: -9, yaw: -.95, pitch: .14, dist: 22 } } }
    },
    news: {
      place: '纽约 · 熨斗区 · 编辑部',
      build(sc) {
        const w = shell(sc, { floor: '#D7CCCE', wall: '#ECE3DC', wall2: '#E3D7D0', base: '#8E7F8F', planks: 0 });
        glow(w.back, .06, .94, 5, 14, '#CFE6E6'); skyline(w.back, .06, .94, 5, 11, '#A7A2BC');
        for (let k = 1; k < 6; k++) on(w.back, .06 + k * .147, .06 + k * .147 + .006, 5, 14, '#8E7F8F', { thin: true });
        [[-9, -9], [0, -9], [9, -9], [-9, -1], [0, -1], [9, -1]].forEach(([x, z], i) => { desk(sc, x, z, 7, 3.4, '#C8A27F'); monitor(sc, x - 1.4, z, i % 2 ? '#FFD88A' : '#9FE0D0'); R.box(sc, { x: x + 2, z: z + .4, y: 3.1, w: 2.2, d: 1.6, h: .2, col: '#F7EFD9', lw: .4, cast: false }); });
        // corkboard with red strings on the left wall
        on(w.left, .2, .8, 3.5, 12, '#C99E6E'); [[.27, 10], [.4, 6], [.52, 9.6], [.66, 5.4], [.72, 9]].forEach(([u, y], i) => on(w.left, u - .03, u + .03, y - 1, y + 1, ['#FBF4EA', '#F2B544', '#FBF4EA', '#B9A7D8', '#FBF4EA'][i], { thin: true }));
        lineOn(w.left, [[.27, 10], [.4, 6], [.52, 9.6], [.66, 5.4], [.72, 9], [.52, 9.6]], '#D9443A', .07);
        // editor's glass office
        R.box(sc, { x: 17, z: -12, w: 12, d: 10, h: 9, col: '#A9D2D4', top: '#E3D7D0', lw: 1 }); desk(sc, 17, -9.6, 6, 2.6, '#7E5B49');
        R.box(sc, { x: -17, z: 7, w: 5, d: 4, h: 5, col: '#3E3A4C', lw: .8 }); R.cyl(sc, { x: -17, z: 7, y: 5, r: 1.4, h: 1, n: 8, col: '#E0654A', lw: .6 });
        people(sc, [[-8, 1.6, LK[1]], [1.4, -6.4, LK[0], -1], [10, 1.8, LK[3]], [15, -6, LK[4], -1]]);
      },
      stations: { today: { at: [0, 6, -5], cam: { tx: 0, ty: 3, tz: -5, yaw: .2, pitch: .42, dist: 24 } }, web: { at: [-22, 9, -3], cam: { tx: -17, ty: 7.5, tz: -3, yaw: 1.08, pitch: .08, dist: 22 } }, method: { at: [17, 10, -12], cam: { tx: 15, ty: 5, tz: -11, yaw: -.45, pitch: .22, dist: 26 } } }
    },
    tide: {
      place: '芝加哥 · 束筒大楼 · 412 米观景层',
      build(sc) {
        const w = shell(sc, { floor: '#4A4459', wall: '#3E3A4C', wall2: '#46415A', base: '#2B2235' });
        glow(w.back, .02, .98, 1.2, 16, '#BFE3E6'); glow(w.back, .02, .98, 1.2, 5.4, '#E9D0B5');
        skyline(w.back, .02, .98, 1.2, 4.6, '#9D93B4');
        glow(w.left, .05, .95, 1.2, 16, '#CDE9EA'); glow(w.right, .05, .95, 1.2, 16, '#CDE9EA');
        for (let k = 1; k < 8; k++) on(w.back, .02 + k * .12, .02 + k * .12 + .008, 1.2, 16, '#2B2235', { thin: true });
        // the big chart screen hung in the middle, drawing the real index
        const sp = screen(sc, 0, 6.5, -12, 22, 9, '#2B2235', '#1F2A33', { cast: true });
        const f = front(sp), pts = seriesPts('sh000001', 120);
        if (pts && f) { const [a, b] = f.base, off = V.mul(f.n, .25); const P = (u, y) => V.add([a[0] + (b[0] - a[0]) * u, y, a[1] + (b[1] - a[1]) * u], off); const m = pts.map(([u, v]) => [.1 + u * .8, 7.8 + v * 6.2]); for (let i = 0; i < m.length - 1; i++) sp.decals.push({ p: [P(m[i][0], m[i][1] - .09), P(m[i + 1][0], m[i + 1][1] - .09), P(m[i + 1][0], m[i + 1][1] + .09), P(m[i][0], m[i][1] + .09)], n: f.n, col: R.hex('#F2B544'), parent: f, emis: true, noLine: true }); }
        R.box(sc, { x: 0, z: -12, y: 15.5, w: .3, d: .3, h: 1.5, col: '#2B2235', lw: .5 });
        [[12, -4], [16, -1], [-14, -2]].forEach(([x, z]) => { R.cyl(sc, { x, z, r: .25, h: 3.4, n: 4, col: '#2B2235', lw: .5 }); R.box(sc, { x, z, y: 3.4, w: 2.4, d: 1, h: 1, col: '#E0654A', lw: .6, rot: .5 }); });
        R.box(sc, { x: 0, z: 9, w: 40, d: .4, h: 3.2, col: '#8C86A3', lw: .7, cast: false });
        people(sc, [[-6, -2, LK[2]], [14, 1, LK[4], -1], [5, 4, LK[0]]]);
      },
      stations: { chart: { at: [0, 16, -12], cam: { tx: 0, ty: 10.5, tz: -12, yaw: 0, pitch: .05, dist: 21 } }, ind: { at: [14, 6, -2], cam: { tx: 13, ty: 4, tz: -3, yaw: -.55, pitch: .2, dist: 18 } } }
    },
    exchange: {
      place: '纽约 · 华尔街 · 交易大厅',
      build(sc) {
        const w = shell(sc, { floor: '#D6C8B5', wall: '#EBDFCB', wall2: '#E2D4BE', base: '#9C8770', rug: [[[-14, -14], [6, -14], [6, 6], [-14, 6]], '#E7DACA'] });
        glow(w.back, .08, .92, 9, 15, '#2B2235');
        const r = R.rng(5); for (let k = 0; k < 18; k++) { const u = .1 + k * .045, up = r() > .45; on(w.back, u, u + .03, 10, 10 + .8 + r() * 3.6, up ? '#E0654A' : '#5FC48E', { emis: true, noLine: true }); }
        for (let z = -16; z <= 0; z += 8) { R.cyl(sc, { x: -21, z, r: 1.3, h: H0, n: 8, col: '#F4EBDD', lw: .8 }); R.cyl(sc, { x: 21, z, r: 1.3, h: H0, n: 8, col: '#F4EBDD', lw: .8 }); }
        // trading posts
        [[-8, -6], [5, -11]].forEach(([x, z], i) => {
          R.extrude(sc, { pts: R.ring(x, z, 4, 6, Math.PI / 6), h: 3.4, col: '#9CC4BF', top: '#E8DED0' });
          R.cyl(sc, { x, z, y: 3.4, r: .6, h: 4, n: 6, col: '#8C86A3', lw: .6 });
          const ring = R.extrude(sc, { pts: R.ring(x, z, 4.6, 6, Math.PI / 6), y: 7.4, h: 1.8, col: '#2B2235', top: '#3E3A4C' });
          ring.faces.filter(f => f.base).forEach((f, k) => R.decal(ring, f, f.base[0], f.base[1], .1, .9, 7.7, 8.9, k % 2 ? '#5FC48E' : '#F2B544', { emis: true, noLine: true }));
        });
        // order window on the right
        R.box(sc, { x: 19, z: -6, w: 4, d: 14, h: 4.4, col: '#B98F6E' }); R.box(sc, { x: 20.6, z: -6, y: 4.4, w: .6, d: 14, h: 6, col: '#C9A46E', lw: .7 });
        R.box(sc, { x: 19, z: -6, y: 4.4, w: 4, d: 14, h: .4, col: '#7E5B49', lw: .6 });
        people(sc, [[-12, -1, LK[3]], [-3, -2, LK[1], -1], [9, -5, LK[4]], [2, -15, LK[0], -1], [16, -2, LK[2], -1]]);
      },
      stations: { blind: { at: [-8, 10, -6], cam: { tx: -6, ty: 4, tz: -7, yaw: -.25, pitch: .32, dist: 25 } }, rules: { at: [19, 8, -6], cam: { tx: 17, ty: 4.5, tz: -6, yaw: -.95, pitch: .18, dist: 21 } } }
    },
    quant: {
      place: '芝加哥 · LaSalle 街 · 数据工坊',
      build(sc) {
        const w = shell(sc, { floor: '#C9CFCB', wall: '#DDE3DE', wall2: '#D3DBD5', base: '#6F6A80', planks: 4 });
        for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { const u0 = .14 + c * .148, y0 = 4 + r * 3.4; on(w.back, u0, u0 + .13, y0, y0 + 3, '#2B2235'); glow(w.back, u0 + .01, u0 + .12, y0 + .3, y0 + 2.7, (r + c) % 3 ? '#1E2A2E' : '#243344'); }
        lineOn(w.back, [[.16, 6], [.22, 6.8], [.27, 6.2], [.31, 7.4]], '#5FC48E', .12); lineOn(w.back, [[.6, 9.6], [.64, 10.6], [.69, 10], [.73, 11.6]], '#F2B544', .12); lineOn(w.back, [[.31, 13.4], [.36, 12.6], [.41, 13.8], [.45, 13]], '#5FC48E', .12);
        // chalkboard of backtest traps
        on(w.left, .15, .85, 3.6, 12.6, '#2F4A3F'); [[.22, 11], [.22, 9.4], [.22, 7.8], [.22, 6.2]].forEach(([u, y]) => lineOn(w.left, [[u, y], [u + .3, y], [u + .34, y - .5]], '#F4F1E6', .1));
        lineOn(w.left, [[.62, 5], [.68, 7], [.72, 6.4], [.78, 10.6]], '#F2B544', .12);
        for (let k = 0; k < 4; k++) { const pr = R.box(sc, { x: 21, z: -16 + k * 5, w: 3.4, d: 4, h: 10, col: '#3E3A4C' }); const f = pr.faces.find(q => q.n[0] < -.9); if (f) for (let j = 0; j < 6; j++) R.decal(pr, f, f.base[0], f.base[1], .2, .3, 1.4 + j * 1.4, 1.8 + j * 1.4, j % 2 ? '#5FC48E' : '#F2B544', { emis: true, noLine: true }); }
        desk(sc, -2, -6, 14, 4, '#9C7457'); monitor(sc, -6, -6, '#9FE0D0'); monitor(sc, -2, -6, '#FFD88A'); monitor(sc, 2, -6, '#9FE0D0');
        R.box(sc, { x: 8, z: 3, w: 3, d: 2.4, h: 3.6, col: '#B98F6E', lw: .8 }); R.box(sc, { x: 8, z: 3, y: 3.6, w: 2.4, d: 1.8, h: 1, col: '#E2DBD0', lw: .6 });
        people(sc, [[-4, -2.6, LK[2]], [1, -2.6, LK[1]], [14, -9, LK[4], -1]]);
      },
      stations: { ma: { at: [0, 15, -19], cam: { tx: 0, ty: 8.5, tz: -16, yaw: 0, pitch: .08, dist: 22 } }, pit: { at: [-22, 9, -3], cam: { tx: -17, ty: 7.5, tz: -3, yaw: 1.08, pitch: .08, dist: 22 } } }
    },
    vc: {
      place: '加州 · 沙丘路 · 车库办公室',
      build(sc) {
        const w = shell(sc, { floor: '#E2CBA6', wall: '#F2E5CF', wall2: '#EBDCC2', base: '#B98F6E' });
        on(w.back, .3, .7, 0, 11, '#D9D0C1'); for (let k = 0; k < 7; k++) on(w.back, .31, .69, 1 + k * 1.45, 1.7 + k * 1.45, '#C6BBAA', { thin: true, noLine: true });
        glow(w.back, .05, .22, 6, 13, '#CDEDEC'); glow(w.back, .78, .95, 6, 13, '#CDEDEC');
        // pitch whiteboard on the left wall
        glow(w.left, .18, .82, 3.4, 12, '#FFFDF8'); [[.24, 10.4, '#F2B544'], [.33, 10.4, '#B9A7D8'], [.24, 8.4, '#9FE0D0'], [.33, 8.4, '#F2B544'], [.42, 10.4, '#F2A6B6']].forEach(([u, y, c]) => on(w.left, u, u + .07, y - .8, y + .8, c, { thin: true }));
        lineOn(w.left, [[.55, 5], [.6, 6.2], [.66, 7.8], [.72, 10.6]], '#3C8C88', .12); lineOn(w.left, [[.55, 5], [.77, 5]], '#2B2235', .06);
        // cap-table table
        R.cyl(sc, { x: 0, z: -4, y: 2.8, r: 6, h: .5, n: 14, col: '#F7EDDF', lw: .9 }); R.cyl(sc, { x: 0, z: -4, r: .8, h: 2.8, n: 6, col: '#8C86A3', lw: .6 });
        [[-2.4, -5.2, 0], [2.2, -3, 1.6], [0, -1.4, 3.1]].forEach(([x, z, a]) => R.box(sc, { x, z, y: 3.3, w: 2.2, d: 1.6, h: .15, col: '#4B4766', lw: .5, rot: a, cast: false }));
        R.cyl(sc, { x: 0, z: -4, y: 3.3, r: 1.6, h: .2, n: 10, col: '#E0654A', lw: .5, cast: false });
        // exit door on the right wall
        on(w.right, .32, .58, 0, 9, '#3C8C88'); glow(w.right, .4, .5, 9.6, 11, '#5FC48E');
        plant(sc, 18, -16, 1.1); plant(sc, -18, 9, .9);
        R.box(sc, { x: -12, z: -16, w: 6, d: 4, h: 4, col: '#E9A07F' }); R.gable(sc, { x: -12, z: -16, y: 4, w: 6, d: 4, h: 1.6, col: '#8B6A5C', end: '#E9A07F' });
        people(sc, [[-5, 0, LK[4]], [5, -1, LK[3], -1], [-1, -9.6, LK[0]]]);
      },
      stations: { case: { at: [-22, 9, -3], cam: { tx: -17, ty: 7.5, tz: -3, yaw: 1.08, pitch: .08, dist: 22 } }, cap: { at: [0, 6, -4], cam: { tx: 0, ty: 3, tz: -4, yaw: .1, pitch: .5, dist: 20 } }, exit: { at: [22, 10, -3], cam: { tx: 17, ty: 6, tz: -3, yaw: -1.08, pitch: .1, dist: 22 } } }
    },
    home: {
      place: '旧金山 · 彩色排屋 · 你的书桌',
      build(sc) {
        const w = shell(sc, { floor: '#D9B48E', wall: '#E6D6EE', wall2: '#DDCBE8', base: '#B8A2C8', planks: 2.4, rug: [[[-12, -6], [4, -6], [4, 8], [-12, 8]], '#E9A07F'] });
        glow(w.back, .32, .68, 4, 13, '#CDEDEC'); skyline(w.back, .32, .68, 4, 7, '#B9A7D8'); on(w.back, .495, .505, 4, 13, '#B8A2C8', { thin: true });
        R.box(sc, { x: 0, z: -18.5, y: 3.4, w: 18, d: 3, h: .6, col: '#F4E8F4', lw: .8 });
        desk(sc, 9, -12, 8, 3.6, '#9C7457'); lamp(sc, 12, -12.6); R.box(sc, { x: 8, z: -11.8, y: 3.1, w: 2.6, d: 1.9, h: .3, col: '#E0654A', lw: .5, cast: false });
        R.box(sc, { x: -10, z: -12, w: 10, d: 4, h: 2.6, col: '#3C8C88' }); R.box(sc, { x: -10, z: -13.6, y: 2.6, w: 10, d: .8, h: 2.6, col: '#3C8C88', lw: .8 });
        shelf(sc, -20, -8, 7, 12, '#9C7457', Math.PI / 2);
        plant(sc, 19, -17, 1.2); plant(sc, -18, 6, .8);
        R.dome(sc, { x: -6, z: 3, r: 1.2, ry: .9, n: 7, rings: 2, col: '#F2B544', lw: .6 }); R.cone(sc, { x: -5.4, z: 3, y: .8, r: .35, h: .7, n: 3, col: '#F2B544', lw: .5 });
      },
      stations: { me: { at: [9, 7, -12], cam: { tx: 6, ty: 4, tz: -11, yaw: .35, pitch: .3, dist: 20 } } }
    }
  };
  const SITE = id => (Q.SITES && Q.SITES[id]) || {};

  /* ---------- room UI ---------- */
  let cur = null; // { id, sc, cam, env, tween, raf, tab }
  const host = () => $('#roomHost');
  const escKey = e => { if (e.key === 'Escape') { if (cur && cur.tab && cur.I) back(); else Q.closeRoom(); } };
  Q.openRoom = (id, tab) => {
    const RM = Q.ROOMS[id]; if (!RM) return;
    S.visited[id] = (S.visited[id] || 0) + 1; Q.save();
    const st = Q.ST[id] || { name: RM.title, sub: RM.sub || '' }, I = Q.W3 ? (Q.INT3 && Q.INT3[id]) || null : INT[id];
    const tabs = RM.tabs;
    host().innerHTML = `<div class="room ${I ? 'iroom' : 'plain'}" role="dialog" aria-modal="true" aria-label="${esc(st.name)}">
      ${I ? '<canvas class="icv"></canvas><div class="ist-layer"></div>' : ''}
      <div class="ihead"><canvas class="ico" width="108" height="96" aria-hidden="true"></canvas><div class="itl"><h2>${esc(st.name)}</h2><small>${esc(I ? I.place : st.sub)}</small></div><button class="btn sm" id="rx">${I ? '回到街上' : '关闭'}</button></div>
      ${I ? `<div class="ihint"><p>${esc(st.why || '')}</p><b>选一个工位开始</b><div class="idock">${tabs.map((t, i) => `<button class="chip" data-t="${t.id}">${i + 1} · ${esc(t.name)}</button>`).join('')}</div></div>` : ''}
      <aside class="sheet" id="sheet" ${I ? 'hidden' : ''}>
        <div class="shtop">${tabs.length > 1 ? `<div class="tabs" role="tablist">${tabs.map(t => `<button role="tab" data-t="${t.id}">${esc(t.name)}</button>`).join('')}</div>` : `<div class="tabs one"><button role="tab" data-t="${tabs[0].id}" aria-selected="true">${esc(tabs[0].name)}</button></div>`}
        ${I ? '<button class="btn sm" id="sback">看全景</button>' : ''}</div>
        <div class="bb" id="rb"></div>
      </aside></div>`;
    const root = host().firstChild;
    const ic = $('.ico', root); if (Q.drawIcon) Q.drawIcon(ic.getContext('2d'), id, 108, 96);
    $('#rx').onclick = () => Q.closeRoom();
    $$('.tabs button, .idock .chip', root).forEach(b => b.onclick = () => go(b.dataset.t));
    if ($('#sback')) $('#sback').onclick = back;
    document.addEventListener('keydown', escKey);
    Q.roomArg = tab;
    cur = { id, I, RM, tab: null, root };
    if (I) {
      cur.cv = $('.icv', root);
      if (I.g3) { try { cur.stage = new G3.Stage(cur.cv, { near: .08, far: 260, lineK: .8 }); cur.stage.set(G3.interior(id), I.fog || [30, 80]); } catch (e) { console.warn(e); } }
      else { const sc = cur.sc = R.scene(); I.build(sc); cur.ctx = cur.cv.getContext('2d'); }
      const ov0 = I.ov ? I.ov() : OV;
      cur.cam = R.cam(Object.assign({}, ov0, { dist: ov0.dist * 1.3 })); cur.env = { cx: .5, cy: .5 };
      const lay = $('.ist-layer', root);
      lay.innerHTML = tabs.map((t, i) => `<button class="ist" data-t="${t.id}"><i>${i + 1}</i><span><b>${esc(t.name)}</b>${t.hint ? `<small>${esc(t.hint)}</small>` : ''}</span></button>`).join('');
      $$('.ist', lay).forEach(b => b.onclick = () => go(b.dataset.t));
      cur.cv.addEventListener('click', e => { if (!cur || cur.tab) return; let best = null, bd = 1e9; $$('.ist', lay).forEach(b => { const r = b.getBoundingClientRect(); const d = Math.hypot(r.left + r.width / 2 - e.clientX, r.bottom + 30 - e.clientY); if (d < bd) { bd = d; best = b; } }); if (best && bd < 160) go(best.dataset.t); });
      sizeRoom(); tweenRoom(ovCam(), { cx: .5, cy: .5 }, 900);
      const first = tab && tabs.find(t => t.id === tab) ? tab : tab ? tabs[0].id : null;
      if (first) setTimeout(() => go(first), reduce ? 0 : 500);
    } else {
      Q.ready.then(() => show(tab && tabs.find(t => t.id === tab) ? tab : tabs[0].id));
    }
  };
  const fitK = () => { const a = innerWidth / innerHeight; return a < .8 ? 2.25 : a < 1.2 ? 1.25 : 1; };
  const ovCam = () => cur && cur.I && cur.I.ov ? cur.I.ov() : Object.assign({}, OV, { dist: OV.dist * fitK(), pitch: innerWidth / innerHeight < .8 ? .62 : OV.pitch });
  function sizeRoom() { if (!cur || !cur.cv) return; if (cur.stage) { cur.W = innerWidth; cur.H = innerHeight; cur.stage.size(cur.W, cur.H); drawRoom(); return; } const d = Math.min(2, devicePixelRatio || 1); cur.W = innerWidth; cur.H = innerHeight; cur.cv.width = Math.round(cur.W * d); cur.cv.height = Math.round(cur.H * d); cur.dpr = d; drawRoom(); }
  addEventListener('resize', sizeRoom);
  function drawRoom() {
    if (!cur || !cur.cv) return;
    let out;
    if (cur.stage) { cur.stage.setCam(cur.cam, cur.env); cur.stage.render(); out = { proj: p => cur.stage.proj(p) }; }
    else { const { ctx, W, H } = cur; ctx.setTransform(cur.dpr, 0, 0, cur.dpr, 0, 0); out = R.render(ctx, W, H, cur.sc, cur.cam, { pal: R.PAL.day, sky: false, fogNear: 400, fogFar: 900, cx: cur.env.cx, cy: cur.env.cy, hits: false, near: .5 }); }
    // station tags
    $$('.ist', cur.root).forEach(b => {
      const s = cur.I.stations[b.dataset.t]; if (!s) { b.hidden = true; return; }
      const p = out.proj(s.at); const sel = cur.tab === b.dataset.t;
      b.hidden = !p || (cur.tab && !sel);
      if (p) { const x = Math.max(70, Math.min(cur.W - 70, p[0])), y = Math.max(140, Math.min(cur.H - 60, p[1])); b.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; }
      b.classList.toggle('on', sel);
    });
  }
  function tweenRoom(cam, env, ms, done) {
    if (!cur || !cur.cv) return;
    const c0 = Object.assign({}, cur.cam), e0 = Object.assign({}, cur.env), t0 = performance.now(), my = cur;
    ms = reduce ? 1 : ms;
    cancelAnimationFrame(my.raf);
    const step = t => { if (cur !== my) return; const u = Math.min(1, (t - t0) / ms), e = R.ease(u); my.cam = R.lerpCam(c0, Object.assign({}, c0, cam), e); my.env = { cx: e0.cx + (env.cx - e0.cx) * e, cy: e0.cy + (env.cy - e0.cy) * e }; drawRoom(); if (u < 1) my.raf = requestAnimationFrame(step); else done && done(); };
    my.raf = requestAnimationFrame(step);
  }
  const wide = () => innerWidth > 860;
  function go(tid) {
    if (!cur) return;
    const t = cur.RM.tabs.find(x => x.id === tid) || cur.RM.tabs[0];
    cur.tab = t.id;
    if (cur.I) {
      const s = cur.I.stations[t.id];
      const sh = $('#sheet'); sh.hidden = false; requestAnimationFrame(() => sh.classList.add('on')); cur.root.classList.add('focus');
      if (s) tweenRoom(Object.assign({ fov: 46 }, s.cam, { dist: s.cam.dist * (wide() ? 1 : 1.3) }), wide() ? { cx: .27, cy: .52 } : { cx: .5, cy: .2 }, 850);
    }
    show(t.id);
  }
  function back() {
    if (!cur || !cur.I) return;
    cur.tab = null; const sh = $('#sheet'); sh.classList.remove('on'); cur.root.classList.remove('focus');
    setTimeout(() => { if (cur && !cur.tab) sh.hidden = true; }, 320);
    tweenRoom(ovCam(), { cx: .5, cy: .5 }, 800);
  }
  function show(tid) {
    const t = cur.RM.tabs.find(x => x.id === tid) || cur.RM.tabs[0];
    $$('.tabs button', cur.root).forEach(b => b.setAttribute('aria-selected', b.dataset.t === t.id));
    const rb = $('#rb'); rb.innerHTML = ''; rb.scrollTop = 0;
    Q.ready.then(() => {
      if (Q.D.err && t.needsData) { rb.innerHTML = `<div class="note">数据文件没有载入（${esc(Q.D.err)}）。刷新页面再试。</div>`; return; }
      t.render(rb);
    });
  }
  Q.closeRoom = silent => {
    document.removeEventListener('keydown', escKey);
    const was = cur; cur = null;
    if (was && was.raf) cancelAnimationFrame(was.raf);
    const dispose = () => { if (was && was.stage) { was.stage.dispose(); was.stage = null; } };
    if (silent || !was || !was.I) { dispose(); host().innerHTML = ''; if (!silent) { Q.guide(); Q.cityKick && Q.cityKick(); } return; }
    Q.iris(innerWidth / 2, innerHeight / 2, () => { dispose(); if (cur) return; host().innerHTML = ''; Q.backToCity && Q.backToCity(); Q.guide(); });
  };
})();
