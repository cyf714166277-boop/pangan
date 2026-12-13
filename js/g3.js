/* 盘感 · G3: three.js stage for the flat-colour world.
   Geometry comes from G3W builders (the same ones that drew the approved concept sketches).
   Colour pass: baked two-step light (vertex colours), opaque projected shadows, distance haze, far layer line-only.
   Line pass: ink from an id/normal/depth buffer — silhouettes, light/shade creases and folds; width falls off with depth,
   lines break now and then. Everything merges into a handful of draw calls. */
(function () {
  const T = window.THREE, K = window.G3K, W = window.G3W;
  const G3 = window.G3 = { ok: false };
  if (!T || !K || !W) return;
  try { const c = document.createElement('canvas'); if (!(c.getContext('webgl2') || c.getContext('webgl'))) return; } catch (e) { return; }
  G3.ok = true;
  if (T.ColorManagement) T.ColorManagement.enabled = false;
  const { V, PAL, mix, role } = K, INK = '#2B2235';
  const hex3 = h => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
  const clipY0 = v => { const out = []; for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], ia = a[1] >= 0, ib = b[1] >= 0; if (ia) out.push(a); if (ia !== ib) { const t = (0 - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, 0, a[2] + (b[2] - a[2]) * t]); } } return out; };

  /* ---------- geometry from a G3K Scene ---------- */
  function Buf() { this.p = []; this.c = []; this.n = []; this.f = []; this.k = []; }
  Buf.prototype.tri = function (a, b, c, col, n, flag, kind) { this.p.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { this.c.push(...col); this.n.push(...n); this.f.push(flag); this.k.push(kind); } };
  Buf.prototype.poly = function (v, col, n, flag, kind) { for (let i = 1; i < v.length - 1; i++) this.tri(v[0], v[i], v[i + 1], col, n, flag, kind); };
  Buf.prototype.geo = function () {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('aFlag', new T.Float32BufferAttribute(this.f, 1)); g.setAttribute('aKind', new T.Float32BufferAttribute(this.k, 1));
    g.computeBoundingSphere(); return g;
  };
  // kind: 0 solid (fog .82, line-only far), 1 ground (fog .5), 2 unfogged (glow, base ground, clouds)
  function build(sc, palKey, o = {}) {
    const P = PAL[palKey], L = V.norm(P.L), toL = V.mul(L, -1);
    const ground = new Buf(), shadow = new Buf(), solid = new Buf(), decal = new Buf(), dark = hex3(P.dark);
    let nid = 1; const sidMap = {};
    const idOf = p => { if (p.sid) { if (!sidMap[p.sid]) sidMap[p.sid] = (nid++ % 500) + 1; return sidMap[p.sid]; } return (nid++ % 500) + 1; };
    const grounds = sc.polys.filter(p => p.ground).sort((a, b) => (a.order || 0) - (b.order || 0));
    grounds.forEach(p => { const nofog = p.nofog || !p.order; ground.poly(p.v, hex3(role(P, p.col)), [0, 1, 0], 0, nofog ? 2 : 1); });
    // sand marks as short dashes on the ground
    (sc.sand || []).forEach(([x, z, k, col]) => { if (k > .3) return; const len = .5 + k * 2, w = .14; ground.poly([[x, 0, z - w], [x + len, 0, z - w], [x + len, 0, z + w], [x, 0, z + w]], hex3(role(P, col)), [0, 1, 0], 0, 1); });
    sc.polys.forEach(p => {
      if (p.ground) return;
      let v = p.buried ? clipY0(p.v) : p.v; if (v.length < 3) return;
      let n = p.n || [0, 1, 0];
      const c = role(P, p.col);
      let d = V.dot(n, toL); if (p.flat) d = Math.abs(d);
      const lit = p.glow ? 1 : d > .15 ? 1 : 0;
      const col = hex3(p.glow ? (p.glowCol || c) : lit ? c : mix(mix(c, P.dark, .62), INK, .12));
      const id = p.decal ? (nid++ % 500) + 1 : idOf(p), flag = id * 4 + (p.rock ? 2 : 0) + lit;
      const kind = p.glow || p.nofogObj ? 2 : p.fogK ? 1 : 0;
      (p.decal ? decal : solid).poly(v, col, n, flag, kind);
      if (!p.noShadow && !p.decal && o.shadows !== false) { const sv = v.map(q => [q[0] - L[0] * (q[1] / -L[1]), 0, q[2] - L[2] * (q[1] / -L[1])]); shadow.poly(sv, dark, [0, 1, 0], 0, 1); }
    });
    // free lines (ropes, wires, hands of the clock)
    const lp = [], lc = [];
    (sc.lines || []).forEach(l => { const col = hex3(l.col ? role(P, l.col) : INK); for (let i = 0; i < l.pts.length - 1; i++) { lp.push(...l.pts[i], ...l.pts[i + 1]); lc.push(...col, ...col); } });
    return { ground, shadow, solid, decal, lp, lc, P, palKey, polys: sc.polys.length };
  }

  /* ---------- materials ---------- */
  const VS = `attribute float aFlag; attribute float aKind; varying vec3 vC; varying float vK; varying vec3 vMV; varying vec3 vN; varying float vF;
    void main(){ vC=color; vK=aKind; vF=aFlag; vN=normalize(normalMatrix*normal); vec4 mv=modelViewMatrix*vec4(position,1.); vMV=mv.xyz; gl_Position=projectionMatrix*mv; }`;
  const FS_COL = `uniform vec3 sky; uniform float fogN, fogF, lineOnly; varying vec3 vC; varying float vK; varying vec3 vMV; varying vec3 vN; varying float vF;
    void main(){ float d=length(vMV); float t=clamp((d-fogN)/(fogF-fogN),0.,1.); vec3 c=vC;
      if(vK<.5){ c=mix(vC,sky,t*.82); if(d>lineOnly) c=sky; } else if(vK<1.5){ c=mix(vC,sky,t*.5); }
      gl_FragColor=vec4(c,1.); }`;
  // id/normal/depth buffer: octahedral view normal (xy), linear view depth (z), flag (w). Depth is written here, not read
  // back from a depth texture, because some GPUs sample depth textures at low precision, which inked whole faces with dots.
  const FS_NID = `varying vec3 vMV; varying vec3 vN; varying float vF; varying float vK;
    void main(){ vec3 n=normalize(vN); if(!gl_FrontFacing) n=-n; n/=abs(n.x)+abs(n.y)+abs(n.z);
      vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); gl_FragColor=vec4(e,-vMV.z,vF); }`;
  const FS_NID0 = `void main(){ gl_FragColor=vec4(0.); }`;
  const LVS = `varying vec3 vC; varying vec3 vMV; void main(){ vC=color; vec4 mv=modelViewMatrix*vec4(position,1.); vMV=mv.xyz; gl_Position=projectionMatrix*mv; }`;
  const LFS = `uniform vec3 sky; uniform float fogN, fogF; varying vec3 vC; varying vec3 vMV; void main(){ float d=length(vMV); float t=clamp((d-fogN)/(fogF-fogN),0.,1.); gl_FragColor=vec4(mix(vC,sky,t*.7),1.); }`;
  const QVS = `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`;
  const QFS = `uniform sampler2D tCol, tNid; uniform vec2 res; uniform float near, far, fogN, fogF, lineOnly, px, lineK; uniform vec3 ink, sky; varying vec2 vUv;
    vec3 dec(vec2 e){ vec3 n=vec3(e,1.-abs(e.x)-abs(e.y)); if(n.z<0.) n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.); return normalize(n); }
    float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
    void main(){
      vec4 c=texture2D(tCol,vUv); vec4 a=texture2D(tNid,vUv); bool bgA=a.z<=0.;
      float da=bgA?1e9:a.z; vec3 nA=dec(a.xy); float r=mix(1.7,.65,clamp(da/(fogF*.55),0.,1.))*px*lineK;
      float idA=floor(a.w/4.+.01), litA=mod(floor(a.w+.01),2.), rockA=mod(floor(a.w/2.+.01),2.);
      bool e=false; vec2 o[4]; o[0]=vec2(r,0.); o[1]=vec2(0.,r); o[2]=vec2(-r,0.); o[3]=vec2(0.,-r);
      for(int i=0;i<4;i++){
        vec2 uv=vUv+o[i]/res; vec4 b=texture2D(tNid,uv); bool bgB=b.z<=0.; float db=bgB?1e9:b.z;
        if(bgA) continue;
        if(bgB){ e=true; continue; }
        if(db>da*1.03+.4){ e=true; continue; }            // depth step: ink on the nearer side
        if(i>1) continue;                                  // the rest: one side only
        if(db<da*.97-.4) continue;
        float idB=floor(b.w/4.+.01), litB=mod(floor(b.w+.01),2.);
        if(idA>.5 && abs(idB-idA)>.5) e=true;
        else if(idA>.5 && litB!=litA) e=true;
        else if(idA>.5 && dot(nA,dec(b.xy))<(rockA>.5?.35:.94)) e=true;
      }
      if(e && h(floor(gl_FragCoord.xy/(18.*px)))<.045) e=false;
      if(e){ float t=clamp((da-fogN)/(fogF-fogN),0.,1.); c.rgb=mix(ink,sky,da>lineOnly?.45:t*.7); }
      gl_FragColor=vec4(c.rgb,1.);
    }`;

  /* ---------- stage ---------- */
  function Stage(canvas, opt = {}) {
    this.cv = canvas; this.opt = opt;
    this.r = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
    this.r.autoClear = true; this.r.outputColorSpace = T.LinearSRGBColorSpace; this.dpr = Math.min(2, window.devicePixelRatio || 1); this.r.setPixelRatio(1);
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(40, 1, opt.near || .4, opt.far || 3200);
    this.U = { sky: { value: new T.Color() }, fogN: { value: 140 }, fogF: { value: 520 }, lineOnly: { value: 560 } };
    this.mCol = { ground: this.mat(FS_COL, { depthTest: false, depthWrite: false }), solid: this.mat(FS_COL, {}), decal: this.mat(FS_COL, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) };
    this.mNid = { ground: this.mat(FS_NID0, { depthTest: false, depthWrite: false }), solid: this.mat(FS_NID, {}), decal: this.mat(FS_NID, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) };
    this.mLine = new T.ShaderMaterial({ vertexShader: LVS, fragmentShader: LFS, uniforms: this.U, vertexColors: true });
    this.qU = { tCol: { value: null }, tNid: { value: null }, res: { value: new T.Vector2() }, near: { value: .4 }, far: { value: 3200 }, fogN: this.U.fogN, fogF: this.U.fogF, lineOnly: this.U.lineOnly, px: { value: 1 }, lineK: { value: opt.lineK || 1 }, ink: { value: new T.Color(INK) }, sky: this.U.sky };
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ vertexShader: QVS, fragmentShader: QFS, uniforms: this.qU, depthTest: false, depthWrite: false }));
    this.qScene = new T.Scene(); this.qScene.add(this.quad); this.qCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.dyn = new T.Group(); this.scene.add(this.dyn);
    this.size(canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight);
  }
  Stage.prototype.mat = function (fs, o) { return Object.assign(new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: this.U, vertexColors: true, side: T.DoubleSide }), o); };
  Stage.prototype.size = function (w, h) {
    this.w = w; this.h = h; const d = this.dpr, W = Math.round(w * d), H = Math.round(h * d);
    this.r.setSize(W, H, false); this.cv.style.width = w + 'px'; this.cv.style.height = h + 'px';
    if (this.rtC) { this.rtC.dispose(); this.rtN.dispose(); }
    const fl = this.r.extensions.has('EXT_color_buffer_float') ? T.FloatType : T.HalfFloatType, NF = T.NearestFilter;
    this.rtC = new T.WebGLRenderTarget(W, H, { depthBuffer: true });
    this.rtN = new T.WebGLRenderTarget(W, H, { type: fl, depthBuffer: true, minFilter: NF, magFilter: NF, generateMipmaps: false });
    this.qU.res.value.set(W, H); this.qU.px.value = d; this.qU.tCol.value = this.rtC.texture; this.qU.tNid.value = this.rtN.texture;
  };
  Stage.prototype.clear = function () { if (this.root) { this.scene.remove(this.root); this.root.traverse(o => o.geometry && o.geometry.dispose()); } this.root = null; };
  Stage.prototype.set = function (B, fog) {
    this.clear(); const root = this.root = new T.Group();
    const add = (buf, key, order) => { if (!buf.p.length) return; const m = new T.Mesh(buf.geo(), this.mCol[key]); m.userData.key = key; m.renderOrder = order; m.frustumCulled = false; root.add(m); };
    add(B.ground, 'ground', 0); add(B.shadow, 'ground', 1); add(B.solid, 'solid', 2); add(B.decal, 'decal', 3);
    if (B.lp.length) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(B.lp, 3)); g.setAttribute('color', new T.Float32BufferAttribute(B.lc, 3)); const l = new T.LineSegments(g, this.mLine); l.userData.line = true; l.renderOrder = 4; l.frustumCulled = false; root.add(l); }
    this.scene.add(root);
    this.U.sky.value.set(B.P.sky); this.r.setClearColor(B.P.sky, 1);
    this.U.fogN.value = fog[0]; this.U.fogF.value = fog[1]; this.U.lineOnly.value = fog[2] || fog[1] * 1.05;
    if (B.stars) this.stars(B.P);
    this.B = B;
  };
  Stage.prototype.stars = function () { const p = []; for (let i = 0; i < 260; i++) { const a = Math.random() * 6.283, e = .15 + Math.random() * .9; p.push(Math.cos(a) * Math.cos(e) * 2000, Math.sin(e) * 2000, Math.sin(a) * Math.cos(e) * 2000); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); const s = new T.Points(g, new T.PointsMaterial({ color: 0xffffff, size: 2.2 * this.dpr, sizeAttenuation: false, fog: false })); s.userData.line = true; s.frustumCulled = false; this.root.add(s); };
  // a movable object (the traveller) built from a G3K scene, with a ground blob shadow
  Stage.prototype.actor = function (sc, palKey) {
    const B = build(sc, palKey, { shadows: false }), g = new T.Group();
    const m = new T.Mesh(B.solid.geo(), this.mCol.solid); m.userData.key = 'solid'; m.renderOrder = 2; g.add(m);
    const sh = new Buf(), d = hex3(PAL[palKey].dark), n = 12, pts = Array.from({ length: n }, (_, i) => [Math.cos(i / n * 6.283) * .7 + .35, .02, Math.sin(i / n * 6.283) * .35]); sh.poly(pts, d, [0, 1, 0], 0, 1);
    const s = new T.Mesh(sh.geo(), this.mCol.ground); s.userData.key = 'ground'; s.renderOrder = 1; g.add(s);
    this.dyn.add(g); return g;
  };
  // orbit camera {tx,ty,tz,yaw,pitch,dist,fov} + screen shift env {cx,cy}
  Stage.prototype.setCam = function (c, env) {
    const cam = this.cam, cp = Math.cos(c.pitch);
    cam.fov = c.fov || 40; cam.aspect = this.w / this.h; cam.near = this.opt.near || Math.max(.3, c.dist / 250); cam.far = this.opt.far || 3200;
    cam.position.set(c.tx + c.dist * Math.sin(c.yaw) * cp, c.ty + c.dist * Math.sin(c.pitch), c.tz + c.dist * Math.cos(c.yaw) * cp);
    cam.lookAt(c.tx, c.ty, c.tz);
    const ex = env ? (.5 - env.cx) * this.w : 0, ey = env ? (.5 - env.cy) * this.h : 0;
    if (ex || ey) cam.setViewOffset(this.w, this.h, ex, ey, this.w, this.h); else cam.clearViewOffset();
    cam.updateProjectionMatrix(); this.qU.near.value = cam.near; this.qU.far.value = cam.far;
  };
  Stage.prototype.render = function () {
    const r = this.r, objs = []; r.info.autoReset = false; r.info.reset(); this.scene.traverse(o => { if (o.isMesh || o.isLineSegments || o.isPoints) objs.push(o); });
    objs.forEach(o => { if (o.userData.key) o.material = this.mCol[o.userData.key]; o.visible = true; });
    r.setRenderTarget(this.rtC); r.setClearColor(this.U.sky.value, 1); r.render(this.scene, this.cam);
    objs.forEach(o => { if (o.userData.key) o.material = this.mNid[o.userData.key]; if (o.userData.line) o.visible = false; });
    r.setRenderTarget(this.rtN); r.setClearColor(0x000000, 0); r.render(this.scene, this.cam);
    objs.forEach(o => { if (o.userData.key) o.material = this.mCol[o.userData.key]; o.visible = true; });
    r.setRenderTarget(null); r.render(this.qScene, this.qCam);
    this.calls = r.info.render.calls;
  };
  Stage.prototype.proj = function (p) { const v = new T.Vector3(p[0], p[1], p[2]).project(this.cam); if (v.z > 1 || v.z < -1) return null; const d = this.cam.position.distanceTo(new T.Vector3(p[0], p[1], p[2])); return [(v.x * .5 + .5) * this.w, (-v.y * .5 + .5) * this.h, d]; };
  Stage.prototype.dispose = function () { this.clear(); this.rtC.dispose(); this.rtN.dispose(); this.r.dispose(); try { this.r.forceContextLoss(); } catch (e) { } };
  Stage.prototype.stats = function () { let tris = 0; this.scene.traverse(o => { if (o.isMesh) tris += o.geometry.attributes.position.count / 3; }); return { tris, calls: this.calls }; };

  // camera from an eye/target pair, in the orbit form the UI tweens
  G3.camFrom = (eye, target, fov) => { const d = V.sub(eye, target), dist = Math.hypot(d[0], d[1], d[2]); return { tx: target[0], ty: target[1], tz: target[2], yaw: Math.atan2(d[0], d[2]), pitch: Math.asin(d[1] / dist), dist, fov: fov || 40 }; };
  G3.Stage = Stage; G3.build = build; G3.Buf = Buf;
  // cache built worlds per time of day
  const cache = {};
  function clouds(sc, tod) { // flat cloud bands far out, ink-outlined, never fogged
    const P = PAL[tod], R = K.rng(17); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + R() * .4, d = 1000 + R() * 300, y = 170 + R() * 160, w = 160 + R() * 180, h = w * .12, cx = Math.cos(a) * d, cz = Math.sin(a) * d, tx = -Math.sin(a), tz = Math.cos(a);
      const pts = []; const n = 9; for (let k = 0; k <= n; k++) { const u = k / n - .5; pts.push([cx + tx * u * w, y + Math.sin(k / n * Math.PI) * h * (1 + .35 * Math.sin(k * 2.1 + i)), cz + tz * u * w]); }
      pts.push([cx + tx * w * .5, y - h * .1, cz + tz * w * .5], [cx - tx * w * .5, y - h * .1, cz - tz * w * .5]);
      sc.card(pts.reverse(), P.cloud, { nofogObj: true, noShadow: true, line: .8 }); } return sc; }
  G3.world = tod => cache[tod] || (cache[tod] = Object.assign(build(clouds(W.world(tod), tod), tod), { stars: tod === 'night' }));
  G3.interior = (id) => { const f = W.INTERIORS[id]; if (!f) return null; const pal = id === 'home' || id === 'academy' ? 'warm' : 'interior'; return build(f(), pal); };
})();
