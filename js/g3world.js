// 盘感 world builders: landmarks, environment props and interiors, shared by the SVG concept tool and the in-app three.js world.
(function (root) {
'use strict';
const K = typeof module !== 'undefined' && module.exports ? require('./kit.js') : root.G3K;
const { Scene, V, rng, PAL } = K;
const TAG = ['#E0654A', '#F2B544', '#3C8C88', '#4C5C8F', '#7FA37A', '#B9472F', '#8E7489', '#666D85'];
const BRASS = '#C9A04A', WOOD = '#9C6B4E', WOODD = '#6E4A3A', CLOTH = ['#E0654A', '#F2B544', '#3C8C88', '#F6EEE3', '#8E7489'];
const PI = Math.PI;

/* ---------- helpers on top of kit ---------- */
// box with full rotation (yaw, then pitch about local x, then roll about local z)
function obox(sc, c, w, h, d, rot, col, o = {}) {
  const [ry, rx, rz] = rot, cy = Math.cos(ry), sy = Math.sin(ry), cx = Math.cos(rx), sx = Math.sin(rx), cz = Math.cos(rz), sz = Math.sin(rz);
  const T = ([x, y, z]) => { let X = x * cz - y * sz, Y = x * sz + y * cz, Z = z; let Y2 = Y * cx - Z * sx, Z2 = Y * sx + Z * cx; Y = Y2; Z = Z2; return [c[0] + X * cy - Z * sy, c[1] + Y, c[2] + X * sy + Z * cy]; };
  const w2 = w / 2, h2 = h / 2, d2 = d / 2, t = o.taper || 0;
  const b = [[-w2, -h2, -d2], [w2, -h2, -d2], [w2, -h2, d2], [-w2, -h2, d2]].map(T), u = [[-w2 * (1 - t), h2, -d2 * (1 - t)], [w2 * (1 - t), h2, -d2 * (1 - t)], [w2 * (1 - t), h2, d2 * (1 - t)], [-w2 * (1 - t), h2, d2 * (1 - t)]].map(T);
  sc.solid([[b[0], b[1], u[1], u[0]], [b[1], b[2], u[2], u[1]], [b[2], b[3], u[3], u[2]], [b[3], b[0], u[0], u[3]], [u[0], u[1], u[2], u[3]], [b[3], b[2], b[1], b[0]]], col, o);
}
// rotated-box face normals and window grid with recess shading + sill
function facade(sc, x, z, w, d, y0, h, rot, o = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), floors = o.floors || Math.max(1, Math.floor(h / 4)), wc = o.win || 'd';
  const faces = [[c, s, w / 2 + 0.01, d], [-c, -s, w / 2 + 0.01, d], [-s, c, d / 2 + 0.01, w], [s, -c, d / 2 + 0.01, w]];
  faces.forEach(([nx, nz, off, span]) => {
    if (o.skip && o.skip(nx, nz)) return;
    const n = Math.max(1, Math.floor(span / (o.pitch || 3.2))), fh = h / floors;
    for (let f = (o.f0 || 0); f < floors; f++) for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n - 0.5, cx = x + nx * off + (-nz) * t * span, cz = z + nz * off + nx * t * span, cyy = y0 + fh * (f + 0.55);
      const lit = o.lit && o.lit(f, i);
      sc.decal([cx, cyy, cz], nx, nz, Math.min(1.6, span / n * 0.5), fh * (o.wh || 0.45), lit ? 'lamp' : wc, lit ? { glow: true, line: 0.6 } : { line: 0.6 });
      if (o.sill !== false && span / n > 1.2) sc.decal([cx, cyy - fh * (o.wh || 0.45) / 2 - 0.12, cz], nx, nz, Math.min(1.9, span / n * 0.62), 0.22, 'pale', { line: 0.4 });
    }
  });
}
// tower block: plinth, body with windows, cornice
function block(sc, x, z, w, d, y0, h, col, o = {}) {
  const rot = o.rot || 0;
  sc.box(x, z, w + 0.8, d + 0.8, y0, 0.8, o.plinth || 'r2', { rot, line: 1 });
  sc.box(x, z, w, d, y0 + 0.8, h - 0.8, col, { rot, taper: o.taper || 0 });
  sc.box(x, z, w * (1 - (o.taper || 0)) + 1.0, d * (1 - (o.taper || 0)) + 1.0, y0 + h, 0.7, o.cornice || 'pale', { rot, line: 1 });
  if (o.win !== false) facade(sc, x, z, w, d, y0 + 0.8, h - 1.2, rot, o.fac || {});
}
const arcPts = (cx, cy, cz, r, a0, a1, n, nx, nz) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + (-nz) * Math.cos(a) * r, cy + Math.sin(a) * r, cz + nx * Math.cos(a) * r]; });
// round arch: two piers, voussoir ring of boxes, keystone, cornice. local x along `rot`
let ARCH_N = 0;
function arch(sc, x, z, rot, span, h, o = {}) {
  const c = Math.cos(rot), s = Math.sin(rot), pw = o.pw || 1.8, dp = o.dp || 2.4, col = o.col || 'r0', y0 = o.y0 || 0;
  const ph = h - span / 2 - 2.2, top = y0 + h - 1, Ro = span / 2 + .9, n = 7, G = 'arch' + (++ARCH_N);
  const W = (u, y, w) => [x + c * u - s * w, y, z + s * u + c * w];
  [-1, 1].forEach(k => { const pu = k * (span / 2 + pw / 2), px = x + c * pu, pz = z + s * pu; sc.box(px, pz, pw + .5, dp + .5, y0, 1.2, 'r2', { rot, buried: o.buried }); sc.box(px, pz, pw, dp, y0 + 1.2, ph - 1.2, col, { rot, buried: o.buried }); sc.box(px, pz, pw + .4, dp + .3, y0 + ph, .5, 'pale', { rot });
    // pier continues above the capital, outside the arch ring, up to the entablature
    const u0 = k * Ro, u1 = k * (span / 2 + pw), um = (u0 + u1) / 2; sc.box(x + c * um, z + s * um, Math.abs(u1 - u0), dp - .4, y0 + ph + .5, top - y0 - ph - .5, col, { rot, group: G }); });
  for (let i = 0; i < n; i++) {
    const a0 = PI - PI * i / n, a1 = PI - PI * (i + 1) / n, am = (a0 + a1) / 2;
    const cxm = x + c * Math.cos(am) * (span / 2 + 0.45), czm = z + s * Math.cos(am) * (span / 2 + 0.45), cym = y0 + ph + Math.sin(am) * (span / 2 + 0.45);
    obox(sc, [cxm, cym, czm], 0.9, span * PI / 2 / n + 0.05, dp + .2, [rot, 0, am], i === 3 ? (o.key || 'a') : (i % 2 ? 'r1' : col), { line: 0.9 });
    // spandrel wedge above this voussoir: from the extrados straight up to the entablature, set back from the arch face
    const e0 = [Math.cos(a0) * Ro, y0 + ph + Math.sin(a0) * Ro], e1 = [Math.cos(a1) * Ro, y0 + ph + Math.sin(a1) * Ro], d2 = (dp - .4) / 2;
    const q = [[e0[0], e0[1]], [e1[0], e1[1]], [e1[0], top], [e0[0], top]];
    const F = q.map(([u, y]) => W(u, y, -d2)), B = q.map(([u, y]) => W(u, y, d2));
    sc.solid([F, B.slice().reverse(), ...[0, 1, 2, 3].map(m => { const m2 = (m + 1) % 4; return [F[m], B[m], B[m2], F[m2]]; })], col, { line: .6, group: G });
  }
  const ew = o.entW || span + pw * 2 + 1.2;
  sc.box(x, z, ew, dp + 0.8, top, 1, 'pale', { rot });
  if (o.crest) sc.box(x, z, span * 0.5, dp * 0.6, y0 + h, 1.6, 'r1', { rot, taper: .3 });
}
function rope(sc, a, b, sag, n = 8, o = {}) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * PI) * sag, a[2] + (b[2] - a[2]) * t]); } sc.line(pts, Object.assign({ w: 0.9 }, o)); return pts; }
function bunting(sc, a, b, sag, cols) { const pts = rope(sc, a, b, sag, 10); for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], col = cols[i % cols.length]; sc.card([p, [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.9, (p[2] + q[2]) / 2], [p[0] + (q[0] - p[0]) * .7, p[1] + (q[1] - p[1]) * .7, p[2] + (q[2] - p[2]) * .7]], col, { line: .5, noShadow: true }); } }
function brokenWall(sc, x, z, len, rot, seed, col = 'r1') {
  const R = rng(seed), c = Math.cos(rot), s = Math.sin(rot), bl = 1.6, n = Math.max(3, Math.round(len / bl)), ch = .7, ph = R() * 6;
  sc.box(x, z, n * bl + .6, 1.5, -.3, .9, 'r2', { rot, buried: true, line: .9 });
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1), t = (i - (n - 1) / 2) * bl;
    const prof = Math.pow(Math.sin(u * PI), .7) * (.75 + .25 * Math.sin(u * 7 + ph)), k = Math.max(1, Math.round(prof * (2 + len / 6)));
    const th = 1.05 + (i % 3) * .06, hh = k * ch;
    sc.box(x + c * t, z + s * t, bl - .04, th, .6, hh, i % 4 === 1 ? 'pale' : col, { rot, line: .9 });
    if (k > 2 && i % 2 === 0) sc.box(x + c * t, z + s * t, bl + .1, th + .25, .6 + hh, .25, 'pale', { rot, line: .6 });
  }
  for (let i = 0; i < Math.round(n / 4); i++) { const t = (R() - .5) * n * bl, side = R() < .5 ? -1 : 1, d = 1.6 + R() * 1.6; obox(sc, [x + c * t - s * side * d, .3, z + s * t + c * side * d], bl * .9, .6, 1, [rot + (R() - .5) * .8, 0, (R() - .5) * .2], col, { line: .7, buried: true }); }
}
function rubble(sc, x, z, n, r, seed) { const R = rng(seed); for (let i = 0; i < n; i++) { const a = R() * PI * 2, d = R() * r, s = .4 + R() * 1.4; obox(sc, [x + Math.cos(a) * d, s * .2, z + Math.sin(a) * d], s * 1.4, s * .45, s, [R() * 3, R() * .25, R() * .25], R() < .5 ? 'r1' : 'r2', { line: .8, taper: .2, buried: true }); } }
function lamp(sc, x, z, h = 4) { sc.prism(x, z, .12, 0, h, 5, 'd', { line: .7 }); sc.prism(x, z, .35, h, .6, 6, 'lamp', { glow: true, line: .7 }); sc.cone(x, z, h + .6, .5, .4, 6, 'd', { line: .7 }); }
function paper(sc, x, y, z, a, s = 1, col = 'paper') { const c = Math.cos(a), sn = Math.sin(a); sc.card([[x, y, z], [x + c * s, y + .25 * s, z + sn * s], [x + c * s - sn * .4 * s, y + .9 * s, z + sn * s + c * .4 * s], [x - sn * .5 * s, y + .7 * s, z + c * .5 * s]], col, { line: .7, noShadow: true }); }
let LDIR = [0, 0];
function dune(sc, x, z, rx, rz, h, rot = 0, col = 'gb') { rot = Math.atan2(-LDIR[1], -LDIR[0]) + (rot - 1.2) * .3; const n = 9, c = Math.cos(rot), s = Math.sin(rot); const ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2, px = Math.cos(a) * rx * k, pz = Math.sin(a) * rz * k * (Math.cos(a) > 0 ? 0.6 : 1); return [x + px * c - pz * s, y, z + px * s + pz * c]; }); const r0 = ring(1, 0), r1 = ring(.55, h * .75), top = [x + rx * .25 * c, h, z + rx * .25 * s]; const F = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([r0[i], r0[j], r1[j], r1[i]]); F.push([r1[i], r1[j], top]); } sc.solid(F, col, { line: 0.6, rock: 1, fogK: .35 }); }
function ripples(sc, x, z, w, n, rot, seed) { const R = rng(seed), c = Math.cos(rot), s = Math.sin(rot); for (let i = 0; i < n; i++) { const off = (i - n / 2) * 2.2, pts = []; for (let k = 0; k <= 8; k++) { const t = (k / 8 - .5) * w * (0.6 + R() * .4); const dz = off + Math.sin(k * .9 + i) * .6; pts.push([x + c * t - s * dz, .02, z + s * t + c * dz]); } sc.line(pts, { w: .7, col: 'd' }); } }

/* ---------- landmarks ---------- */
const POS = { news: [0, -60], home: [-70, 40], exch: [70, 30], acad: [-80, -50], tide: [140, -90], clock: [0, 110], quant: [-150, 100], vc: [120, 110] };

function newsroom(sc) { // 晨报社: 35m stratified pillar + 25m signal tower
  const [x, z] = POS.news;
  const p = sc.pillar(x, z, 15, 35, { seed: 11, sides: 13, bands: 9, taper: .18, topCol: 'r1' });
  // terrace on the top
  sc.prism(x, z, p.rTop * 1.02, 35, .6, 13, 'pale', { line: 1 });
  // tower: three tapering sections, ring platform, lantern, antenna, vane
  block(sc, x, z, 8, 8, 35.6, 9, 'r0', { fac: { floors: 2, pitch: 2.4 }, cornice: 'pale' });
  sc.prism(x, z, 7.5, 45.3, .5, 16, 'd', { line: 1 }); // ring platform
  for (let i = 0; i < 16; i++) { const a = i / 16 * PI * 2; sc.box(x + Math.cos(a) * 7.2, z + Math.sin(a) * 7.2, .15, .15, 45.8, 1.1, 'd', { line: .6 }); }
  sc.line(Array.from({ length: 17 }, (_, i) => { const a = i / 16 * PI * 2; return [x + Math.cos(a) * 7.2, 46.9, z + Math.sin(a) * 7.2]; }), { w: .8 });
  block(sc, x, z, 5.5, 5.5, 45.8, 7, 'r1', { taper: .12, fac: { floors: 2, pitch: 2 }, cornice: 'a' });
  sc.prism(x, z, 2.6, 53.5, 3, 8, 'lamp', { glow: true, line: 1 });
  sc.cone(x, z, 56.5, 3.6, 2.4, 8, 'a', { line: 1 });
  sc.box(x, z, .3, .3, 58.9, 4.5, 'd', { line: .8 });
  sc.card([[x, 63, z], [x + 2.6, 62.6, z + .6], [x + 2.2, 62, z + .5], [x, 62.4, z]], 'w', { line: .8 }); // vane
  sc.line([[x - 1.4, 61.4, z], [x + 1.4, 61.4, z]], { w: 1 }); sc.line([[x, 61.4, z - 1.4], [x, 61.4, z + 1.4]], { w: 1 });
  // guy wires & dish
  [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([a, b]) => sc.line([[x, 60, z], [x + a * 6, 45.8, z + b * 6]], { w: .5 }));
  sc.dome(x + 4, z + 3, 46.2, 1.8, 'metal', { n: 8, m: 2, ry: .9, line: .8 });
  // timber scaffold + lift beside the pillar (vertical detail, reaches the top terrace)
  const sx = x + 9, sz = z + 15.5;
  [[-1.4, -1.4], [1.4, -1.4], [1.4, 1.4], [-1.4, 1.4]].forEach(([a, b]) => sc.box(sx + a, sz + b, .35, .35, 0, 36, WOOD, { line: .8 }));
  for (let k = 0; k < 8; k++) { const y = 4.5 * (k + 1); sc.box(sx, sz, 3.4, 3.4, y, .3, WOODD, { line: .7 }); const d = k % 2 ? 1 : -1; sc.line([[sx - 1.4 * d, y - 4.2, sz + 1.6], [sx + 1.4 * d, y, sz + 1.6]], { w: .9 }); sc.line([[sx + 1.6, y - 4.2, sz - 1.4 * d], [sx + 1.6, y, sz + 1.4 * d]], { w: .9 }); }
  sc.box(sx - 3.4, sz - 4, 2.4, 9, 35.4, .4, WOODD, { rot: .55, line: .8 }); // gangway to the terrace
  sc.box(sx, sz, 4.2, 4.2, 36, .5, WOODD); sc.box(sx + 2.4, sz, .3, .3, 36.5, 3, 'd'); sc.box(sx + 4.2, sz, 3.8, .3, 39.2, .3, 'd', { line: .7 });
  sc.line([[sx + 6, 39.2, sz], [sx + 6, 15.8, sz]], { w: .7 }); sc.box(sx + 6, sz, 2, 2, 13.4, 2.4, WOOD, { line: .9 }); sc.box(sx + 6, sz, 2.3, 2.3, 15.8, .3, 'a', { line: .7 });
  // notice board at the base (history bank)
  sc.box(x - 8, z + 17, .3, .3, 0, 3.2, 'd'); sc.box(x - 4, z + 17, .3, .3, 0, 3.2, 'd');
  sc.box(x - 6, z + 17, 4.6, .3, 1.4, 2.2, WOODD, { line: .9 });
  for (let i = 0; i < 4; i++) sc.decal([x - 7.5 + i * 1, 2.6 - (i % 2) * .5, z + 17.2], 0, 1, .8, .9, i === 1 ? 'a' : 'paper', { line: .4 });
  // drifting pages
  const R = rng(5); for (let i = 0; i < 9; i++) paper(sc, x + 3 + i * 2.2 + R() * 2, 52 - i * 5.2 - R() * 2, z + 3 + i * 3 + R() * 4, R() * 6, 0.9 + R() * .5);
}
function camp(sc, night) { // 我的小屋: lee-side camp
  const [x, z] = POS.home;
  dune(sc, x - 4, z - 16, 26, 10, 7, .3);
  const tent = (tx, tz, r, h, col, rot) => { const n = 6; const ring = Array.from({ length: n }, (_, i) => { const a = rot + i / n * PI * 2; return [tx + Math.cos(a) * r, 0, tz + Math.sin(a) * r * .8]; }); const top = [tx, h, tz]; sc.solid(ring.map((p, i) => [p, ring[(i + 1) % n], top]), (i => [col, 'paper', col, CLOTH[1], col, 'paper']), { colOf: i => i % 2 ? 'paper' : col, line: 1.1 }); sc.box(tx, tz, .2, .2, 0, h + 1.4, 'd', { line: .7 }); sc.card([[tx, h + 1.4, tz], [tx + 1.6, h + 1.1, tz], [tx, h + .7, tz]], 'w', { line: .6 }); };
  tent(x, z, 5.2, 5.6, 'a', .2); tent(x + 9, z + 3, 3.2, 3.6, 'r0', .8);
  sc.decal([x + 1.5, 1.4, z + 4.1], .25, 1, 1.8, 2.6, night ? 'lamp' : 'd', night ? { glow: true } : {});
  // fire ring
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2; sc.box(x + 5 + Math.cos(a) * 1.4, z + 9 + Math.sin(a) * 1.4, .6, .5, 0, .4, 'r2', { rot: a, line: .6 }); }
  sc.cone(x + 5, z + 9, 0, .9, 2.2, 5, 'w', { glow: true, line: .7 }); sc.cone(x + 5.1, z + 9, 0, .5, 1.4, 5, 'lamp', { glow: true, line: .5 });
  // flagpole 12m
  sc.box(x - 8, z + 4, .3, .3, 0, 12, 'd', { line: .8 }); sc.card([[x - 8, 12, z + 4], [x - 3.5, 11.2, z + 4.6], [x - 4, 9.4, z + 4.4], [x - 8, 9.8, z + 4]], '#E0654A', { line: .8 });
  bunting(sc, [x - 8, 7, z + 4], [x, 5.4, z], .8, CLOTH); bunting(sc, [x, 5.4, z], [x + 9, 3.4, z + 3], .5, CLOTH);
  // calibration arc instrument
  const ax = x - 7, az = z + 9; sc.box(ax, az, .3, .3, 0, 2.2, 'd'); sc.card(arcPts(ax, 2.2, az, 2.4, 0, PI, 10, .55, .83).concat([[ax, 2.2, az]]), BRASS, { line: 1 });
  for (let i = 0; i <= 8; i++) { const a = i / 8 * PI; sc.line([[ax - .83 * Math.cos(a) * 1.9 + .06, 2.2 + Math.sin(a) * 1.9, az + .55 * Math.cos(a) * 1.9 + .08], [ax - .83 * Math.cos(a) * 2.3 + .06, 2.2 + Math.sin(a) * 2.3, az + .55 * Math.cos(a) * 2.3 + .08]], { w: .9 }); }
  sc.line([[ax + .06, 2.2, az + .08], [ax - .83 * Math.cos(1.1) * 2 + .06, 2.2 + Math.sin(1.1) * 2, az + .55 * Math.cos(1.1) * 2 + .08]], { w: 1.8, col: 'w' });
  // mailbox, crates, lamp post, sled
  sc.box(x - 3, z + 11, .2, .2, 0, 1.2, 'd'); sc.box(x - 3, z + 11, .9, .7, 1.2, .7, 'a', { line: .8 });
  sc.crate(x + 7.5, z - 2, 1.2, .3); sc.crate(x + 8.4, z - 1, .9, .9); sc.crate(x + 7.9, z - 1.5, .7, .2);
  lamp(sc, x + 15, z + 14, 3.6); sc.sled(x - 14, z + 12, .5);
  sc.figure(x + 3, z + 12, -2.2, {});
  sc.agave(x + 16, z + 4, 1.6); sc.agave(x - 12, z - 2, 1.2); sc.shrub(x - 4, z + 15, 1);
}
function exchange(sc) { // 交易所: half-buried ring of 14 arches + gate
  const [x, z] = POS.exch, Rr = 20, gateA = Math.atan2(60 - z, 30 - x);
  // tiered inner bowl
  for (let k = 0; k < 4; k++) sc.prism(x, z, 15 - k * 2.6, 0, 1.2 + k * .2, 20, k % 2 ? 'r1' : 'r0', { line: .8, rot: .1 });
  sc.disc(x, z, 7, 'pale', { order: 3 });
  for (let i = 0; i < 14; i++) {
    const a = gateA + i / 14 * PI * 2, ax = x + Math.cos(a) * Rr, az = z + Math.sin(a) * Rr, gate = i === 0;
    if (i === 7 || i === 9) { rubble(sc, ax, az, 6, 3, i); continue; } // fallen arches at the back
    arch(sc, ax, az, a + PI / 2, gate ? 6.5 : 4.6, gate ? 22 : 18, { col: gate ? 'r1' : 'r0', key: gate ? 'a' : 'r2', crest: gate, pw: 1.6, dp: gate ? 3.4 : 2.4, y0: -1, buried: true, entW: gate ? undefined : 2 * Rr * Math.sin(PI / 14) });
  }
  // inscription and score stele
  sc.box(x + Math.cos(gateA) * 9, z + Math.sin(gateA) * 9, 3, .8, 0, 5, 'pale', { rot: gateA + PI / 2, taper: .1 });
  sc.decal([x + Math.cos(gateA) * 9.41, 3.4, z + Math.sin(gateA) * 9.41], Math.cos(gateA), Math.sin(gateA), 2.2, 1.6, 'd');
  // steps and a fallen column in front
  for (let k = 0; k < 4; k++) sc.box(x + Math.cos(gateA) * (23 + k * 1.4), z + Math.sin(gateA) * (23 + k * 1.4), 12 - k, 1.4, -.6, .9 - k * .2, 'r1', { rot: gateA + PI / 2, buried: true, line: .8 });
  for (let k = 0; k < 4; k++) { const c = [x + Math.cos(gateA + .35) * 30 + k * 1.2, .8, z + Math.sin(gateA + .35) * 30 - k * 1.7]; obox(sc, c, 1.6, 1.6, 1.15, [.95, 0, 0], k % 2 ? 'r0' : 'pale', { line: .9 }); }
}
function academy(sc, night) { // 书院: 70m hollowed pillar with windows, balconies, walkway
  const [x, z] = POS.acad;
  const p = sc.pillar(x, z, 11, 70, { seed: 23, sides: 12, bands: 14, taper: .28, erosion: .14 });
  for (let lv = 0; lv < 6; lv++) {
    const y = 10 + lv * 9.5, rr = 11 * (1 - .28 * y / 70) * 1.02;
    for (let k = 0; k < 5; k++) { const a = -0.2 + lv * .55 + k * .42, nx = Math.cos(a), nz = Math.sin(a); const lit = night ? ((lv * 5 + k) % 3 !== 0) : false; sc.decal([x + nx * rr, y, z + nz * rr], nx, nz, 1.3, 2.4, lit ? 'lamp' : 'd', lit ? { glow: true } : {}); }
    // walkway ring segment
    const a0 = lv * 1.1, segs = 7; for (let k = 0; k < segs; k++) { const a = a0 + k * .3, ca = Math.cos(a), sa = Math.sin(a); sc.box(x + ca * (rr + 1.2), z + sa * (rr + 1.2), 2.3, 1.6, y - 2.4, .3, WOOD, { rot: a + PI / 2, line: .7 }); sc.box(x + ca * (rr + 1.9), z + sa * (rr + 1.9), .12, .12, y - 2.4, 1.1, 'd', { line: .5 }); }
    if (lv % 2 === 0) { const a = a0 + 1.0; sc.box(x + Math.cos(a) * (rr + 2.4), z + Math.sin(a) * (rr + 2.4), 3.2, 3.2, y - 3, .5, WOODD, { rot: a }); sc.box(x + Math.cos(a) * (rr + 3.6), z + Math.sin(a) * (rr + 3.6), .2, 3, y - 2.5, 1.2, 'd', { rot: a, line: .6 }); }
  }
  // crown: small reading pavilion
  sc.prism(x, z, p.rTop + .5, 70, .6, 12, 'pale'); for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; sc.box(x + Math.cos(a) * 3.5, z + Math.sin(a) * 3.5, .4, .4, 70.6, 3.5, 'r2', { line: .7 }); }
  sc.cone(x, z, 74, 5, 3.2, 6, 'a', { line: 1 }); if (night) sc.prism(x, z, 2.2, 70.6, 2.6, 6, 'lamp', { glow: true });
  // rope bridge to a smaller satellite stack
  sc.pillar(x + 26, z + 10, 5, 38, { seed: 29, sides: 9, bands: 7, taper: .2 });
  rope(sc, [x + 8, 38, z + 3], [x + 23, 37.5, z + 9], 2.2, 10, { w: 1.1 }); rope(sc, [x + 8, 40, z + 3], [x + 23, 39.5, z + 9], 2.2, 10, { w: .7 });
}
function lighthouse(sc) { // 观潮塔 on a ruined sea wall
  const [x, z] = POS.tide;
  brokenWall(sc, x - 4, z + 8, 40, .5, 41, 'r1'); brokenWall(sc, x + 14, z - 8, 28, -.8, 42, 'r0');
  sc.box(x, z, 14, 14, 0, 6, 'r2', { rot: .3, taper: .05 });
  block(sc, x - 11, z + 4, 7, 5, 0, 5, 'pale', { rot: .3, fac: { floors: 1, pitch: 2.2 }, cornice: 'r0' }); sc.prism(x - 11, z + 4, 4.6, 5.7, 2.4, 4, 'a', { rot: .3 + PI / 4, taper: 1 });
  for (let k = 0; k < 6; k++) sc.box(x - 4 + k * .2, z + 9 - k * .9, 3, 1, 0, .5 + k * .95, 'r1', { rot: .3, line: .7 });
  const secs = [[5.2, 12, 'pale'], [4.6, 12, 'r0'], [4.0, 9, 'pale']]; let y = 6;
  secs.forEach(([r, h, col], i) => { sc.prism(x, z, r, y, h, 10, col, { taper: .06 }); sc.prism(x, z, r + .6, y + h, .6, 10, 'd', { line: .8 }); for (let k = 0; k < 3; k++) { const f = (3 + k + i * 2) % 10, a = (f + .5) / 10 * PI * 2, rr = r * (1 - .06 * .55) * Math.cos(PI / 10); sc.decal([x + Math.cos(a) * rr, y + h * .55, z + Math.sin(a) * rr], Math.cos(a), Math.sin(a), .8, 1.8, 'd'); } y += h + .6; });
  sc.prism(x, z, 4.8, y, .4, 14, 'd'); for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; sc.box(x + Math.cos(a) * 4.6, z + Math.sin(a) * 4.6, .12, .12, y + .4, 1, 'd', { line: .5 }); }
  sc.prism(x, z, 2.8, y + .4, 3.6, 8, 'lamp', { glow: true, line: 1 }); sc.cone(x, z, y + 4, 3.3, 2.6, 8, 'a');
  sc.box(x, z, .15, .15, y + 6.6, 2, 'd', { line: .5 });
}
function clocktower(sc) { // 宏观钟楼
  const [x, z] = POS.clock;
  sc.box(x, z, 16, 16, 0, 2, 'r2'); sc.box(x, z, 13, 13, 2, 1.2, 'pale');
  block(sc, x, z, 11, 11, 3.2, 30, 'r0', { fac: { floors: 6, pitch: 2.6, f0: 0 } });
  [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(([a, b]) => sc.box(x + a * 5.4, z + b * 5.4, 1.6, 1.6, 3.2, 30.7, 'r1', { line: 1 }));
  for (let k = 1; k < 3; k++) sc.box(x, z, 11.8, 11.8, 3.2 + k * 10, .5, 'pale', { line: .8 });
  sc.box(x, z, 12.4, 12.4, 33.9, 9, 'r1');
  sc.box(x, z, 13.6, 13.6, 42.9, 1, 'pale');
  [[0, 1], [1, 0], [0, -1], [-1, 0]].forEach(([nx, nz]) => {
    const cx = x + nx * 6.25, cz = z + nz * 6.25, cy = 38.4;
    const ring = n => Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2; return [cx + nx * .05 + (-nz) * Math.cos(a) * 4.2, cy + Math.sin(a) * 4.2, cz + nz * .05 + nx * Math.cos(a) * 4.2]; });
    sc.polys.push({ v: ring(24), col: 'paper', n: [nx, 0, nz], cull: true, decal: true, noShadow: true, line: 1.2 });
    for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; sc.line([[cx + nx * .2 + (-nz) * Math.cos(a) * 3.4, cy + Math.sin(a) * 3.4, cz + nz * .2 + nx * Math.cos(a) * 3.4], [cx + nx * .2 + (-nz) * Math.cos(a) * 3.9, cy + Math.sin(a) * 3.9, cz + nz * .2 + nx * Math.cos(a) * 3.9]], { w: 1.2 }); }
    sc.line([[cx + nx * .3, cy, cz + nz * .3], [cx + nx * .3 + (-nz) * 1.2, cy + 2.4, cz + nz * .3 + nx * 1.2]], { w: 2.2 });
    sc.line([[cx + nx * .3, cy, cz + nz * .3], [cx + nx * .3 + (-nz) * 3, cy - .6, cz + nz * .3 + nx * 3]], { w: 1.4 });
  });
  for (let i = 0; i < 4; i++) { const dx = i % 2 ? 4.5 : -4.5, dz = i < 2 ? 4.5 : -4.5; sc.box(x + dx, z + dz, .8, .8, 43.9, 4, 'r2'); }
  sc.dome(x, z, 47.9, 6.5, 'a', { n: 12, m: 3, ry: 4 }); sc.box(x, z, .3, .3, 51.9, 3, 'd');
  sc.cone(x, z, 44.6, 1.4, 2, 8, BRASS, { line: .8 });
  // sundial forecourt
  brokenWall(sc, x + 8, z + 22, 18, .2, 51); sc.prism(x - 9, z + 18, 2.4, 0, .6, 12, 'pale'); sc.card([[x - 9, .6, z + 18], [x - 9, 2.6, z + 18], [x - 7.4, .6, z + 18.6]], 'd', { line: .8 });
}
function wreck(sc, night) { // 量化工坊: half-buried machine hull, one end raised 30m
  const [x, z] = POS.quant, yaw = .5, R = rng(77);
  const pitch = .42;
  for (let i = 0; i < 9; i++) { const t = i * 6.5, cy = -3 + Math.sin(pitch) * t, cx = x + Math.cos(yaw) * t * Math.cos(pitch), cz = z + Math.sin(yaw) * t * Math.cos(pitch); obox(sc, [cx, cy, cz], 6.6, 9 - i * .45, 10 - i * .5, [yaw, 0, pitch], i === 4 ? 'metald' : 'metal', { buried: true, line: 1.1, taper: .04 }); }
  sc.box(x + Math.cos(yaw) * 44, z + Math.sin(yaw) * 44, .3, .3, 24, 10, 'd', { line: .7 }); sc.line([[x + Math.cos(yaw) * 44, 34, z + Math.sin(yaw) * 44], [x + Math.cos(yaw) * 30, 2, z + Math.sin(yaw) * 30 + 12]], { w: .6 });
  // fins & ribs
  for (let i = 1; i < 8; i += 2) { const t = i * 6.5, hh = (9 - i * .45) / 2, ux = -Math.sin(pitch) * Math.cos(yaw), uy = Math.cos(pitch), uz = -Math.sin(pitch) * Math.sin(yaw), cy = -3 + Math.sin(pitch) * t + uy * (hh - .6), cx = x + Math.cos(yaw) * t * Math.cos(pitch) + ux * (hh - .6), cz = z + Math.sin(yaw) * t * Math.cos(pitch) + uz * (hh - .6); obox(sc, [cx, cy, cz], 1.2, 2.4, 10.8 - i * .5, [yaw, 0, pitch], 'd', { line: .8, buried: true }); }
  // portholes glowing cyan
  for (let i = 0; i < 6; i++) { const t = 4 + i * 7, cy = -3 + Math.sin(pitch) * t + 1, cx = x + Math.cos(yaw) * t * Math.cos(pitch) - Math.sin(yaw) * 5.05, cz = z + Math.sin(yaw) * t * Math.cos(pitch) + Math.cos(yaw) * 5.05; sc.decal([cx, cy, cz], -Math.sin(yaw), Math.cos(yaw), 1.3, 1.3, night ? 'holo' : 'd', night ? { glow: true } : {}); }
  // opening at the low end
  sc.decal([x - Math.sin(yaw) * 5.1 + 2, 2.6, z + Math.cos(yaw) * 5.1], -Math.sin(yaw), Math.cos(yaw), 4, 4.5, night ? 'holo' : 'd', night ? { glow: true } : {});
  for (let i = 0; i < 12; i++) obox(sc, [x - 6 + R() * 20, .2, z + 4 + R() * 14], 1 + R() * 3, .5, 1 + R() * 2, [R() * 3, R() * .6, R() * .5], 'metald', { line: .7 });
  sc.box(x + 16, z - 6, .3, .3, 0, 14, 'd', { line: .7 }); rope(sc, [x + 16, 14, z - 6], [x + 22, 16, z + 4], 1, 6);
}
function arcade(sc) { // 创投街: two arcades with awnings, tall gate at the end
  const [x, z] = POS.vc;
  for (let side = -1; side <= 1; side += 2) {
    for (let i = 0; i < 6; i++) {
      const az = z + 22 - i * 7, ax = x + side * 7;
      arch(sc, ax, az, PI / 2, 4, 9, { col: i % 2 ? 'r0' : 'r1', pw: 1.2, dp: 2, key: 'r2' });
      const c = CLOTH[(i + (side > 0 ? 2 : 0)) % CLOTH.length];
      sc.card([[ax - side * 1, 7, az - 3], [ax - side * 1, 7, az + 3], [ax - side * 4.5, 5, az + 3], [ax - side * 4.5, 5, az - 3]], c, { line: .9 });
      sc.crate(ax - side * 3, az + 1, 1, .2 * i); if (i % 2) sc.crate(ax - side * 3.5, az - 1.4, .8, .7);
    }
    sc.box(x + side * 9.5, z + 4, 3, 44, 0, 9, 'r2', { line: 1 });
    sc.box(x + side * 9.5, z + 4, 3.8, 44.8, 9, .6, 'pale', { line: .9 });
    for (let k = 0; k < 11; k++) sc.box(x + side * 9.5, z - 17 + k * 4.2, 3.4, 1.6, 9.6, 1.1, 'r1', { line: .7 });
    facade(sc, x + side * 9.5, z + 4, 3, 44, .5, 8, 0, { floors: 2, pitch: 3.2 });
  }
  arch(sc, x, z - 24, 0, 8, 22, { col: 'r1', pw: 3, dp: 4, key: 'a', crest: true });
  sc.box(x - 8, z - 24, 3, 3, 0, 26, 'r0', { taper: .2 }); sc.box(x + 8, z - 24, 3, 3, 0, 26, 'r0', { taper: .2 });
  sc.cone(x - 8, z - 24, 26, 1.6, 3, 4, 'a'); sc.cone(x + 8, z - 24, 26, 1.6, 3, 4, 'a');
  bunting(sc, [x - 6, 10, z + 15], [x + 6, 10, z + 15], 1.4, CLOTH); bunting(sc, [x - 6, 10, z], [x + 6, 10, z], 1.4, CLOTH);
  for (let i = 0; i < 4; i++) sc.figure(x - 2 + i * 1.6, z + 6 - i * 5, i, { cloak: i % 2 ? 'r1' : 'a' });
}
function oasis(sc) {
  sc.disc(0, 0, 16, 'water', { n: 22, wob: .12, order: 4, edge: true });
  sc.disc(0, 0, 21, 'leaf', { n: 22, wob: .1, order: 3 });
  const pal = [[-14, -6, 11], [-9, 12, 9], [12, 9, 12], [15, -8, 8], [3, -17, 10], [-17, 4, 7], [6, 17, 8]]; pal.forEach(([a, b, h], i) => sc.palm(a, b, h, { seed: i + 3 }));
  for (let i = 0; i < 10; i++) { const a = i * .63; sc.shrub(Math.cos(a) * 19, Math.sin(a) * 19, .9 + (i % 3) * .4); }
  // well and canopy
  sc.prism(3, -2, 1.6, 0, 1, 10, 'pale'); sc.box(3, -2, .2, .2, 1, 2.6, 'd'); sc.card([[0, 3.8, -5], [6, 3.8, -5], [6.5, 3.2, 1], [-.5, 3.2, 1]], 'w', { line: .9 });
  sc.box(0, -5, .2, .2, 0, 3.8, 'd'); sc.box(6, -5, .2, .2, 0, 3.8, 'd'); sc.box(6.5, 1, .2, .2, 0, 3.2, 'd'); sc.box(-.5, 1, .2, .2, 0, 3.2, 'd');
}
/* ---------- weathered rock forms (each call varies shape, palette and proportions by seed) ---------- */
const ROCK_PATS = [['r0', 'r1', 'r0', 'r2', 'r1', 'pale'], ['r1', 'pale', 'r1', 'r0'], ['r2', 'r0', 'r1', 'r0', 'pale', 'r0'], ['pale', 'r1', 'r1', 'r2'], ['r0', 'r0', 'r2', 'pale']];
function rockForm(sc, x, z, s, type, seed) {
  const R = rng(seed), pat = ROCK_PATS[Math.floor(R() * ROCK_PATS.length)], rot = R() * PI * 2, base = { seed, pat, rot, line: 1, topCol: R() < .5 ? 'r1' : 'pale' };
  const pil = (px, pz, r, h, o) => sc.pillar(px, pz, r, h, Object.assign({}, base, { sides: 7 + Math.floor(R() * 6), bands: Math.max(3, Math.round(h / (4 + R() * 4))), seed: seed + Math.floor(R() * 999) }, o));
  if (type === 'spire') { const h = (26 + R() * 30) * s; pil(x, z, (3.5 + R() * 3) * s, h, { taper: .3 + R() * .2, erosion: .12 + R() * .06 }); }
  else if (type === 'hoodoo') { const n = 1 + Math.floor(R() * 3); for (let k = 0; k < n; k++) { const a = R() * PI * 2, d = k ? 4 + R() * 5 : 0, px = x + Math.cos(a) * d * s, pz = z + Math.sin(a) * d * s, r = (2 + R() * 1.6) * s, h = (9 + R() * 14) * s; pil(px, pz, r, h, { taper: -.05 + R() * .15, erosion: .1 }); if (R() < .5) pil(px, pz, r * (1.2 + R() * .5), (1.6 + R() * 1.5) * s, { y0: h, taper: .35, bands: 2, sides: 6 + Math.floor(R() * 3), topCol: 'r2' }); } }
  else if (type === 'butte') { const r = (12 + R() * 14) * s, h = (10 + R() * 16) * s; pil(x, z, r, h, { taper: .08 + R() * .12, erosion: .05, sides: 9 + Math.floor(R() * 4) }); if (R() < .6) pil(x + r * .4, z - r * .2, r * .45, h * .45, { y0: h, taper: .3, bands: 3 }); }
  else if (type === 'fin') { const n = 2 + Math.floor(R() * 2); for (let k = 0; k < n; k++) { const L = (16 + R() * 18) * s, H = (12 + R() * 16) * s, t = (3 + R() * 2.5) * s, off = (k - (n - 1) / 2) * t * 1.4; obox(sc, [x - Math.sin(rot) * off, H / 2 - 3 * s, z + Math.cos(rot) * off], L, H, t, [rot, 0, (R() - .5) * .3], pat[k % pat.length], { taper: .25 + R() * .2, line: 1, rock: 1, buried: true }); } }
  else if (type === 'balanced') { const h = (8 + R() * 10) * s, r = (2.5 + R() * 2) * s; pil(x, z, r, h, { taper: .35 + R() * .2, erosion: .08 }); sc.dome(x + (R() - .5) * r, z + (R() - .5) * r, h - .4 * s, r * (1.6 + R() * .6), R() < .5 ? 'r1' : 'r0', { n: 7, m: 3, ry: r * (1.1 + R() * .5), line: 1, rock: 1 }); }
  else if (type === 'stack') { let y = 0; const n = 3 + Math.floor(R() * 3); for (let k = 0; k < n; k++) { const w = (9 - k * 1.4 + R() * 3) * s, h = (2.5 + R() * 3) * s; obox(sc, [x + (R() - .5) * 2 * s, y + h / 2, z + (R() - .5) * 2 * s], w, h, w * (.6 + R() * .4), [rot + (R() - .5) * .8, (R() - .5) * .12, (R() - .5) * .12], pat[k % pat.length], { line: 1, rock: 1 }); y += h * .92; } }
  else { A.boulders(sc, x, z, (5 + R() * 5) * s, seed); }
}
function rockField(sc) {
  const R = rng(271), out = [], sea = (x, z) => z > -440 && z < 240 && x > 140 + (z > 0 ? z * .3 : 0);
  const segD = (x, z, px, pz) => { const L2 = px * px + pz * pz, t = Math.max(0, Math.min(1, (x * px + z * pz) / L2)); return Math.hypot(x - px * t, z - pz * t); };
  const busy = (x, z, gap, rad) => Object.values(POS).some(([px, pz]) => Math.hypot(px - x, pz - z) < 70 + rad || segD(x, z, px, pz) < 14 + rad) || Math.hypot(x + 260, z - 8) < 45 + rad || out.some(([ox, oz, r]) => Math.hypot(ox - x, oz - z) < r + gap);
  // the farther from the plazas, the sparser: acceptance falls off smoothly and stops near 430 m
  const TYPES = [['spire', 3], ['hoodoo', 2], ['butte', 2], ['fin', 2], ['balanced', 2], ['stack', 2], ['boulders', 3]], TW = TYPES.reduce((a, t) => a + t[1], 0);
  for (let tries = 0; tries < 900 && out.length < 46; tries++) {
    const a = R() * PI * 2, d = 95 + Math.sqrt(R()) * 290, x = Math.cos(a) * d, z = Math.sin(a) * d;
    const keep = Math.exp(-Math.pow((d - 95) / 170, 2));
    if (R() > keep || sea(x, z)) continue;
    let w = R() * TW, type = 'boulders'; for (const [t, k] of TYPES) { if ((w -= k) < 0) { type = t; break; } }
    const s = .75 + R() * .5 + (d > 260 ? .25 : 0), rad = (type === 'butte' ? 26 : type === 'fin' ? 22 : 12) * s;
    if (busy(x, z, rad + 18, rad) || sea(x + rad + 12, z)) continue;
    out.push([x, z, rad]); rockForm(sc, x, z, s, type, 500 + tries);
  }
  // a few low dune swells out where the rocks end, then nothing but sand to the horizon
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + R() * .4, d = 470 + R() * 160, x = Math.cos(a) * d, z = Math.sin(a) * d; if (sea(x, z) || x > 300) continue; dune(sc, x, z, 70 + R() * 60, 34 + R() * 20, 7 + R() * 7, R() * 3, 'haze1'); }
  return out;
}
function farField(sc) {
  // rib fossil arcade (NW)
  for (let k = 0; k < 7; k++) { const bx = -270 + k * 14, bz = -190 + k * 6, h = 34 - Math.abs(k - 3) * 4; for (let i = 0; i < 9; i++) { const a = i / 9 * PI * .9 + .05, a2 = (i + 1) / 9 * PI * .9 + .05; const p0 = [bx + Math.cos(a) * 16, Math.sin(a) * h, bz], p1 = [bx + Math.cos(a2) * 16, Math.sin(a2) * h, bz]; obox(sc, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, bz], 2.2 - i * .12, Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) + .3, 2.2, [0, 0, Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) - PI / 2], 'pale', { line: 1 }); } }
  obox(sc, [-230, 3, -170], 90, 4, 5, [-.42, 0, 0], 'pale', { line: 1 });
  // fallen lattice tower (NE)
  const fx = 240, fz = -220, fyaw = 2.4; for (let i = 0; i < 10; i++) { const t = i * 9; obox(sc, [fx + Math.cos(fyaw) * t, 4 + Math.sin(i) * .5 + (i > 6 ? (i - 6) * 3 : 0), fz + Math.sin(fyaw) * t], 8.2, 8 - i * .4, 7.8, [fyaw, 0, i > 6 ? .3 : 0], i % 2 ? 'metal' : 'metald', { line: 1.1, buried: true }); }
  sc.dome(fx - 6, fz + 8, 0, 9, 'metald', { n: 8, m: 3 });
  // weathered rocks: varied forms, scattered, thinning out with distance until only open desert remains
  rockField(sc);
  // natural rock arch (SW)
  sc.pillar(-275, 0, 8, 40, { seed: 301, sides: 8 }); sc.pillar(-245, 16, 7, 36, { seed: 302, sides: 8 }); obox(sc, [-260, 40, 8], 40, 7, 9, [-.5, 0, .05], 'r1', { line: 1 });
}
function ground(sc) {
  sc.ground([[-900, -900], [900, -900], [900, 900], [-900, 900]], 'gb', { order: 0 });
  [[240, 'haze1', .4], [340, 'haze2', .45]].forEach(([r0, col, o]) => { for (let i = 0; i < 32; i++) { const a = i / 32 * PI * 2, b = (i + 1) / 32 * PI * 2; sc.ground([[Math.cos(a) * r0, Math.sin(a) * r0], [Math.cos(a) * 1400, Math.sin(a) * 1400], [Math.cos(b) * 1400, Math.sin(b) * 1400], [Math.cos(b) * r0, Math.sin(b) * r0]], col, { order: o, nofog: true }); } });
  // banded sand: broad flat stripes of rock tones
  const R = rng(13); for (let i = 0; i < 26; i++) { const cx = -340 + R() * 680, cz = -340 + R() * 680, len = 60 + R() * 140, th = 3 + R() * 7, a = -.35 + R() * .3; const pts = []; for (let k = 0; k <= 10; k++) { const t = (k / 10 - .5) * len; pts.push([cx + Math.cos(a) * t - Math.sin(a) * (Math.sin(k * .8 + i) * 5 + th * Math.sin(k / 10 * PI)), cz + Math.sin(a) * t + Math.cos(a) * (Math.sin(k * .8 + i) * 5 + th * Math.sin(k / 10 * PI))]); } for (let k = 9; k >= 1; k--) { const t = (k / 10 - .5) * len; pts.push([cx + Math.cos(a) * t - Math.sin(a) * (Math.sin(k * .8 + i) * 5 - th * Math.sin(k / 10 * PI)), cz + Math.sin(a) * t + Math.cos(a) * (Math.sin(k * .8 + i) * 5 - th * Math.sin(k / 10 * PI))]); } sc.ground(pts, i % 3 ? 'r0' : (i % 2 ? 'pale' : 'r1'), { order: 1 }); }
  // trodden paths between landmarks (paler)
  Object.values(POS).forEach(([x, z], i) => { const L = Math.hypot(x, z), nx = -z / L * 2.2, nz = x / L * 2.2; sc.ground([[nx * 4, nz * 4], [-nx * 4, -nz * 4], [x - nx, z - nz], [x + nx, z + nz]], 'pale', { order: 2 }); });
  // plazas at each landmark
  [POS.news, POS.exch, POS.home, POS.acad, POS.clock, POS.vc].forEach(([x, z], i) => sc.disc(x, z + (i === 0 ? 20 : 0), i === 0 ? 14 : 28, 'r0', { n: 16, wob: .08, order: 2 }));
  sc.disc(0, 0, 36, 'r0', { n: 20, wob: .06, order: 2 });
  const coast = []; for (let i = 0; i <= 16; i++) { const zz = -420 + i * 40; coast.push([170 + Math.sin(i * 1.3) * 14 + (zz > 0 ? zz * .3 : 0), zz]); }
  sc.ground(coast.concat([[1400, 220], [1400, -420]]), 'water', { order: 3, nofog: false });
  sc.ground(coast.map(([a, b]) => [a - 6, b]).concat(coast.slice().reverse()), 'pale', { order: 3.5 });
  sc.marks(-260, -260, 260, 260, 2600);
  sc.marks(-60, -40, 60, 80, 900);
  // dunes scattered
  [[-110, -10, 40, 14, 11, .4], [40, -120, 50, 16, 13, 2], [110, -20, 30, 12, 8, 1], [-30, 170, 50, 15, 12, .2], [190, 150, 44, 14, 11, 2.4], [-160, -120, 38, 14, 12, .9], [200, -60, 40, 14, 12, 1.4]].forEach(d => dune(sc, ...d));
}
function props(sc) {
  brokenWall(sc, 30, -30, 14, .4, 61); brokenWall(sc, -36, -20, 10, -.8, 62); brokenWall(sc, -30, 85, 12, .3, 63); brokenWall(sc, 60, -70, 16, 1.1, 64);
  rubble(sc, 20, -45, 8, 5, 71); rubble(sc, -40, 10, 6, 4, 72); rubble(sc, 40, 80, 7, 5, 73);
  const R = rng(81); for (let i = 0; i < 40; i++) { const a = R() * PI * 2, d = 25 + R() * 150; const x = Math.cos(a) * d, z = Math.sin(a) * d; if (Object.values(POS).some(([px, pz]) => Math.hypot(px - x, pz - z) < 22)) continue; if (R() < .55) sc.agave(x, z, 1 + R() * 1.4); else sc.shrub(x, z, .8 + R() * 1.2); }
  for (let i = 0; i < 4; i++) lamp(sc, -26 + i * 15, 24 - i * 2, 4);
  [[12, -36, .7], [-20, 30, 2.2], [-24, -44, 1.4]].forEach(([x, z, r]) => sc.sled(x, z, r));
  [[4, -30, 0, 'a'], [8, -26, 1.6, 'r1'], [-16, 22, 2, 'a'], [44, 46, .5, 'w'], [-52, -30, 3, 'a']].forEach(([x, z, f, c]) => sc.figure(x, z, f, { cloak: c }));
  for (let i = 0; i < 8; i++) sc.crate(24 + (i % 3) * 1.3, -16 + Math.floor(i / 3) * 1.4, 1.1, i * .4);
  // standing stones guiding to landmarks
  for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; if (Math.sin(a) < -.3) continue; sc.box(Math.cos(a) * 40, Math.sin(a) * 40, 1.4, 1, 0, 4 + (i % 3) * 1.5, i % 2 ? 'r1' : 'pale', { rot: a, taper: .2 }); }
}
/* ---------- environment asset generators (manifest classes; each takes a seed for its variant) ---------- */
const A = {
  cactus(sc, x, z, h, seed) { const R = rng(seed); sc.prism(x, z, .45, 0, h, 7, 'leaf', { line: .8 }); sc.dome(x, z, h, .45, 'leaf', { n: 7, m: 2, line: .6 }); const arms = 1 + Math.floor(R() * 2); for (let k = 0; k < arms; k++) { const a = R() * PI * 2, y = h * (.35 + R() * .3), L = .9 + R() * .6, ax = x + Math.cos(a) * L, az = z + Math.sin(a) * L; obox(sc, [(x + ax) / 2, y, (z + az) / 2], L, .55, .55, [-a, 0, 0], 'leaf', { line: .6 }); const ah = 1 + R() * 1.4; sc.prism(ax, az, .32, y - .2, ah, 6, 'leaf', { line: .6 }); sc.dome(ax, az, y - .2 + ah, .32, 'leaf', { n: 6, m: 2, line: .5 }); } },
  tuft(sc, x, z, s, seed) { const R = rng(seed); for (let i = 0; i < 6; i++) { const a = R() * PI * 2, L = s * (.5 + R() * .6); sc.card([[x - .05, 0, z], [x + .05, 0, z], [x + Math.cos(a) * L * .4, L, z + Math.sin(a) * L * .4]], R() < .5 ? 'leaf' : 'r1', { line: .4, noShadow: true }); } },
  barrel(sc, x, z, s = 1, col = WOOD) { sc.prism(x, z, .45 * s, 0, 1.2 * s, 9, col, { line: .7 }); [.18, .95].forEach(y => sc.prism(x, z, .47 * s, y * s, .1 * s, 9, 'd', { line: .4 })); },
  jar(sc, x, z, s = 1, col = 'r0') { sc.dome(x, z, .15 * s, .55 * s, col, { n: 8, m: 3, ry: .9 * s, line: .7 }); sc.prism(x, z, .55 * s, 0, .18 * s, 8, col, { line: .5, taper: .2 }); sc.prism(x, z, .22 * s, .95 * s, .35 * s, 7, col, { line: .6, taper: -.3 }); },
  stall(sc, x, z, rot, seed) { const R = rng(seed), c = Math.cos(rot), s = Math.sin(rot), P = (dx, dz) => [x + dx * c - dz * s, z + dx * s + dz * c], col = CLOTH[Math.floor(R() * CLOTH.length)];
    sc.box(x, z, 3.4, 1.4, 0, .95, WOOD, { rot, line: .8 }); [[-1.8, -.9], [1.8, -.9], [-1.8, 1.4], [1.8, 1.4]].forEach(([a, b]) => { const p = P(a, b); sc.box(p[0], p[1], .14, .14, 0, b > 0 ? 2.4 : 2.9, 'd', { line: .5 }); });
    const q = [P(-2, -1.1), P(2, -1.1), P(2, 1.6), P(-2, 1.6)]; sc.card([[q[0][0], 3, q[0][1]], [q[1][0], 3, q[1][1]], [q[2][0], 2.4, q[2][1]], [q[3][0], 2.4, q[3][1]]], col, { line: .8 });
    for (let k = 0; k < 4; k++) { const p = P(-1.2 + k * .8, -.1); if (R() < .5) A.jar(sc, p[0], p[1], .5, ['r0', 'pale', 'a', 'w'][k]); else sc.box(p[0], p[1], .5, .5, .95, .35 + R() * .3, ['lamp', 'leaf', 'pale', 'r1'][k], { rot, line: .5 }); } },
  cart(sc, x, z, rot) { const c = Math.cos(rot), s = Math.sin(rot); sc.box(x, z, 3, 1.6, .7, .7, WOOD, { rot, line: .8 }); [-1, 1].forEach(k => { const wx = x - s * k * .95, wz = z + c * k * .95, pts = Array.from({ length: 10 }, (_, i) => { const a = i / 10 * PI * 2; return [wx + c * Math.cos(a) * .7, .7 + Math.sin(a) * .7, wz + s * Math.cos(a) * .7]; }); sc.card(pts, WOODD, { line: .8 }); }); sc.line([[x + c * 1.5, 1, z + s * 1.5], [x + c * 3.2, .4, z + s * 3.2]], { w: 1.2 }); A.barrel(sc, x - c * .6, z - s * .6, .6); sc.box(x + c * .6, z + s * .6, .7, .7, 1.4, .6, 'r2', { rot, line: .6 }); },
  fence(sc, x, z, len, rot, seed) { const R = rng(seed), c = Math.cos(rot), s = Math.sin(rot), n = Math.ceil(len / 2.4); for (let i = 0; i <= n; i++) { const t = (i / n - .5) * len; if (R() < .12) continue; sc.box(x + c * t, z + s * t, .2, .2, 0, 1.3 + R() * .3, WOODD, { line: .5 }); } [.55, 1.1].forEach(y => sc.line([[x - c * len / 2, y, z - s * len / 2], [x + c * len / 2, y + (R() - .5) * .2, z + s * len / 2]], { w: .9 })); },
  signpost(sc, x, z, dirs) { sc.box(x, z, .22, .22, 0, 3.6, WOODD, { line: .6 }); dirs.forEach(([a, col], i) => { const c = Math.cos(a), s = Math.sin(a), y = 3.1 - i * .55; sc.card([[x, y, z], [x + c * 1.6, y, z + s * 1.6], [x + c * 1.9, y - .2, z + s * 1.9], [x + c * 1.6, y - .4, z + s * 1.6], [x, y - .4, z]], col, { line: .6 }); }); sc.cone(x, z, 3.6, .25, .35, 5, 'a', { line: .5 }); },
  flagpole(sc, x, z, h, col, seed) { const R = rng(seed); sc.prism(x, z, .12, 0, h, 5, 'd', { line: .6 }); sc.prism(x, z, .45, 0, .5, 6, 'r2', { line: .6 }); const L = h * .32, a = R() * PI * 2, c = Math.cos(a), s = Math.sin(a); sc.card([[x, h - .1, z], [x + c * L, h - .5 + R() * .4, z + s * L], [x + c * L * .92, h - L * .55, z + s * L * .92], [x, h - L * .5, z]], col, { line: .7 }); sc.dome(x, z, h, .22, BRASS, { n: 6, m: 2, line: .4 }); },
  boulders(sc, x, z, r, seed) { const R = rng(seed), n = 3 + Math.floor(R() * 4); for (let i = 0; i < n; i++) { const a = R() * PI * 2, d = R() * r, s = .8 + R() * 2; sc.dome(x + Math.cos(a) * d, z + Math.sin(a) * d, -.2, s, R() < .5 ? 'r1' : 'r2', { n: 6 + Math.floor(R() * 3), m: 2, ry: s * (.5 + R() * .4), line: .8, rock: 1 }); } },
  column(sc, x, z, h, seed, fallen) { const R = rng(seed); if (fallen) { const a = R() * PI; for (let k = 0; k < 3; k++) { const t = k * 2.3; obox(sc, [x + Math.cos(a) * t, .8, z + Math.sin(a) * t], 2.1, 1.6, 1.6, [a, 0, 0], k % 2 ? 'pale' : 'r0', { line: .8 }); } return; } sc.box(x, z, 2.2, 2.2, 0, .6, 'r2', { line: .8 }); sc.prism(x, z, .8, .6, h, 10, 'pale', { line: .9 }); sc.box(x, z, 2, 2, h + .6, .6, 'r0', { line: .8 }); if (R() < .6) sc.box(x, z, 2.6, 2.6, h + 1.2, .4, 'pale', { rot: R(), line: .7 }); },
  sail(sc, x, z, rot, col) { const c = Math.cos(rot), s = Math.sin(rot), P = (a, b, y) => [x + a * c - b * s, y, z + a * s + b * c]; [[-3, -2, 3.4], [3, -2, 2.6], [3, 2, 3.2], [-3, 2, 2.4]].forEach(([a, b, y]) => { const p = P(a, b, 0); sc.box(p[0], p[2], .14, .14, 0, y, 'd', { line: .5 }); }); sc.card([P(-3, -2, 3.4), P(3, -2, 2.6), P(3, 2, 3.2), P(-3, 2, 2.4)], col, { line: .8 }); },
  lanterns(sc, a, b, sag) { const pts = rope(sc, a, b, sag, 8); for (let i = 1; i < pts.length - 1; i += 2) { const p = pts[i]; sc.prism(p[0], p[2], .22, p[1] - .6, .5, 6, 'lamp', { glow: true, line: .5, noShadow: true }); } },
  boat(sc, x, z, rot) { sc.box(x, z, 5, 1.6, .05, .7, WOOD, { rot, taper: .25, line: .8 }); const c = Math.cos(rot), s = Math.sin(rot); sc.box(x, z, .14, .14, .7, 4.5, 'd', { line: .5 }); sc.card([[x, 5, z], [x, 1.2, z], [x + c * 2.4, 1.2, z + s * 2.4]], 'paper', { line: .7 }); },
  bench(sc, x, z, rot) { sc.box(x, z, 2.6, .7, .45, .2, WOOD, { rot, line: .6 }); const c = Math.cos(rot), s = Math.sin(rot); [-1, 1].forEach(k => sc.box(x + c * k * 1.1, z + s * k * 1.1, .2, .6, 0, .45, 'd', { rot, line: .5 })); }
};
const TAKEN = [];
const pathD = (x, z) => Math.min(...Object.values(POS).map(([px, pz]) => { const L2 = px * px + pz * pz, t = Math.max(0, Math.min(1, (x * px + z * pz) / L2)); return Math.hypot(x - px * t, z - pz * t); }));
const clear = (x, z, r = 24, gap = 4) => !Object.values(POS).some(([px, pz]) => Math.hypot(px - x, pz - z) < r) && Math.hypot(x, z) > 40 && pathD(x, z) > 9 && !TAKEN.some(([tx, tz, tr]) => Math.hypot(tx - x, tz - z) < tr + gap);
const take = (x, z, r) => { TAKEN.push([x, z, r]); return true; };
/* ---------- dressing: plazas, paths and open desert get life and detail ---------- */
function dressing(sc, night) {
  TAKEN.length = 0;
  const R = rng(515);
  // market ring around the oasis plaza
  for (let i = 0; i < 9; i++) { const a = i / 9 * PI * 2 + .2; if (Math.abs(Math.sin(a) + .95) < .25) continue; A.stall(sc, Math.cos(a) * 30, Math.sin(a) * 30, a + PI / 2, 700 + i); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + .45, d = 26 + (i % 3) * 2; if (i % 3 === 0) A.barrel(sc, Math.cos(a) * d, Math.sin(a) * d, .9); else A.jar(sc, Math.cos(a) * d, Math.sin(a) * d, .8 + (i % 2) * .3, i % 2 ? 'r0' : 'pale'); }
  [[0, 34, PI / 2], [-30, -14, .4], [28, -18, -.4]].forEach(([x, z, r]) => A.bench(sc, x, z, r));
  A.lanterns(sc, [-14, 4, -6], [14, 4, -8], 1.2); A.lanterns(sc, [-12, 4, 10], [12, 4.2, 12], 1.2);
  // signposts at every path fork, flagpoles at plazas
  A.signpost(sc, 10, -22, [[-1.4, 'a'], [.2, 'pale'], [2.6, 'w']]); A.signpost(sc, -20, 18, [[2.4, 'a'], [-.6, 'pale']]); A.signpost(sc, 22, 20, [[.4, 'w'], [1.4, 'pale']]);
  Object.entries(POS).forEach(([k, [x, z]], i) => { const a = Math.atan2(-z, -x); for (let s = -1; s <= 1; s += 2) A.flagpole(sc, x + Math.cos(a + s * .5) * 26, z + Math.sin(a + s * .5) * 26, 7 + (i % 3), CLOTH[(i + (s > 0 ? 1 : 3)) % CLOTH.length], 900 + i * 2 + s); });
  // lamps and low fences along the paths
  Object.values(POS).forEach(([x, z], i) => { const L = Math.hypot(x, z); for (let t = 44; t < L - 26; t += 22) { const k = t / L, nx = -z / L, nz = x / L; lamp(sc, x * k + nx * 6, z * k + nz * 6, 3.6); if (i % 2) A.fence(sc, x * k - nx * 7, z * k - nz * 7, 9, Math.atan2(z, x), 30 + t); } });
  // shade sails & carts at the landmark plazas
  [[POS.exch, 1.2], [POS.news, .3], [POS.clock, 2.4], [POS.acad, 2.2]].forEach(([[x, z], r], i) => { const a = Math.atan2(-z, -x) + .9; take(x + Math.cos(a) * 30, z + Math.sin(a) * 30, 8); A.sail(sc, x + Math.cos(a) * 30, z + Math.sin(a) * 30, r, CLOTH[i]); A.cart(sc, x + Math.cos(a - .5) * 32, z + Math.sin(a - .5) * 32, r + .8); A.barrel(sc, x + Math.cos(a) * 27, z + Math.sin(a) * 27); });
  // ruined colonnade fragments, boulder fields, cacti and grass in the open desert
  [[-120, -20], [100, -40], [-40, 160], [60, 170], [-200, 30], [180, 60]].forEach(([x, z], i) => { take(x + 9, z + 1, 14); for (let k = 0; k < 4; k++) { const fallen = (k + i) % 3 === 0; A.column(sc, x + k * 6, z + (k % 2) * 2, 6 + (k * 3 + i) % 5, 40 + i * 5 + k, fallen); } });
  for (let i = 0; i < 26; i++) { const a = R() * PI * 2, d = 40 + Math.pow(R(), 1.6) * 220, x = Math.cos(a) * d, z = Math.sin(a) * d; const br = 5 + R() * 6; if (!clear(x, z, 30, br + 3)) continue; take(x, z, br); A.boulders(sc, x, z, br, 1000 + i); }
  for (let i = 0; i < 70; i++) { const a = R() * PI * 2, d = 30 + Math.pow(R(), 1.5) * 230, x = Math.cos(a) * d, z = Math.sin(a) * d; if (!clear(x, z, 24, 2)) continue; take(x, z, 1.5); if (R() < .35) A.cactus(sc, x, z, 2.5 + R() * 3, 1100 + i); else A.tuft(sc, x, z, .8 + R() * .6, 1200 + i); }
  // people on the plazas
  const looks = ['a', 'r1', 'w', 'leaf', 'r0'];
  [[6, 26], [-8, 28], [24, 8], [-26, -6], [POS.exch[0] - 26, POS.exch[1] + 12], [POS.news[0] + 6, POS.news[1] + 26], [POS.clock[0] - 8, POS.clock[1] - 20], [POS.acad[0] + 16, POS.acad[1] + 20], [POS.home[0] + 18, POS.home[1] - 8]].forEach(([x, z], i) => sc.figure(x, z, i * 1.3, { cloak: looks[i % looks.length] }));
}
/* ---------- extra landmark detail ---------- */
function details(sc, night) {
  // 晨报社: hanging banners from the ring platform, a press shed with a chimney, paper bales
  { const [x, z] = POS.news; [.3, 1.9, 3.5, 5.1].forEach((a, i) => { const c = Math.cos(a), s = Math.sin(a); sc.card([[x + c * 7.4, 45.3, z + s * 7.4], [x + c * 7.4 + s * 1.2, 45.3, z + s * 7.4 - c * 1.2], [x + c * 7.6 + s * 1.2, 39.5, z + s * 7.6 - c * 1.2], [x + c * 7.6 + s * .6, 38.6, z + s * 7.6 - c * .6], [x + c * 7.6, 39.5, z + s * 7.6]], i % 2 ? 'w' : 'a', { line: .7 }); });
    block(sc, x - 20, z + 10, 9, 6, 0, 5, 'r1', { rot: .4, fac: { floors: 1, pitch: 2.4 }, cornice: 'pale' }); sc.box(x - 18, z + 9, 6, 7, 5.7, 1.6, 'r0', { rot: .4, taper: .45 }); sc.prism(x - 22, z + 8, .6, 5.7, 5, 7, 'd', { line: .7 }); sc.prism(x - 22, z + 8, .85, 10.7, .5, 7, 'r2', { line: .6 });
    for (let i = 0; i < 7; i++) sc.box(x - 12 + (i % 3) * 1.4, z + 20 + Math.floor(i / 3) * 1.2, 1.2, .9, Math.floor(i / 3) * .6, .6, 'paper', { rot: .2 * i, line: .6 }); }
  // 交易所: braziers and banners at the gate, a frieze of coloured tablets
  { const [x, z] = POS.exch, g = Math.atan2(60 - z, 30 - x), gx = x + Math.cos(g) * 20, gz = z + Math.sin(g) * 20, tx = -Math.sin(g), tz = Math.cos(g);
    [-1, 1].forEach(k => { const bx = gx + Math.cos(g) * 5 + tx * k * 7, bz = gz + Math.sin(g) * 5 + tz * k * 7; sc.prism(bx, bz, .9, 0, 1.8, 7, 'r2', { taper: -.3, line: .8 }); sc.cone(bx, bz, 1.8, .9, 1.6, 6, 'w', { glow: true, line: .6 }); sc.cone(bx, bz, 1.8, .5, 1.1, 5, 'lamp', { glow: true, line: .4 }); const o = 2.05, cx = Math.cos(g) * o, cz = Math.sin(g) * o; sc.card([[gx + cx + tx * k * 3.4, 19.9, gz + cz + tz * k * 3.4], [gx + cx + tx * k * 4.7, 19.9, gz + cz + tz * k * 4.7], [gx + cx + tx * k * 4.7, 10, gz + cz + tz * k * 4.7], [gx + cx + tx * k * 4.05, 9, gz + cz + tz * k * 4.05], [gx + cx + tx * k * 3.4, 10, gz + cz + tz * k * 3.4]], k > 0 ? 'a' : 'w', { line: .8 }); });
    for (let i = 0; i < 7; i++) sc.decal([gx + tx * (i - 3) * 1.3 + Math.cos(g) * 2.1, 20.5, gz + tz * (i - 3) * 1.3 + Math.sin(g) * 2.1], Math.cos(g), Math.sin(g), 1, .8, TAG[i], { line: .4 }); }
  // 书院: prayer-flag ropes to the satellite stack, a stair at the base, lanterns
  { const [x, z] = POS.acad; bunting(sc, [x + 6, 52, z + 6], [x + 24, 36, z + 11], 3, CLOTH); bunting(sc, [x - 4, 30, z + 9], [x + 22, 20, z + 14], 2, CLOTH);
    for (let k = 0; k < 6; k++) sc.box(x + 4 + k * .2, z + 12.5 + k * 1.1, 4, 1.2, 0, 3.2 - k * .5, 'r1', { line: .7 }); A.lanterns(sc, [x - 10, 6, z + 10], [x + 10, 6, z + 14], 1); }
  // 观潮塔: a pier and boats on the water
  { const [x, z] = POS.tide; for (let i = 0; i < 9; i++) { sc.box(x + 30 + i * 4, z + 6, 4.2, 3, .6, .35, WOOD, { line: .6 }); sc.box(x + 30 + i * 4, z + 7.6, .3, .3, -1, 2.6, WOODD, { line: .5 }); } A.boat(sc, x + 50, z - 6, .4); A.boat(sc, x + 70, z + 18, 2.2); A.boat(sc, x + 95, z - 30, 1.1); }
  // 宏观钟楼: corner flagpoles and benches
  { const [x, z] = POS.clock; [[-9, -9], [9, -9], [-9, 9], [9, 9]].forEach(([a, b], i) => A.flagpole(sc, x + a, z + b, 9, CLOTH[i], 960 + i)); A.bench(sc, x - 6, z + 15, 0); A.bench(sc, x + 6, z + 15, 0); }
  // 量化工坊: workbench with glowing screens, cable reels, a crane
  { const [x, z] = POS.quant; sc.box(x - 8, z + 14, 4, 1.6, 0, 1, 'metald', { line: .7 }); for (let k = 0; k < 3; k++) sc.box(x - 9.2 + k * 1.2, z + 13.6, 1, .2, 1, .8, night ? 'holo' : 'd', night ? { glow: true, line: .5 } : { line: .5 }); for (let k = 0; k < 3; k++) sc.prism(x - 2 + k * 2.4, z + 17, .9, 0, .8, 9, 'metal', { line: .6 }); sc.box(x + 8, z + 18, .5, .5, 0, 16, 'metald', { line: .6 }); obox(sc, [x + 4, 16, z + 16], 10, .5, .5, [.4, 0, .1], 'metald', { line: .6 }); sc.line([[x, 16.4, z + 14.6], [x, 6, z + 14.6]], { w: .8 }); }
  // 我的小屋: drying rack, water jars, rug, lantern string
  { const [x, z] = POS.home; sc.ground([[x - 2, z + 6], [x + 4, z + 6], [x + 4.6, z + 10], [x - 2.6, z + 10]], 'w', { order: 3 }); A.jar(sc, x - 5, z + 6, .8); A.jar(sc, x - 4.2, z + 7, .6, 'pale'); [-1, 1].forEach(k => sc.box(x + 12 + k * 2, z - 4, .2, .2, 0, 2.4, WOODD, { line: .5 })); sc.line([[x + 10, 2.4, z - 4], [x + 14, 2.4, z - 4]], { w: .8 }); for (let k = 0; k < 3; k++) sc.card([[x + 10.6 + k * 1.2, 2.4, z - 4], [x + 11.4 + k * 1.2, 2.4, z - 4], [x + 11.4 + k * 1.2, 1.2, z - 4], [x + 10.6 + k * 1.2, 1.3, z - 4]], CLOTH[k], { line: .5 }); A.lanterns(sc, [x - 8, 6, z + 4], [x + 9, 3.6, z + 3], .8); }
}
function world(tod) {
  const sc = new Scene(7), night = tod === 'night'; const L = PAL[tod].L; LDIR = [L[0], L[2]];
  ground(sc); farField(sc); oasis(sc); props(sc);
  newsroom(sc); camp(sc, night || tod === 'dusk'); exchange(sc); academy(sc, night); lighthouse(sc); clocktower(sc); wreck(sc, night); arcade(sc);
  dressing(sc, night); details(sc, night);
  return sc;
}

/* ---------- interiors ---------- */
function room(sc, w, d, h, wallCol, floorCol, o = {}) {
  sc.ground([[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], floorCol, { order: 1 });
  // floor boards
  for (let i = 1; i < 8; i++) sc.line([[-w / 2, .01, -d / 2 + d * i / 8], [w / 2, .01, -d / 2 + d * i / 8]], { w: .6, col: 'd' });
  sc.card([[-w / 2, 0, -d / 2], [w / 2, 0, -d / 2], [w / 2, h, -d / 2], [-w / 2, h, -d / 2]], wallCol, { line: 1.2, noShadow: true, bg: true });
  sc.card([[-w / 2, 0, d / 2], [-w / 2, 0, -d / 2], [-w / 2, h, -d / 2], [-w / 2, h, d / 2]], o.side || wallCol, { line: 1.2, noShadow: true, bg: true });
  sc.card([[w / 2, 0, -d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [w / 2, h, -d / 2]], o.side || wallCol, { line: 1.2, noShadow: true, bg: true });
  // wainscot + beams
  sc.box(0, -d / 2 + .1, w, .2, 0, 1, 'r2', { line: .8, noShadow: true });
  for (let i = 0; i < 4; i++) sc.box(-w / 2 + w * (i + .5) / 4, 0, .35, d, h - .4, .4, WOODD, { line: .8, noShadow: true });
}
function editorial() { // 晨报社 · 编辑室
  const sc = new Scene(3); room(sc, 12, 10, 5.5, 'r0', 'r1', { side: 'r2' });
  // round window with dawn sky + mullions
  const ring = (r, z) => Array.from({ length: 20 }, (_, i) => { const a = i / 20 * PI * 2; return [Math.cos(a) * r, 3.2 + Math.sin(a) * r, z]; });
  sc.polys.push({ v: ring(1.6, -4.88), col: '#F8E4DD', n: [0, 0, 1], glow: true, decal: true, noShadow: true, line: 1.4 });
  sc.line([[-1.6, 3.2, -4.86], [1.6, 3.2, -4.86]], { w: 1.2 }); sc.line([[0, 1.6, -4.86], [0, 4.8, -4.86]], { w: 1.2 });
    [[-3, 1], [3, 1.5]].forEach(([a, b]) => { sc.line([[a, 5.5, b], [a, 4.2, b]], { w: .8 }); sc.cone(a, b, 3.8, .55, .45, 8, BRASS, { line: .8 }); sc.disc(a, b, .4, 'lamp', { y: 3.79, ground: false, cull: false, n: [0, 1, 0], glow: true, line: .5 }); });
  sc.decal([-2.5, 1.9, -4.9], 0, 1, 1.4, 1, 'paper', { line: .8 }); sc.line([[-3.1, 1.6, -4.8], [-2.8, 1.9, -4.8], [-2.5, 1.75, -4.8], [-2.2, 2.2, -4.8], [-1.9, 2.1, -4.8]], { w: 1.2, col: 'w' });
  // clippings wall
  const R = rng(9); for (let i = 0; i < 16; i++) sc.decal([-5.5 + (i % 4) * .7 + R() * .2, 2.2 + Math.floor(i / 4) * .65, -4.9], 0, 1, .55, .5, i % 5 === 2 ? 'a' : 'paper', { line: .5 });
  for (let i = 0; i < 6; i++) sc.decal([3.4 + (i % 3) * .75, 2.6 + Math.floor(i / 3) * .8, -4.9], 0, 1, .6, .65, i === 4 ? 'w' : 'paper', { line: .5 });
  // pneumatic tube from the ceiling
  sc.prism(-2.6, -3.2, .22, 3.4, 2.1, 8, BRASS, { line: .8 }); sc.prism(-2.6, -3.2, .34, 3.3, .3, 8, 'd', { line: .8 });
  paper(sc, -2.8, 2.7, -3.1, 1.1, .5);
  // slanted work table
  sc.box(0, -1, 5.6, 2.8, 0, .9, WOODD, { line: 1 });
  obox(sc, [0, 1.05, -1], 5.8, .18, 3, [0, -.18, 0], WOOD, { line: 1 });
  // 14 brass nodes + rope chain
  const nodes = []; for (let i = 0; i < 14; i++) { const nx = -2.3 + (i % 7) * .77, nz = -1.9 + Math.floor(i / 7) * 1.1 + (i % 2) * .15; const ny = 1.17 - (nz + 1) * .18 + .02; sc.prism(nx, nz, .2, ny, .09, 8, i === 2 || i === 5 || i === 10 ? 'a' : BRASS, { line: .6 }); nodes.push([nx, ny + .1, nz]); }
  sc.line([nodes[2], nodes[5], nodes[10]], { w: 1.6, col: 'w' });
  paper(sc, -.4, 1.2, -.4, .2, .7);
  // confidence vane instrument (right)
  sc.box(3.6, -1.2, .3, .3, 0, 1.6, 'd'); sc.card(arcPts(3.6, 1.6, -1.2, 1.2, 0, PI, 12, 0, 1).concat([[3.6, 1.6, -1.2]]), BRASS, { line: 1 });
  for (let i = 0; i <= 9; i++) { const a = PI - i / 9 * PI; sc.line([[3.6 + Math.cos(a) * 1, 1.6 + Math.sin(a) * 1, -1.15], [3.6 + Math.cos(a) * 1.18, 1.6 + Math.sin(a) * 1.18, -1.15]], { w: .8 }); }
  sc.line([[3.6, 1.6, -1.1], [3.6 + Math.cos(.95) * 1.05, 1.6 + Math.sin(.95) * 1.05, -1.1]], { w: 2, col: 'w' });
  // three direction levers
  [-1, 0, 1].forEach((k, i) => { sc.box(-1 + k * .8, .9, .5, .3, 0, .5, 'd', { line: .7 }); obox(sc, [-1 + k * .8, .9, .9 + (i === 0 ? -.2 : .1)], .08, .9, .08, [0, i === 0 ? -.4 : .3, 0], 'd', { line: .6 }); sc.prism(-1 + k * .8, .9 + (i === 0 ? -.4 : .25), .12, 1.3, .2, 6, ['#7FA37A', '#F6EEE3', '#E0654A'][i], { line: .6 }); });
  // desk lamp + stool + bin
  sc.box(-3.6, -.9, .1, .1, 1.1, .9, 'd'); sc.cone(-3.4, -.9, 1.9, .4, .5, 7, 'a', { line: .8 }); sc.disc(-3.3, -.7, .9, 'lamp', { order: 2, y: 1.13, ground: false, glow: true, cull: false, n: [0, 1, 0], line: 0 });
  sc.prism(1.8, 1.6, .5, 0, .6, 8, WOOD); sc.prism(-4.8, 1, .45, 0, .8, 8, 'r2', { open: false });
  // shelf with ledgers
  sc.box(5.5, -3, .8, 3.4, 0, 3.4, WOODD); for (let i = 0; i < 12; i++) sc.decal([5.09, .6 + Math.floor(i / 4) * 1, -4.4 + (i % 4) * .7], -1, 0, .4, .8, ['a', 'paper', '#4C5C8F', '#7FA37A'][i % 4], { line: .4 });
  return sc;
}
function tentInt() { // 我的小屋 · 帐篷内景
  const sc = new Scene(4); const n = 8, r = 6.5, h = 6;
  sc.ground(Array.from({ length: n }, (_, i) => { const a = i / n * PI * 2; return [Math.cos(a) * r, Math.sin(a) * r]; }), 'g', { order: 1 });
  sc.disc(0, 0, 3.2, 'w', { n: 8, order: 2 }); sc.disc(0, 0, 2.6, '#B9472F', { n: 8, order: 3 }); sc.disc(0, 0, 1.4, 'lamp', { n: 8, order: 4 });
  for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = (i + 1) / n * PI * 2; const A = [Math.cos(a) * r, 0, Math.sin(a) * r], B = [Math.cos(b) * r, 0, Math.sin(b) * r], A2 = [Math.cos(a) * r * .9, 2.2, Math.sin(a) * r * .9], B2 = [Math.cos(b) * r * .9, 2.2, Math.sin(b) * r * .9]; if (Math.sin((a + b) / 2) > .6) continue; sc.card([A, B, B2, A2], i % 2 ? 'r0' : 'r1', { noShadow: true, line: 1 }); sc.card([A2, B2, [0, h, 0]], i % 2 ? 'r1' : 'pale', { noShadow: true, line: 1 }); sc.line([A2, [0, h, 0]], { w: 1.4, col: WOODD }); }
  sc.prism(0, 0, .16, 0, h, 6, WOODD, { line: .8 });
  // calibration dial (left) on a stand
  const cx = -3.4, cz = -2.4; sc.box(cx, cz, .3, .3, 0, 1.3, 'd'); sc.card(arcPts(cx, 1.3, cz, 1.4, 0, PI, 14, .5, .8).concat([[cx, 1.3, cz]]), BRASS, { line: 1.1 });
  [[.55, 0], [.65, 1], [.78, 2], [.85, 3]].forEach(([v, i]) => { const a = PI - (i + .5) / 4 * PI; sc.line([[cx + (-.8) * Math.cos(a) * 1.4 * v, 1.3 + Math.sin(a) * 1.4 * v, cz + .5 * Math.cos(a) * 1.4 * v], [cx + (-.8) * Math.cos(a) * .3, 1.3 + Math.sin(a) * .3, cz + .5 * Math.cos(a) * .3]], { w: 2.4, col: ['#7FA37A', '#3C8C88', '#F2B544', '#E0654A'][i] }); });
  // error-stone shelf (centre back)
  sc.box(0, -4.6, 3.6, .9, 0, 2.6, WOODD); for (let k = 0; k < 3; k++) sc.box(0, -4.3, 3.8, 1.1, .2 + k * .85, .12, WOOD, { line: .7 });
  [1.3, .5, 1, .4, .8, .35, .6, .45].forEach((s, i) => sc.dome(-1.4 + (i % 4) * .95, -3.95, .32 + Math.floor(i / 4) * .85, .26 + s * .22, TAG[i], { n: 7, m: 2, ry: .2 + s * .15, line: .7 }));
  // journal wall (right)
  for (let i = 0; i < 9; i++) paper(sc, 3 + (i % 3) * .7, 1.4 + Math.floor(i / 3) * .7, -3.6 + (i % 3) * .4, 2.5, .55, i === 4 ? 'a' : 'paper');
  // backpack, lantern, mailbox at the door
  sc.box(3.4, -.6, .6, .4, 0, .8, 'r2', { rot: .4 }); sc.box(3.4, -.6, .55, .38, .8, .25, 'a', { rot: .4 }); for (let i = 0; i < 6; i++) sc.line([[-2.4 + i * .8, .01, 2.2], [-2.4 + i * .8, .01, 2.9]], { w: 1.2, col: 'lamp' });
  sc.line([[0, 4.6, 0], [1.2, 3.4, -.5]], { w: .8 }); sc.prism(1.2, -.5, .22, 2.9, .5, 6, 'lamp', { glow: true });
  sc.box(-3.6, .6, 1.2, 2.4, 0, .35, 'r0', { rot: .5 }); sc.box(-3.6, .6, 1.2, .6, .35, .25, 'paper', { rot: .5 });
  sc.box(4, 1.4, 1.4, .9, 0, .8, WOODD, { rot: -.5 }); sc.box(4, 1.4, 1.5, 1, .8, .15, BRASS, { rot: -.5 });
  for (let i = 0; i < 3; i++) sc.prism(-1.5 + i * .3, 1.4, .08, .45, .14, 6, 'paper', { line: .4 });
  sc.line([[0, 4.2, 0], [-1.6, 3.1, .6]], { w: .8 }); sc.prism(-1.6, .6, .2, 2.6, .5, 6, 'lamp', { glow: true }); sc.box(-1.8, 1.6, .5, .4, .45, .2, 'paper', { rot: .3, line: .5 });
  return sc;
}
function sandHall() { // 交易所 · 沙盘大厅
  const sc = new Scene(5);
  sc.ground([[-30, -30], [30, -30], [30, 30], [-30, 30]], 'r1', { order: 0 });
  for (let k = 0; k < 6; k++) { const r0 = 14 + k * 1.6, r1 = r0 + 1.6, h = 1 + k * .8; sc.prism(0, 0, r0, 0, h, 28, 'r2', { cull: false, flat: true, line: .9, noShadow: true, open: true, bg: k > 3 }); for (let i = 0; i < 28; i++) { const a = i / 28 * PI * 2, b = (i + 1) / 28 * PI * 2; sc.card([[Math.cos(a) * r0, h, Math.sin(a) * r0], [Math.cos(b) * r0, h, Math.sin(b) * r0], [Math.cos(b) * r1, h, Math.sin(b) * r1], [Math.cos(a) * r1, h, Math.sin(a) * r1]], k % 2 ? 'r0' : 'pale', { line: 0, noShadow: true, n: [0, 1, 0] }); } }
  // arched windows high in the ring
  for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + .13, R = 23.5; if (Math.sin(a) > .5) continue; sc.box(Math.cos(a) * R, Math.sin(a) * R, 1.2, 2, 0, 14, 'r0', { rot: a }); sc.decal([Math.cos(a + .14) * (R - .6), 10, Math.sin(a + .14) * (R - .6)], -Math.cos(a + .14), -Math.sin(a + .14), 2.2, 5, 'glow', { glow: true, line: 1, cull: false }); }
  sc.prism(0, 0, 8.6, 0, .9, 28, BRASS, { line: .9, open: true }); sc.disc(0, 0, 8.2, '#D9A56E', { seg: 28, order: 9, ground: false, y: .92, cull: false, n: [0, 1, 0], line: 0, noShadow: true });
  for (let i = 0; i < 30; i++) { const a = i * 2.4, r = 1 + (i * 37 % 7); sc.line([[Math.cos(a) * r, .95, Math.sin(a) * r], [Math.cos(a) * r + .5, .95, Math.sin(a) * r]], { w: .8, col: '#B98A5E' }); }
  // price ridge: sand mounds along x
  const pr = [0, .8, .5, 1.4, 1.1, 2.0, 1.6, 2.4, 1.9]; pr.forEach((y, i) => sc.dome(-6 + i * 1.1, Math.sin(i) * .6, .9, .9 + y * .2, '#D9A56E', { n: 8, m: 2, ry: .4 + y * .7, line: .7 }));
  sc.line(pr.map((y, i) => [-6 + i * 1.1, 1.3 + y * .7, Math.sin(i) * .6]), { w: 2.2, col: 'w' });
  // cloth over the future part
  sc.card([[3.5, 2.6, -3.5], [7.8, 1, -3.5], [7.8, 1, 3.5], [3.5, 2.6, 3.5]], 'w', { line: 1.1 }); for (let k = 1; k < 4; k++) sc.line([[3.5 + k * 1.07, 2.6 - k * .4 + .02, -3.5], [3.5 + k * 1.07, 2.6 - k * .4 + .02, 3.5]], { w: .8 });
  // hourglass hanging
  sc.line([[0, 14, 0], [0, 8, 0]], { w: 1 }); sc.cone(0, 0, 6.6, 1.1, -1.4 + 2.8, 8, 'pale', { line: .9 }); sc.cone(0, 0, 8, 1.1, -1.4, 8, 'pale', { line: .9 }); sc.disc(0, 0, 1.2, BRASS, { y: 8, ground: false, cull: false, n: [0, 1, 0], line: .8 });
  for (let k = 0; k < 3; k++) sc.disc(0, 0, 11 + k * 1.2, k % 2 ? 'r2' : 'r0', { seg: 28, order: 0.5 - k * .1 });
  sc.disc(0, 0, 10.4, 'r1', { seg: 28, order: .6 });
  // three position levers
  [0, 50, 100].forEach((v, i) => { const x = -2 + i * 2; sc.box(x, 10, .9, .6, 0, .9, 'd'); obox(sc, [x, 1.5, 10 - (i - 1) * .3], .14, 1.4, .14, [0, (i - 1) * .4, 0], 'd'); sc.prism(x, 10 - (i - 1) * .55, .2, 2.1, .3, 6, ['#F6EEE3', '#F2B544', '#E0654A'][i]); });
  // railing foreground
  for (let i = 0; i < 9; i++) sc.box(-8 + i * 2, 14, .2, .2, 0, 1.1, 'd', { line: .7 }); sc.box(0, 14, 16.4, .3, 1.1, .2, WOOD);
  for (let i = 0; i < 3; i++) sc.figure(-9 + i * 2.2, -16 - i, PI / 2 + i, { cloak: i % 2 ? 'r2' : 'a' });
  return sc;
}
function library() { // 书院 · 书库: tall round hall, bookcase rings by error tag, balconies, oculus
  const sc = new Scene(6); const r = 7.5, H = 18, lit = [0, 2, 5];
  sc.disc(0, 0, r, 'g', { n: 24, order: 1 }); sc.disc(0, 0, 3, 'w', { n: 16, order: 2 }); sc.disc(0, 0, 2.2, '#B9472F', { n: 16, order: 3 });
  sc.prism(0, 0, r + .05, 0, H, 24, 'r1', { open: true, cull: false, flat: true, line: 1, noShadow: true, bg: true });
  for (let L = 0; L < 4; L++) {
    const y0 = L * 4.5;
    for (let j = 0; j < 16; j++) {
      const a = j / 16 * PI * 2 + .2, ca = Math.cos(a), sa = Math.sin(a), zone = (j + L * 3) % 8; if (sa > .35) continue;
      sc.box(ca * (r - .45), sa * (r - .45), 2.7, .8, y0 + .25, 3.7, WOODD, { rot: a + PI / 2, line: .9, noShadow: true });
      const R2 = rng(L * 31 + j); let off = -1.15;
      while (off < 1.1) { const bw = .12 + R2() * .16, bh = 1.2 + R2() * .5; for (let sh = 0; sh < 2; sh++) { const col = R2() < .6 ? TAG[zone] : ['paper', 'r2', 'pale'][Math.floor(R2() * 3)]; sc.decal([ca * (r - .87) - sa * off, y0 + .45 + sh * 1.8 + bh / 2, sa * (r - .87) + ca * off], -ca, -sa, bw, bh, col, lit.includes(zone) && R2() < .5 ? { glow: true, line: .3 } : { line: .3 }); } off += bw + .02; }
      if (lit.includes(zone)) sc.decal([ca * (r - .9), y0 + 3.75, sa * (r - .9)], -ca, -sa, 2.5, .16, 'lamp', { glow: true, line: 0 });
    }
    if (L > 0) { for (let j = 0; j < 24; j++) { const a = j / 24 * PI * 2, b = (j + 1) / 24 * PI * 2; if (Math.sin(a) > .35 && Math.sin(b) > .35) continue; sc.box(Math.cos(a + PI / 24) * (r - 1.7), Math.sin(a + PI / 24) * (r - 1.7), 2.1, 1.5, y0 - .1, .3, WOOD, { rot: a + PI / 24 + PI / 2, line: .7 }); sc.line([[Math.cos(a) * (r - 2.4), y0 + 1, Math.sin(a) * (r - 2.4)], [Math.cos(b) * (r - 2.4), y0 + 1, Math.sin(b) * (r - 2.4)]], { w: .9 }); sc.line([[Math.cos(a) * (r - 2.4), y0 + .2, Math.sin(a) * (r - 2.4)], [Math.cos(a) * (r - 2.4), y0 + 1, Math.sin(a) * (r - 2.4)]], { w: .6 }); } }
  }
  sc.polys.push({ v: Array.from({ length: 16 }, (_, i) => { const a = i / 16 * PI * 2; return [Math.cos(a) * 3.2, H - .05, Math.sin(a) * 3.2]; }), col: '#492F42', n: [0, -1, 0], glow: true, noShadow: true, line: 1.4 });
  // reading desk, books, lamp, ladder
  sc.box(0, -.4, 2.6, 1.2, 0, .8, WOOD); sc.box(0, -.4, 2.8, 1.4, .8, .1, WOODD); for (let i = 0; i < 4; i++) sc.box(-.8, -.4, .8, .6, .9 + i * .14, .13, TAG[i * 2], { rot: i * .2, line: .5 });
  sc.box(.5, -.5, .9, .7, .9, .05, 'paper', { rot: .2, line: .5 }); sc.prism(1, -.6, .14, .9, .55, 6, 'lamp', { glow: true });
  sc.prism(-1.8, .8, .35, 0, .5, 8, WOOD); sc.prism(1.6, .9, .35, 0, .5, 8, WOOD);
  const lx = -4.2, lz = -5; sc.line([[lx, 0, lz], [lx - .5, 8.6, lz - .8]], { w: 1.4 }); sc.line([[lx + .9, 0, lz], [lx + .4, 8.6, lz - .8]], { w: 1.4 }); for (let i = 1; i < 14; i++) { const t = i / 14; sc.line([[lx - .5 * t, 8.6 * t, lz - .8 * t], [lx + .9 - .5 * t, 8.6 * t, lz - .8 * t]], { w: .8 }); }
  return sc;
}

const INTERIORS = { news: editorial, home: tentInt, exchange: sandHall, academy: library };
const API = { A, POS, TAG, BRASS, WOOD, WOODD, CLOTH, world, INTERIORS, obox, facade, block, arch, rope, bunting, brokenWall, rubble, lamp, paper, dune };
if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.G3W = API;
})(typeof window !== 'undefined' ? window : globalThis);
