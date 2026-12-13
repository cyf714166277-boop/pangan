/* 钱路城 v5 · render: flat-colour low-poly scenes drawn with hand-inked lines on canvas 2D.
   Look: untextured colour blocks, three-step cel light, flat cast shadows, uneven broken ink lines,
   stipple dots, atmospheric haze for depth. No textures, no WebGL. */
(function () {
  const R = Q.R = {};
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  R.v = { sub, add, mul, dot, cross, norm };
  const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  R.rng = rng;
  const hex = h => { if (Array.isArray(h)) return h; const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; };
  const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const css = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  Object.assign(R, { hex, mix, css, rgba });
  const hash = (...xs) => { let h = 2166136261; xs.forEach(x => { h ^= Math.round(x * 10); h = Math.imul(h, 16777619); }); return h >>> 0; };
  const avg = pts => { const s = [0, 0, 0]; pts.forEach(p => { s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; }); return mul(s, 1 / pts.length); };

  /* ---------- scene building ---------- */
  R.scene = () => ({ ground: [], prims: [], sprites: [] });
  const face = (pts, col, x) => Object.assign({ p: pts, n: norm(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), col: hex(col) }, x || {});
  const orient = (f, inside) => { if (dot(f.n, sub(f.p[0], inside)) < 0) { f.p.reverse(); f.n = mul(f.n, -1); } return f; };
  const ekey = (a, b) => { const k1 = a.map(v => v.toFixed(2)).join(','), k2 = b.map(v => v.toFixed(2)).join(','); return k1 < k2 ? k1 + '|' + k2 : k2 + '|' + k1; };
  function linkSmooth(faces) {
    const m = new Map();
    faces.forEach(f => { if (!f.smooth) return; f.nb = f.p.map(() => null); f.p.forEach((a, i) => { const k = ekey(a, f.p[(i + 1) % f.p.length]); (m.get(k) || m.set(k, []).get(k)).push([f, i]); }); });
    m.forEach(l => { if (l.length === 2) { l[0][0].nb[l[0][1]] = l[1][0].n; l[1][0].nb[l[1][1]] = l[0][0].n; } });
  }
  function prim(sc, o, faces) {
    const all = faces.flatMap(f => f.p);
    const p = { faces, c: o.c || avg(all), id: o.id || null, cast: o.cast !== false, layer: o.layer || 1, decals: [], ymax: Math.max(...all.map(q => q[1])), lw: o.lw || 1, sel: o.sel || null };
    linkSmooth(faces);
    if (o.dots) faces.forEach(f => { if (f.n[1] > .5 || o.dotsAll) scatter(f, o.dots); });
    sc.prims.push(p); return p;
  }
  R.prim = prim; R.face = face;
  function scatter(f, density, seed) {
    const r = rng(seed || hash(...f.p[0], ...f.p[1]));
    const P = f.p; let area = 0; const tris = [];
    for (let i = 1; i < P.length - 1; i++) { const a = len3(cross(sub(P[i], P[0]), sub(P[i + 1], P[0]))) / 2; tris.push([P[0], P[i], P[i + 1], a]); area += a; }
    const n = Math.min(900, Math.round(area * density / 100));
    f.dots = [];
    for (let k = 0; k < n; k++) {
      let t = r() * area, tri = tris[0]; for (const tr of tris) { if (t <= tr[3]) { tri = tr; break; } t -= tr[3]; }
      let u = r(), v = r(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      f.dots.push(add(tri[0], add(mul(sub(tri[1], tri[0]), u), mul(sub(tri[2], tri[0]), v))));
    }
  }
  const len3 = a => Math.hypot(a[0], a[1], a[2]);
  R.scatter = scatter;

  /* extrude a convex footprint [[x,z]...] — the workhorse for boxes, wedges, towers */
  R.extrude = (sc, o) => {
    const y0 = o.y || 0, y1 = y0 + o.h, P = o.pts, n = P.length;
    const inside = [P.reduce((s, q) => s + q[0], 0) / n, (y0 + y1) / 2, P.reduce((s, q) => s + q[1], 0) / n];
    const faces = [], tp = o.taper ? P.map(q => [inside[0] + (q[0] - inside[0]) * o.taper, inside[2] + (q[1] - inside[2]) * o.taper]) : P;
    if (!o.noTop) faces.push(orient(face(tp.map(q => [q[0], y1, q[1]]), o.top || o.col), inside));
    const sides = [];
    for (let i = 0; i < n; i++) {
      const a = P[i], b = P[(i + 1) % n], a2 = tp[i], b2 = tp[(i + 1) % n];
      const f = orient(face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b2[0], y1, b2[1]], [a2[0], y1, a2[1]]], (o.cols && o.cols[i]) || o.col, { smooth: !!o.smooth }), inside);
      f.base = [a, b]; f.top2 = [a2, b2]; f.y0 = y0; f.y1 = y1; faces.push(f); sides.push(f);
    }
    const pr = prim(sc, o, faces);
    if (o.win) sides.forEach((f, i) => windows(pr, f, f.base[0], f.base[1], y0, y1, o.win, i));
    if (o.bands) sides.forEach(f => o.bands.forEach(bd => decal(pr, f, f.base[0], f.base[1], 0, 1, bd[0], bd[1], bd[2], bd[3])));
    return pr;
  };
  // a quad decal on a side face: u range along the face, y range in world units
  function decal(pr, f, a, b, u0, u1, ya, yb, col, x) {
    const off = mul(f.n, .12);
    const T = f.top2 && f.y1 > f.y0 ? f.top2 : null;
    const P = (u, y) => { let x = a[0] + (b[0] - a[0]) * u, z = a[1] + (b[1] - a[1]) * u; if (T) { const t = (y - f.y0) / (f.y1 - f.y0); x += (T[0][0] + (T[1][0] - T[0][0]) * u - x) * t; z += (T[0][1] + (T[1][1] - T[0][1]) * u - z) * t; } return add([x, y, z], off); };
    pr.decals.push(Object.assign({ p: [P(u0, ya), P(u1, ya), P(u1, yb), P(u0, yb)], n: f.n, col: hex(col), parent: f }, x || {}));
  }
  R.decal = decal;
  function windows(pr, f, a, b, y0, y1, w, si) {
    if (w.sides && !w.sides.includes(si)) return;
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const cols = Math.max(1, Math.round(L / (w.dx || 6))), from = y0 + (w.from ?? 3), to = y1 - (w.top ?? 2);
    const rows = Math.max(1, Math.floor((to - from) / (w.dy || 5)));
    const fw = w.fw ?? .5, fh = w.fh ?? .55;
    const r = rng(hash(a[0], a[1], b[0], y0));
    for (let c = 0; c < cols; c++) for (let k = 0; k < rows; k++) {
      const u0 = (c + (1 - fw) / 2) / cols, u1 = (c + (1 + fw) / 2) / cols;
      const ya = from + k * (to - from) / rows, yb = ya + (to - from) / rows * fh;
      decal(pr, f, a, b, u0, u1, ya, yb, w.col || '#4B4766', { lit: r() < (w.litP ?? .55) ? hex(w.lit || '#FFD88A') : null, thin: true });
    }
    if (w.strips) for (let c = 0; c < w.strips; c++) { const u0 = (c + .3) / w.strips, u1 = (c + .7) / w.strips; decal(pr, f, a, b, u0, u1, from, to, w.col || '#4B4766', { lit: r() < .5 ? hex(w.lit || '#FFD88A') : null, thin: true }); }
  }
  R.box = (sc, o) => { const { x, z, w, d } = o, rot = o.rot || 0; const c = Math.cos(rot), s = Math.sin(rot); const pts = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]); return R.extrude(sc, Object.assign({}, o, { pts })); };
  R.ring = (x, z, r, n, a0 = 0, rz) => Array.from({ length: n }, (_, i) => { const a = a0 + i / n * Math.PI * 2; return [x + Math.cos(a) * r, z + Math.sin(a) * (rz || r)]; });
  R.cyl = (sc, o) => R.extrude(sc, Object.assign({ smooth: true }, o, { pts: R.ring(o.x, o.z, o.r, o.n || 10, o.a0 || 0, o.rz) }));
  R.cone = (sc, o) => {
    const y0 = o.y || 0, ap = [o.x, y0 + o.h, o.z], ring = R.ring(o.x, o.z, o.r, o.n || 10, o.a0 || 0), inside = [o.x, y0 + o.h / 3, o.z];
    const faces = ring.map((a, i) => { const b = ring[(i + 1) % ring.length]; return orient(face([[a[0], y0, a[1]], [b[0], y0, b[1]], ap], o.col, { smooth: o.smooth !== false }), inside); });
    return prim(sc, o, faces);
  };
  R.pyramid = (sc, o) => {
    const y0 = o.y || 0, { x, z, w, d } = o, ap = [x, y0 + o.h, z], inside = [x, y0 + o.h / 3, z];
    const c = [[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]];
    return prim(sc, o, c.map((a, i) => { const b = c[(i + 1) % 4]; return orient(face([[a[0], y0, a[1]], [b[0], y0, b[1]], ap], o.col), inside); }));
  };
  R.gable = (sc, o) => {
    const y0 = o.y || 0, { x, z, w, d, h } = o, y1 = y0 + h, inside = [x, y0 + h / 3, z];
    let f;
    if ((o.axis || 'x') === 'x') {
      const A = [x - w / 2, y0, z - d / 2], B = [x + w / 2, y0, z - d / 2], C = [x + w / 2, y0, z + d / 2], D = [x - w / 2, y0, z + d / 2], E = [x - w / 2, y1, z], F = [x + w / 2, y1, z];
      f = [face([A, B, F, E], o.col), face([D, C, F, E], o.col), face([A, D, E], o.end || o.col), face([B, C, F], o.end || o.col)];
    } else {
      const A = [x - w / 2, y0, z - d / 2], B = [x + w / 2, y0, z - d / 2], C = [x + w / 2, y0, z + d / 2], D = [x - w / 2, y0, z + d / 2], E = [x, y1, z - d / 2], F = [x, y1, z + d / 2];
      f = [face([A, D, F, E], o.col), face([B, C, F, E], o.col), face([A, B, E], o.end || o.col), face([D, C, F], o.end || o.col)];
    }
    return prim(sc, o, f.map(q => orient(q, inside)));
  };
  // hemisphere / ellipsoid blobs (domes, tree canopies, rocks)
  R.dome = (sc, o) => {
    const y0 = o.y || 0, n = o.n || 10, rings = o.rings || 3, ry = o.ry || o.r, inside = [o.x, y0 + ry * .3, o.z];
    const lo = o.full ? -rings : 0; const faces = [];
    const pt = (k, i) => { const ph = k / rings * Math.PI / 2, a = i / n * Math.PI * 2 + (k % 2) * Math.PI / n * (o.twist ? 1 : 0); return [o.x + Math.cos(a) * Math.cos(ph) * o.r, y0 + Math.sin(ph) * ry, o.z + Math.sin(a) * Math.cos(ph) * (o.rz || o.r)]; };
    for (let k = lo; k < rings; k++) for (let i = 0; i < n; i++) {
      const q = k + 1 === rings ? [pt(k, i), pt(k, i + 1), [o.x, y0 + ry, o.z]] : k === -rings ? [[o.x, y0 - ry, o.z], pt(k + 1, i + 1), pt(k + 1, i)] : [pt(k, i), pt(k, i + 1), pt(k + 1, i + 1), pt(k + 1, i)];
      faces.push(orient(face(q, (o.cols && o.cols[(k - lo) % o.cols.length]) || o.col, { smooth: true }), inside));
    }
    return prim(sc, o, faces);
  };
  // double-sided flat shape (palm fronds, flags, signs)
  R.flat = (sc, o, pts) => prim(sc, Object.assign({ cast: o.cast !== false }, o), [face(pts, o.col, { ds: true, emis: o.emis })]);
  R.ground = (sc, pts2d, col, o = {}) => {
    const y = o.y || 0;
    const f = face(pts2d.map(q => [q[0], y, q[1]]), col, { emis: o.emis });
    if (f.n[1] < 0) { f.p.reverse(); f.n = mul(f.n, -1); }
    if (o.dots) scatter(f, o.dots, o.seed);
    f.dash = o.dash || null; f.line = o.line || false;
    sc.ground.push(f); return f;
  };
  R.road = (sc, a, b, w, col, o = {}) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, nx = -dz / L * w / 2, nz = dx / L * w / 2;
    return R.ground(sc, [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]], col, Object.assign({ y: .05 }, o));
  };
  R.palm = (sc, o) => {
    const r = rng(hash(o.x, o.z)), h = o.h || 14, lean = (r() - .5) * 2.4, lz = (r() - .5) * 1.6;
    let px = o.x, pz = o.z, py = 0;
    for (let k = 0; k < 3; k++) { const nx = o.x + lean * (k + 1) / 3, nz = o.z + lz * (k + 1) / 3; R.extrude(sc, { pts: [[px - .45, pz - .45], [px + .45, pz - .45], [px + .45, pz + .45], [px - .45, pz + .45]], y: py, h: h / 3, col: o.trunk || '#9C7A63', cast: true, lw: .7 }); px = nx; pz = nz; py += h / 3; }
    const T = [px, py, pz], n = 7;
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2 + r() * .4, L = 6 + r() * 2.5, droop = 2.5 + r() * 2;
      const tip = [px + Math.cos(a) * L, py - droop, pz + Math.sin(a) * L], mid = [px + Math.cos(a) * L * .5, py + .6, pz + Math.sin(a) * L * .5];
      const side = [-Math.sin(a) * 1.3, 0, Math.cos(a) * 1.3];
      R.flat(sc, { col: i % 2 ? (o.col || '#5FA88C') : (o.col2 || '#4E9479'), lw: .6, c: [px, py - 1, pz] }, [T, add(mid, side), tip, sub(mid, side)]);
    }
  };
  R.oak = (sc, o) => { const s = o.s || 1; R.cyl(sc, { x: o.x, z: o.z, r: .7 * s, h: 3 * s, n: 5, col: o.trunk || '#8B6E5C', lw: .7 }); R.dome(sc, { x: o.x, z: o.z, y: 2.6 * s, r: 5.5 * s, ry: 4.2 * s, n: 7, rings: 2, full: true, col: o.col || '#7FA66B', twist: true, lw: .9 }); };
  R.cypress = (sc, o) => { const s = o.s || 1; R.cone(sc, { x: o.x, z: o.z, y: 0, r: 2.2 * s, h: 15 * s, n: 6, col: o.col || '#4F7F66', lw: .8 }); };
  R.shrub = (sc, o) => R.dome(sc, { x: o.x, z: o.z, r: o.r || 1.6, ry: (o.r || 1.6) * .7, n: 5, rings: 1, col: o.col || '#8FA978', lw: .6, cast: false });

  /* ---------- camera ---------- */
  R.cam = o => Object.assign({ tx: 0, ty: 0, tz: 0, yaw: 0, pitch: .5, dist: 300, fov: 40 }, o);
  R.lerpCam = (a, b, t) => { const o = {}; for (const k in b) o[k] = typeof b[k] === 'number' ? a[k] + (b[k] - a[k]) * t : b[k]; return o; };
  R.ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

  /* ---------- palettes ---------- */
  R.PAL = {
    day: { skyTop: '#B9DFE3', skyBot: '#F6EEE3', haze: '#F1E6E1', far: '#E9D0B5', ink: '#2B2235', shadow: '#5E4F96', shadowA: .24, sun: norm([-.75, .62, .22]), cloud: '#FFFDF8', tint: null, tintA: 0, fogMax: .78, night: false },
    dusk: { skyTop: '#8E84BC', skyBot: '#F7BE9C', haze: '#EDBCA9', far: '#D9A88F', ink: '#2E1F35', shadow: '#55376F', shadowA: .3, sun: norm([-.88, .36, .3]), cloud: '#FBD5C2', tint: hex('#F0957A'), tintA: .13, fogMax: .8, night: false },
    night: { skyTop: '#241C3D', skyBot: '#5D4D84', haze: '#52477A', far: '#3E345E', ink: '#120D1E', shadow: '#0F0A1F', shadowA: .2, sun: norm([.5, .7, .45]), cloud: '#6F6399', tint: hex('#2C2550'), tintA: .52, fogMax: .72, night: true, stars: true }
  };

  /* ---------- render ---------- */
  let shc = null;
  R.render = (ctx, W, H, sc, cam, env) => {
    const P = env.pal, sun = P.sun;
    const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
    const eye = [cam.tx + cam.dist * cp * Math.sin(cam.yaw), cam.ty + cam.dist * sp, cam.tz + cam.dist * cp * Math.cos(cam.yaw)];
    const fw = norm(sub([cam.tx, cam.ty, cam.tz], eye)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
    const F = (H / 2) / Math.tan(cam.fov * Math.PI / 360);
    const cx = W * (env.cx ?? .5), cy = H * (env.cy ?? .5), near = env.near || 1;
    const fogN = env.fogNear ?? 200, fogF = env.fogFar ?? 1400;
    const toCam = p => { const d = sub(p, eye); return [dot(d, rt), dot(d, up), dot(d, fw)]; };
    const pj = c => [cx + c[0] * F / c[2], cy - c[1] * F / c[2]];
    const proj = p => { const c = toCam(p); return c[2] < near ? null : [...pj(c), c[2]]; };
    const clip = pts => {
      const C = pts.map(toCam); if (C.every(c => c[2] >= near)) return C.map(pj);
      const out = [];
      for (let i = 0; i < C.length; i++) { const a = C[i], b = C[(i + 1) % C.length], ia = a[2] >= near, ib = b[2] >= near; if (ia) out.push(a); if (ia !== ib) { const t = (near - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, near]); } }
      return out.length >= 3 ? out.map(pj) : null;
    };
    const ink = hex(P.ink), shadowC = hex(P.shadow), haze = hex(P.haze), white = [255, 255, 255];
    const fogT = z => { const t = Math.max(0, Math.min(1, (z - fogN) / (fogF - fogN))); return Math.pow(t, 1.15) * P.fogMax; };
    const tone = (c, n, emis) => {
      if (emis) return c;
      const k = dot(n, sun); let o = k > .5 ? (k > .82 ? mix(c, white, .07) : c) : k > .08 ? mix(c, shadowC, .19) : mix(c, shadowC, .4);
      if (P.tint) o = mix(o, P.tint, P.tintA);
      return o;
    };
    const q = env.quality ?? 1, lwK = env.lw || 1;
    const lineW = z => Math.max(.45, Math.min(2.7, 1.9 * Math.pow(220 / Math.max(z, 1), .55))) * lwK;

    /* sky */
    const hd = norm([fw[0], 0, fw[2]]), hc = [dot(hd, rt), dot(hd, up), dot(hd, fw)];
    const hy = hc[2] > .01 ? cy - hc[1] / hc[2] * F : -1e4;
    const g = ctx.createLinearGradient(0, Math.min(hy - H * .9, 0), 0, hy);
    g.addColorStop(0, P.skyTop); g.addColorStop(1, P.skyBot);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, Math.max(0, Math.min(H, hy + 2)));
    if (hy < H) { ctx.fillStyle = css(mix(hex(P.far), haze, P.fogMax)); ctx.fillRect(0, Math.max(0, hy), W, H - Math.max(0, hy)); }
    if (env.sky !== false && hy > 0) {
      if (P.stars) { const r = rng(7); ctx.fillStyle = 'rgba(255,248,235,.85)'; for (let i = 0; i < 140; i++) { const a = r() * Math.PI * 2, e = .05 + r() * .9; const p = proj(add(eye, mul([Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], 3000))); if (p && p[1] < hy) { const s = r() < .15 ? 2.4 : 1.3; ctx.fillRect(p[0], p[1], s, s); } } }
      (env.clouds || []).forEach(cl => {
        const d = [Math.sin(cl.a) * Math.cos(cl.e), Math.sin(cl.e), -Math.cos(cl.a) * Math.cos(cl.e)];
        const p = proj(add(eye, mul(d, 2000))); if (!p) return;
        const s = cl.s * F / 1000, r = rng(cl.seed || 3), blobs = [];
        for (let i = 0; i < (cl.n || 5); i++) blobs.push([p[0] + (i - (cl.n || 5) / 2) * s * .55 + (r() - .5) * s * .3, p[1] - r() * s * .25, s * (.35 + r() * .3), s * (.16 + r() * .12)]);
        ctx.save(); ctx.lineWidth = 2.2; ctx.strokeStyle = rgba(ink, .55);
        blobs.forEach(b => { ctx.beginPath(); ctx.ellipse(b[0], b[1], b[2], b[3], 0, 0, 7); ctx.stroke(); });
        ctx.fillStyle = P.cloud; blobs.forEach(b => { ctx.beginPath(); ctx.ellipse(b[0], b[1], b[2] - .4, b[3] - .4, 0, 0, 7); ctx.fill(); });
        ctx.fillRect(blobs[0][0], p[1] - s * .02, blobs[blobs.length - 1][0] - blobs[0][0], s * .17);
        ctx.restore();
      });
    }

    /* ground layer */
    const drawDots = (f, a) => {
      if (!f.dots || !q) return;
      ctx.fillStyle = rgba(ink, a);
      for (const d of f.dots) { const c = toCam(d); if (c[2] < near) continue; const s = Math.min(2.2, F * .14 / c[2]); if (s < .35) continue; const x = cx + c[0] * F / c[2], y = cy - c[1] * F / c[2]; if (x < -4 || x > W + 4 || y < -4 || y > H + 4) continue; if (f.dash) ctx.fillRect(x - s * 1.6, y, s * 3.2, Math.max(.8, s * .45)); else ctx.fillRect(x, y, s * 1.5, s * .9); }
    };
    const path = pts => { ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]); ctx.closePath(); };
    for (const f of sc.ground) {
      const s = clip(f.p); if (!s) continue;
      const zc = toCam(avg(f.p))[2];
      ctx.fillStyle = css(mix(tone(f.col, f.n, f.emis), haze, fogT(Math.max(zc, 1)))); path(s); ctx.fill();
      if (f.line) { ctx.strokeStyle = rgba(ink, .55 * (1 - fogT(zc))); ctx.lineWidth = lineW(zc) * .8; ctx.stroke(); }
    }
    /* cast shadows */
    if (env.shadows !== false) {
      if (!shc) shc = document.createElement('canvas');
      if (shc.width !== ctx.canvas.width || shc.height !== ctx.canvas.height) { shc.width = ctx.canvas.width; shc.height = ctx.canvas.height; }
      const s2 = shc.getContext('2d'); s2.setTransform(ctx.getTransform()); s2.clearRect(0, 0, W, H); s2.fillStyle = P.shadow;
      const key = sun.join(',');
      for (const p of sc.prims) {
        if (!p.cast) continue;
        if (p._shk !== key) {
          const pts = []; p.faces.forEach(f => f.p.forEach(v => { const t = (v[1] - (p.floorY || 0)) / sun[1]; pts.push([v[0] - sun[0] * t, v[2] - sun[2] * t]); }));
          p._sh = hull(pts).map(h => [h[0], (p.floorY || 0) + .08, h[1]]); p._shk = key;
        }
        const s = clip(p._sh); if (!s) continue;
        s2.beginPath(); s2.moveTo(s[0][0], s[0][1]); for (let i = 1; i < s.length; i++) s2.lineTo(s[i][0], s[i][1]); s2.closePath(); s2.fill();
      }
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = P.shadowA; ctx.drawImage(shc, 0, 0); ctx.restore();
    }
    for (const f of sc.ground) { const zc = toCam(avg(f.p))[2]; drawDots(f, .42 * (1 - fogT(zc))); }

    /* prims + sprites, back to front */
    const items = [];
    for (const p of sc.prims) { const c = toCam(p.c); items.push([p.layer === 0 ? 1e9 + c[2] : Math.hypot(...sub(p.c, eye)), p, c[2]]); }
    for (const s of sc.sprites) { const c = toCam([s.x, s.y || 0, s.z]); if (c[2] > near) items.push([Math.hypot(...sub([s.x, (s.y || 0) + 1, s.z], eye)), s, c[2], 1]); }
    items.sort((a, b) => b[0] - a[0]);
    const hits = [];
    const buckets = new Map();
    const strokeBuckets = col => { buckets.forEach((pth, w) => { ctx.lineWidth = w; ctx.strokeStyle = col; ctx.stroke(pth); }); buckets.clear(); };
    const edge = (A, B, w, seed, brk) => {
      const r = rng(seed), ww = Math.round(w * (.6 + r() * .75) * 4) / 4 || .25;
      let pth = buckets.get(ww); if (!pth) { pth = new Path2D(); buckets.set(ww, pth); }
      const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
      if (brk && L > 46 && r() < .3) { const t = .3 + r() * .4, gp = Math.min(7, L * .07) / L; pth.moveTo(A[0], A[1]); pth.lineTo(A[0] + (B[0] - A[0]) * (t - gp), A[1] + (B[1] - A[1]) * (t - gp)); pth.moveTo(A[0] + (B[0] - A[0]) * (t + gp), A[1] + (B[1] - A[1]) * (t + gp)); pth.lineTo(B[0], B[1]); }
      else { pth.moveTo(A[0], A[1]); pth.lineTo(B[0], B[1]); }
    };
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [, it, zc, isSprite] of items) {
      if (isSprite) { const p = proj([it.x, it.y || 0, it.z]); if (p) it.draw(ctx, p[0], p[1], F / p[2], env); continue; }
      const pm = it, ft = fogT(zc), hl = env.hover && pm.id === env.hover, sel = env.sel && pm.sel === env.sel;
      const w = lineW(zc) * pm.lw;
      const vis = new Set();
      for (const f of pm.faces) {
        const v0 = sub(eye, f.p[0]);
        let n = f.n;
        if (f.ds) { if (dot(n, v0) < 0) n = mul(n, -1); }
        else if (dot(n, v0) <= 0) continue;
        const s = clip(f.p); if (!s) continue;
        vis.add(f);
        let c = tone(f.col, n, f.emis);
        if (hl || sel) c = mix(c, [255, 244, 220], .16);
        ctx.fillStyle = css(mix(c, haze, ft)); path(s); ctx.fill();
        if (pm.id && env.hits !== false) hits.push({ id: pm.id, poly: s });
        drawDots(f, .3 * (1 - ft));
        const C = f.p.map(toCam);
        for (let i = 0; i < f.p.length; i++) {
          const j = (i + 1) % f.p.length; if (C[i][2] < near || C[j][2] < near) continue;
          if (f.nb && f.nb[i]) { const m = mul(add(f.p[i], f.p[j]), .5); if (dot(f.nb[i], sub(eye, m)) > 0) continue; }
          if (f.noEdge && f.noEdge[i]) continue;
          edge(pj(C[i]), pj(C[j]), w, hash(...f.p[i], ...f.p[j]) ^ hash(...f.p[j], ...f.p[i]), q);
        }
      }
      for (const d of pm.decals) {
        if (!vis.has(d.parent)) continue;
        const s = clip(d.p); if (!s) continue;
        const lit = P.night && d.lit; let c = lit ? d.lit : d.emis ? d.col : tone(d.col, d.n, false);
        ctx.fillStyle = css(mix(c, haze, ft * (lit ? .45 : 1))); path(s); ctx.fill();
        if (!d.noLine && q) { const C = d.p.map(toCam); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; if (C[i][2] < near || C[j][2] < near) continue; edge(pj(C[i]), pj(C[j]), w * (d.thin ? .45 : .8), hash(...d.p[i]), false); } }
      }
      strokeBuckets(rgba(mix(ink, haze, ft * .92), hl ? 1 : .92));
      if (pm.after) pm.after(ctx, proj, env, F);
    }
    return { hits, proj, eye, F, hy };
  };
  function hull(pts) {
    pts = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const p of pts) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], p) <= 0) hi.pop(); hi.push(p); }
    hi.pop(); lo.pop(); return lo.concat(hi);
  }
  R.hull = hull;
  R.inPoly = (x, y, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
})();
