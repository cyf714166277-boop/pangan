// 盘感 concept-sketch kit: a tiny 3D → SVG renderer for composition sketches.
// Flat two-step lighting, opaque cast shadows on the ground, four-layer atmospheric perspective,
// ink outlines whose width falls off with depth and occasionally breaks. Deterministic by seed.
'use strict';
const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, k) => [a[0] * k, a[1] * k, a[2] * k], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  norm: a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }
};
const rng = seed => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => { const A = hex(a), B = hex(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); };
const INK = '#2B2235';

/* ---------- palettes (ART_BIBLE §3) ---------- */
const PAL = {
  dawn: { sky: '#F8E4DD', ground: '#D6869F', dark: '#A6636B', rock: ['#D9898B', '#D7A1A8', '#B6888F'], acc: '#E0654A', L: [-0.85, -0.42, 0.3], cloud: '#FDF1EC' },
  noon: { sky: '#D3FAF7', ground: '#EEA461', dark: '#866953', rock: ['#E2B48A', '#C98A5E', '#866953'], acc: '#3C8C88', L: [-0.25, -1, -0.35], cloud: '#F3FFFE' },
  dusk: { sky: '#DED5E8', ground: '#B5A5A0', dark: '#8E7489', rock: ['#F0B8A0', '#D9A6A0', '#A9929F'], acc: '#F2B544', L: [0.9, -0.38, 0.2], cloud: '#F2D7C9' },
  night: { sky: '#492F42', ground: '#9C7A7B', dark: '#796369', rock: ['#8E7489', '#7F7488', '#666D85'], acc: '#F2B544', L: [0.35, -0.75, -0.5], cloud: '#6A5068', star: '#FFFFFF' },
  interior: { sky: '#363F44', ground: '#5E6265', dark: '#363F44', rock: ['#575A5C', '#2F3539', '#6E7275'], acc: '#5FE0C8', warn: '#E0654A', L: [0.35, -1, -0.45], cloud: '#363F44' },
  warm: { sky: '#3A2A33', ground: '#8E6B5E', dark: '#4A3640', rock: ['#B98A6E', '#9C7466', '#6E5560'], acc: '#F2B544', warn: '#E0654A', L: [0.6, -0.8, -0.3], cloud: '#3A2A33' }
};
// colour roles resolved per palette
const role = (P, r) => {
  if (r[0] === '#') return r;
  switch (r) {
    case 'g': return P.ground; case 'd': return P.dark; case 'a': return P.acc; case 'w': return P.warn || P.acc;
    case 'r0': return P.rock[0]; case 'r1': return P.rock[1]; case 'r2': return P.rock[2];
    case 'sky': return P.sky; case 'gb': return mix(P.ground, P.sky, .22); case 'haze1': return mix(P.ground, P.sky, .3); case 'haze2': return mix(P.ground, P.sky, .55); case 'pale': return mix(P.rock[1], '#FFFFFF', 0.45); case 'paper': return '#F6EEE3';
    case 'metal': return mix(P.rock[1], '#D8DCE2', 0.6); case 'metald': return mix(P.rock[2], '#5E6265', 0.5);
    case 'water': return mix(P.sky, '#3C8C88', 0.45); case 'leaf': return mix('#3C8C88', P.rock[1], 0.25);
    case 'glow': return P.acc; case 'lamp': return '#F2B544'; case 'holo': return '#5FE0C8';
    default: return '#FF00FF';
  }
};

/* ---------- scene building ---------- */
class Scene {
  constructor(seed = 1) { this.polys = []; this.lines = []; this.r = rng(seed); this.sand = []; }
  // a closed solid's faces: verts lists; centroid used to orient normals outward
  face(v, col, o = {}) { this.polys.push(Object.assign({ v, col }, o)); }
  solid(faces, col, o = {}) {
    const sid = o.group || (this.sid = (this.sid || 0) + 1);
    const all = faces.flat(), c = all.reduce((s, p) => V.add(s, p), [0, 0, 0]).map(x => x / all.length);
    faces.forEach((f, i) => {
      let n = V.norm(V.cross(V.sub(f[1], f[0]), V.sub(f[2], f[0])));
      const fc = f.reduce((s, p) => V.add(s, p), [0, 0, 0]).map(x => x / f.length);
      if (V.dot(n, V.sub(fc, c)) < 0) { n = V.mul(n, -1); }
      this.polys.push(Object.assign({ v: f, col: Array.isArray(col) ? col[i % col.length] : (o.colOf ? o.colOf(i, f) : col), cull: true }, o, { n, sid }));
    });
  }
  line(pts, o = {}) { this.lines.push(Object.assign({ pts, w: 1 }, o)); }
  // ---- primitives ----
  box(x, z, w, d, y0, h, col, o = {}) {
    const a = o.rot || 0, c = Math.cos(a), s = Math.sin(a);
    const P = (dx, y, dz) => [x + dx * c - dz * s, y, z + dx * s + dz * c];
    const t = o.taper || 0, w2 = w / 2, d2 = d / 2, tw = w2 * (1 - t), td = d2 * (1 - t);
    const b = [P(-w2, y0, -d2), P(w2, y0, -d2), P(w2, y0, d2), P(-w2, y0, d2)], u = [P(-tw, y0 + h, -td), P(tw, y0 + h, -td), P(tw, y0 + h, td), P(-tw, y0 + h, td)];
    const F = [[b[0], b[1], u[1], u[0]], [b[1], b[2], u[2], u[1]], [b[2], b[3], u[3], u[2]], [b[3], b[0], u[0], u[3]], [u[0], u[1], u[2], u[3]]];
    if (o.bottom) F.push([b[3], b[2], b[1], b[0]]);
    this.solid(F, col, o); return { top: y0 + h };
  }
  prism(x, z, r, y0, h, n, col, o = {}) {
    const t = o.taper || 0, a0 = o.rot || 0, ring = (y, rr) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [x + Math.cos(a) * rr, y, z + Math.sin(a) * rr]; });
    const b = ring(y0, r), u = ring(y0 + h, r * (1 - t)), F = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push([b[i], b[j], u[j], u[i]]); }
    if (!o.open) F.push(u.slice());
    this.solid(F, col, o); return { top: y0 + h, rTop: r * (1 - t) };
  }
  // stratified rock pillar: wavy horizontal bands, erosion notches, flat top (ART_BIBLE §1.4)
  pillar(x, z, r, h, o = {}) {
    const n = o.sides || 11, K = o.bands || Math.max(6, Math.round(h / 6)), R = rng(o.seed || 7), t = o.taper == null ? 0.22 : o.taper, er = o.erosion == null ? 0.08 : o.erosion;
    const bulge = Array.from({ length: K + 1 }, (_, i) => 1 + (R() - 0.5) * er * 2 + (i > 0 && i < K && R() < 0.2 ? -er * 1.2 : 0));
    const rings = [];
    for (let i = 0; i <= K; i++) {
      const yi = h * i / K, rr = r * (1 - t * i / K) * bulge[i], jit = h / K * 0.32;
      rings.push(Array.from({ length: n }, (_, j) => { const a = (o.rot || 0) + j / n * Math.PI * 2 + (R() - 0.5) * 0.12; const y = i === 0 ? (o.y0 || 0) : i === K ? (o.y0 || 0) + h : (o.y0 || 0) + yi + (R() - 0.5) * jit; return [x + Math.cos(a) * rr * (1 + (R() - 0.5) * 0.06), y, z + Math.sin(a) * rr * (1 + (R() - 0.5) * 0.06)]; }));
    }
    const F = [], cols = [], pat = o.pat || ['r0', 'r1', 'r0', 'r2', 'r1', 'pale'];
    for (let i = 0; i < K; i++) for (let j = 0; j < n; j++) { const k = (j + 1) % n; F.push([rings[i][j], rings[i][k], rings[i + 1][k], rings[i + 1][j]]); cols.push(pat[(i + (o.seed || 0)) % pat.length]); }
    F.push(rings[K].slice()); cols.push(o.topCol || 'r1');
    this.solid(F, cols, Object.assign({ rock: 1 }, o));
    return { top: (o.y0 || 0) + h, rTop: r * (1 - t) };
  }
  dome(x, z, y, r, col, o = {}) {
    const n = o.n || 12, m = o.m || 4, ry = o.ry || r, P = (i, k) => { const a = i / n * Math.PI * 2, b = k / m * Math.PI / 2; return [x + Math.cos(a) * Math.cos(b) * r, y + Math.sin(b) * ry, z + Math.sin(a) * Math.cos(b) * r]; };
    const F = []; for (let k = 0; k < m; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; F.push(k === m - 1 ? [P(i, k), P(j, k), P(i, m)] : [P(i, k), P(j, k), P(j, k + 1), P(i, k + 1)]); }
    this.solid(F, col, o);
  }
  cone(x, z, y0, r, h, n, col, o = {}) {
    const ring = Array.from({ length: n }, (_, i) => { const a = (o.rot || 0) + i / n * Math.PI * 2; return [x + Math.cos(a) * r, y0, z + Math.sin(a) * r]; }), top = [x + (o.lean || 0), y0 + h, z];
    this.solid(ring.map((p, i) => [p, ring[(i + 1) % n], top]), col, o);
  }
  // flat double-sided card (flags, fronds, paper)
  card(pts, col, o = {}) { const n = V.norm(V.cross(V.sub(pts[1], pts[0]), V.sub(pts[2], pts[0]))); this.polys.push(Object.assign({ v: pts, col, n, cull: false, flat: true }, o)); }
  ground(poly, col, o = {}) { this.polys.push(Object.assign({ v: poly.map(p => [p[0], o.y || 0, p[1]]), col, n: [0, 1, 0], ground: true, cull: false, line: 0 }, o)); }
  disc(x, z, r, col, o = {}) { o = Object.assign({}, o); const n = typeof o.n === 'number' ? o.n : (o.seg || 18); if (typeof o.n === 'number') delete o.n; this.ground(Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2; return [x + Math.cos(a) * r * (1 + (o.wob ? (Math.sin(i * 2.3) * o.wob) : 0)), z + Math.sin(a) * r]; }), col, o); }
  // wall decal: a quad on a vertical face (window, door, panel), pushed slightly outward
  decal(c, nx, nz, w, h, col, o = {}) {
    const t = [-nz, 0, nx], p0 = V.add(c, V.mul([nx, 0, nz], 0.08)), A = V.add(V.add(p0, V.mul(t, -w / 2)), [0, -h / 2, 0]), B = V.add(V.add(p0, V.mul(t, w / 2)), [0, -h / 2, 0]);
    this.polys.push(Object.assign({ v: [A, B, V.add(B, [0, h, 0]), V.add(A, [0, h, 0])], col, n: [nx, 0, nz], cull: true, decal: true, noShadow: true, line: 0.7 }, o));
  }
  // ---- composite assets ----
  palm(x, z, h, o = {}) {
    const R = rng(o.seed || Math.round(x * 13 + z * 7)), lean = (o.lean || 0.18) * (R() < .5 ? -1 : 1), segs = 5; let p = [x, 0, z];
    for (let i = 0; i < segs; i++) { const q = [x + lean * h * Math.pow((i + 1) / segs, 2), h * (i + 1) / segs, z]; this.prism((p[0] + q[0]) / 2, z, 0.28 - i * 0.02, p[1], h / segs, 5, 'r2', { line: 0.8 }); p = q; }
    const n = 8; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + R(), L = h * 0.42, dx = Math.cos(a), dz = Math.sin(a); const tip = [p[0] + dx * L, p[1] - L * 0.35 - R() * 1.2, p[2] + dz * L], mid = [p[0] + dx * L * 0.5 - dz * 0.7, p[1] + 0.6, p[2] + dz * L * 0.5 + dx * 0.7], mid2 = [p[0] + dx * L * 0.5 + dz * 0.7, p[1] + 0.4, p[2] + dz * L * 0.5 - dx * 0.7]; this.card([p, mid, tip, mid2], 'leaf', { line: 0.8 }); }
  }
  agave(x, z, s, o = {}) { const R = rng(o.seed || Math.round(x * 3 + z * 11)); for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2 + R() * .4, L = s * (0.7 + R() * 0.5), dx = Math.cos(a), dz = Math.sin(a); this.card([[x - dz * .12 * s, 0, z + dx * .12 * s], [x + dz * .12 * s, 0, z - dx * .12 * s], [x + dx * L * .6, L * (0.9 + R() * .4), z + dz * L * .6]], o.col || 'leaf', { line: 0.6 }); } }
  shrub(x, z, s, col) { this.dome(x, z, 0, s, col || 'leaf', { n: 7, m: 2, ry: s * .7, line: .7 }); }
  crate(x, z, s, rot) { this.box(x, z, s, s, 0, s, 'r2', { rot, line: .8 }); }
  figure(x, z, face = 0, o = {}) {
    // original traveller: long scarf, cloak, backpack, no mask. 1.7m tall.
    const c = Math.cos(face), s = Math.sin(face), P = (dx, y, dz) => [x + dx * c - dz * s, y, z + dx * s + dz * c];
    this.box(x - .12 * c, z - .12 * s, .16, .18, 0, .8, 'd', { rot: face, line: .7 });
    this.box(x + .12 * c, z + .12 * s, .16, .18, 0, .8, 'd', { rot: face, line: .7 });
    this.solid([[P(-.42, .75, 0), P(.42, .75, 0), P(.22, 1.5, 0)], [P(.42, .75, 0), P(0, .75, .3), P(.22, 1.5, 0)], [P(0, .75, .3), P(-.42, .75, 0), P(.22, 1.5, 0)], [P(-.42, .75, 0), P(0, .75, -.3), P(.22, 1.5, 0)], [P(0, .75, -.3), P(.42, .75, 0), P(.22, 1.5, 0)]], o.cloak || 'a', { line: .8 });
    this.box(x - .28 * s, z + .28 * c, .42, .26, 1.05, .45, 'r2', { rot: face, line: .7 });
    this.prism(x, z, .17, 1.48, .26, 7, '#E9C2A0', { line: .7 });
    this.card([P(-.15, 1.45, -.05), P(.15, 1.45, -.05), P(.9, 1.2, -.9), P(.7, 1.05, -1.1)], o.scarf || 'w', { line: .7 });
  }
  sled(x, z, rot) {
    // wind-sail sand sled: hull, outrigger, mast, triangular sail
    this.box(x, z, 4.2, 1.1, 0.25, .5, 'r2', { rot, taper: .2, line: .9 });
    const c = Math.cos(rot), s = Math.sin(rot);
    this.box(x - s * 1.4, z + c * 1.4, 2.6, .25, 0.15, .2, 'd', { rot, line: .7 });
    this.box(x + c * .3, z + s * .3, .14, .14, .75, 4.4, 'd', { line: .7 });
    this.card([[x + c * .3, 5.1, z + s * .3], [x + c * .3, 1.0, z + s * .3], [x - c * 2.1, 1.0, z - s * 2.1]], 'pale', { line: .9 });
  }
  marks(x0, z0, x1, z1, n, col = 'd') { const R = this.r; for (let i = 0; i < n; i++) this.sand.push([x0 + R() * (x1 - x0), z0 + R() * (z1 - z0), R(), col]); }
}

/* ---------- camera & render ---------- */
function camera(eye, target, fovDeg, W, H) {
  const f = V.norm(V.sub(target, eye)), r = V.norm(V.cross(f, [0, 1, 0])), u = V.cross(r, f), F = (H / 2) / Math.tan(fovDeg * Math.PI / 360);
  const toCam = p => { const d = V.sub(p, eye); return [V.dot(d, r), V.dot(d, u), V.dot(d, f)]; };
  const proj = c => [W / 2 + c[0] / c[2] * F, H / 2 - c[1] / c[2] * F];
  return { eye, toCam, proj, W, H, F };
}
const NEAR = 0.3;
function clipNear(cv) { // Sutherland–Hodgman against z > NEAR in camera space
  const out = []; for (let i = 0; i < cv.length; i++) { const a = cv[i], b = cv[(i + 1) % cv.length], ia = a[2] > NEAR, ib = b[2] > NEAR; if (ia) out.push(a); if (ia !== ib) { const t = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, NEAR]); } } return out;
}
function clipY0(v) { const out = []; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], ia = a[1] >= 0, ib = b[1] >= 0; if (ia) out.push(a); if (ia !== ib) { const t = (0 - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t]); } } return out; }
const f1 = x => Math.round(x * 10) / 10;
const path = pts => 'M' + pts.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L') + 'Z';

function render(sc, o) {
  const { W, H, pal, sil } = o, P = PAL[pal], cam = camera(o.eye, o.target, o.fov, W, H), R = rng(o.seed || 3);
  const fogN = o.fog ? o.fog[0] : 120, fogF = o.fog ? o.fog[1] : 520, lineOnly = o.lineOnly || fogF * 1.05;
  const L = V.norm(P.L), toLight = V.mul(L, -1);
  const out = [];
  const skyTop = o.skyTop ? role(P, o.skyTop) : P.sky;
  out.push(`<rect width="${W}" height="${H}" fill="${sil ? '#FBF7F2' : P.sky}"/>`);
  if (!sil && o.sky !== false) {
    // stars, flat cloud bands (screen space)
    if (P.star) for (let i = 0; i < 70; i++) { const x = R() * W, y = R() * H * 0.5; out.push(`<circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(0.6 + R() * 1.6)}" fill="#FFFFFF" opacity="${f1(0.5 + R() * 0.5)}"/>`); }
    (o.clouds || []).forEach(([cx, cy, cw]) => { const x = cx * W, y = cy * H, w = cw * W, h = w * 0.11; out.push(`<path d="M${f1(x - w / 2)} ${f1(y)} q${f1(w * .12)} ${f1(-h)} ${f1(w * .3)} ${f1(-h * .6)} q${f1(w * .14)} ${f1(-h * .9)} ${f1(w * .34)} ${f1(-h * .2)} q${f1(w * .2)} ${f1(-h * .3)} ${f1(w * .36)} ${f1(h * .8)} z" fill="${P.cloud}" stroke="${mix(INK, P.sky, .55)}" stroke-width="1"/>`); });
  }
  // world polygons in camera space
  const items = [];
  const shade = (poly) => {
    let c = role(P, poly.col);
    if (poly.glow || poly.ground) return c;
    const n = poly.n || [0, 1, 0];
    let d = V.dot(n, toLight); if (poly.flat) d = Math.abs(d);
    lit.set(poly, d > 0.15);
    return d > 0.15 ? c : mix(mix(c, P.dark, 0.62), INK, 0.12);
  };
  // which edges of a solid's face get ink: silhouettes, light/shade creases, sharp folds, open edges
  const inkEdges = p => {
    if (!p._e || p.buried) return null;
    const out = [];
    p._e.forEach((k, i) => {
      const others = emap.get(k).filter(q => q !== p);
      let draw = !others.length;
      others.forEach(q => { if (!vis.has(q)) draw = true; else if (lit.get(q) !== lit.get(p)) draw = true; else if (V.dot(p.n, q.n) < (p.rock ? 0.35 : 0.94)) draw = true; });
      if (draw) out.push(i);
    });
    return out;
  };
  const K = q => q.map(x => Math.round(x * 50)).join(','), emap = new Map();
  sc.polys.forEach((p, idx) => { p._i = idx; if (!p.sid) return; p._e = p.v.map((a, i) => { const b = p.v[(i + 1) % p.v.length], ka = K(a), kb = K(b), k = p.sid + ':' + (ka < kb ? ka + '|' + kb : kb + '|' + ka); if (!emap.has(k)) emap.set(k, []); emap.get(k).push(p); return k; }); });
  const vis = new Set(), lit = new Map();
  sc.polys.forEach(p => {
    let v = p.buried ? clipY0(p.v) : p.v; if (v.length < 3) return;
    if (p.cull) { const c = v.reduce((s, q) => V.add(s, q), [0, 0, 0]).map(x => x / v.length); if (V.dot(p.n, V.sub(cam.eye, c)) <= 0) return; }
    const cv = clipNear(v.map(cam.toCam)); if (cv.length < 3) return;
    const depth = cv.reduce((s, q) => s + q[2], 0) / cv.length;
    const maxd = Math.max(...cv.map(q => q[2]));
    vis.add(p);
    items.push({ p, s: cv.map(cam.proj), depth: p.ground ? 1e6 + (p.order || 0) * -1 : p.bg ? 1e5 + depth : depth, avg: depth, far: maxd, fill: shade(p) });
  });
  // shadows: project solids along the light onto y = 0
  const shadows = [];
  if (!sil || o.silShadow) sc.polys.forEach(p => {
    if (p.ground || p.noShadow || p.decal) return;
    const v = p.buried ? clipY0(p.v) : p.v; if (v.length < 3) return;
    const sv = v.map(q => [q[0] - L[0] * (q[1] / -L[1]), 0.02, q[2] - L[2] * (q[1] / -L[1])]);
    const cv = clipNear(sv.map(cam.toCam)); if (cv.length < 3) return;
    shadows.push({ s: cv.map(cam.proj), d: cv.reduce((s, q) => s + q[2], 0) / cv.length });
  });
  const fogT = d => Math.max(0, Math.min(1, (d - fogN) / (fogF - fogN)));
  const [sN, sF] = o.silFog || [fogN, fogF], silCol = d => d < sN ? '#2B2235' : d < (sN + sF) / 2 ? '#6C6274' : d < sF ? '#A69BAA' : 'none';
  // ground first (sorted by declared order), then shadows, then everything else far→near
  const grounds = items.filter(i => i.p.ground).sort((a, b) => (a.p.order || 0) - (b.p.order || 0));
  grounds.forEach(g => { const tg = g.p.nofog || !g.p.order ? 0 : fogT(g.avg) * 0.5; out.push(`<path d="${path(g.s)}" fill="${sil ? (g.p.silCol || '#EFE6DE') : mix(g.fill, P.sky, tg)}"${!sil && g.p.edge ? ` stroke="${mix(INK, P.sky, .5)}" stroke-width="1"` : ''}/>`); });
  // sand marks: sparse, denser near camera
  if (!sil) sc.sand.forEach(([x, z, k, col]) => { const c = cam.toCam([x, 0.01, z]); if (c[2] < 2) return; const d = c[2]; if (k > Math.max(0.08, 1 - d / (fogF * 0.6))) return; const p = cam.proj(c), len = Math.max(1.2, 9 / Math.sqrt(d)); if (p[0] < -10 || p[0] > W + 10 || p[1] < 0 || p[1] > H + 10) return; out.push(`<path d="M${f1(p[0])} ${f1(p[1])}h${f1(len)}" stroke="${mix(role(P, col), P.sky, fogT(d) * .7)}" stroke-width="${f1(Math.max(.8, 2.2 - d / 120))}" stroke-linecap="round"/>`); });
  if (shadows.length) { const sd = shadows.map(s => path(s.s)).join(''); out.push(`<path d="${sd}" fill="${sil ? '#D9CFC6' : P.dark}" fill-rule="nonzero" opacity="${sil ? 1 : 0.92}"/>`); }
  const rest = items.filter(i => !i.p.ground).sort((a, b) => b.depth - a.depth || (a.p.decal ? 1 : 0) - (b.p.decal ? 1 : 0));
  rest.forEach(it => {
    const p = it.p, d = it.depth, t = p.fogK ? 0 : fogT(d);
    if (sil) { if (p.decal && !o.silDecal) return; const c = silCol(d); out.push(c === 'none' ? `<path d="${path(it.s)}" fill="#FBF7F2" stroke="#B9AFBD" stroke-width=".8"/>` : `<path d="${path(it.s)}" fill="${c}"/>`); return; }
    const lineOnlyLayer = d > lineOnly;
    const fill = lineOnlyLayer ? P.sky : (p.glow ? p.glowCol || it.fill : mix(it.fill, P.sky, t * 0.82));
    const lw = (p.line == null ? 1.5 : p.line) * (o.lw || 1) * Math.max(0.35, 1.9 - d / (fogF * 0.55));
    const sc2 = mix(INK, P.sky, lineOnlyLayer ? 0.45 : t * 0.7);
    const brk = R() < 0.05 ? ` stroke-dasharray="${f1(40 + R() * 90)} ${f1(2 + R() * 5)}"` : '';
    const ed = inkEdges(p);
    if (ed && it.s.length === p.v.length) {
      out.push(`<path d="${path(it.s)}" fill="${fill}" stroke="${fill}" stroke-width=".6" stroke-linejoin="round"/>`);
      if (ed.length && lw > 0.05 && p.line !== 0) out.push(`<path d="${ed.map(i => { const a = it.s[i], b = it.s[(i + 1) % it.s.length]; return 'M' + f1(a[0]) + ' ' + f1(a[1]) + 'L' + f1(b[0]) + ' ' + f1(b[1]); }).join('')}" fill="none" stroke="${sc2}" stroke-width="${f1(lw)}" stroke-linecap="round"${brk}/>`);
    } else out.push(`<path d="${path(it.s)}" fill="${fill}"${lw > 0.05 && p.line !== 0 ? ` stroke="${sc2}" stroke-width="${f1(lw)}" stroke-linejoin="round"${brk}` : ` stroke="${fill}" stroke-width=".5"`}/>`);
  });
  // free lines (ropes, antennas, panel seams)
  if (!sil) sc.lines.forEach(l => { const cs = l.pts.map(cam.toCam); if (cs.some(c => c[2] < NEAR)) return; const d = cs.reduce((s, c) => s + c[2], 0) / cs.length, ps = cs.map(cam.proj); out.push(`<path d="M${ps.map(p => f1(p[0]) + ' ' + f1(p[1])).join('L')}" fill="none" stroke="${l.col ? role(P, l.col) : mix(INK, P.sky, fogT(d) * .7)}" stroke-width="${f1(l.w * Math.max(.4, 1.6 - d / (fogF * .6)))}" stroke-linecap="round"/>`); });
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${out.join('')}</svg>`;
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Scene, render, PAL, mix, rng, V, role }; else window.G3K = { Scene, render, PAL, mix, rng, V, role };
