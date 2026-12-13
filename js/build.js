/* 钱路城 v5 · build: the seven landmarks, each modelled on the real US district that does that job.
   Original low-poly interpretations, no logos. Units ≈ metres / 2. */
(function () {
  const R = Q.R;
  const B = Q.BUILD = {};
  const WIN = (col, lit, o) => Object.assign({ col, lit, dx: 5.5, dy: 5.5 }, o || {});

  /* 书院 · 加州 Palo Alto 校园：砂岩拱廊、红瓦、钟塔 */
  B.academy = (sc, x, z) => {
    const id = 'academy', stone = '#EBC892', roof = '#D4674A';
    R.box(sc, { id, x, z: z - 12, w: 62, d: 22, h: 15, col: stone, win: WIN('#8E6A55', '#FFD88A', { sides: [0, 2], dx: 7, from: 4, top: 4, fh: .6 }) });
    R.gable(sc, { id, x, z: z - 12, y: 15, w: 64, d: 24, h: 7, col: roof, end: stone });
    for (let i = 0; i < 10; i++) R.box(sc, { id, x: x - 29 + i * 6.4, z: z + 2, w: 1.6, d: 1.6, h: 8, col: stone, lw: .8 });
    R.box(sc, { id, x, z: z + 1, w: 62, d: 6, y: 8, h: 1.4, col: stone, lw: .8 });
    R.gable(sc, { id, x, z: z + 1, y: 9.4, w: 62, d: 6.4, h: 2.6, col: roof, end: stone, lw: .8 });
    R.box(sc, { id, x, z: z + 3, w: 16, d: 6, h: 21, col: '#F1D3A2', bands: [[6, 7, '#C79B6E'], [14, 15.2, '#C79B6E']] });
    R.gable(sc, { id, x, z: z + 3, y: 21, w: 16, d: 6.6, h: 6, axis: 'z', col: roof, end: '#F1D3A2' });
    // bell tower
    R.box(sc, { id, x: x + 38, z: z - 22, w: 9, d: 9, h: 48, col: '#EED2A3', win: WIN('#7E5B49', '#FFD88A', { strips: 2, dx: 99, from: 30, top: 6 }) });
    R.box(sc, { id, x: x + 38, z: z - 22, y: 48, w: 11, d: 11, h: 7, col: '#F3DDB4', win: WIN('#5C4436', '#FFE3A3', { dx: 3.4, from: 1.2, top: 1.2, fw: .55, fh: .9, litP: 1 }) });
    R.dome(sc, { id, x: x + 38, z: z - 22, y: 55, r: 6, ry: 7, n: 8, rings: 2, col: roof });
  };

  /* 创投街 · 加州 Sand Hill Road：低矮的中世纪现代风办公亭 + 车库 */
  B.vc = (sc, x, z) => {
    const id = 'vc';
    R.box(sc, { id, x, z, w: 34, d: 18, h: 6.5, col: '#86C1BB', top: '#F2E7D6', win: WIN('#F4EDE0', '#FFE7A8', { dx: 4, from: .6, top: .6, fw: .12, fh: 1, litP: 0, sides: [2] }) });
    R.box(sc, { id, x, z, y: 6.5, w: 40, d: 24, h: 1.1, col: '#F7EDDF', lw: .9 });
    R.box(sc, { id, x: x + 26, z: z - 18, w: 22, d: 14, h: 5.6, col: '#E9A07F', top: '#F2E7D6' });
    R.box(sc, { id, x: x + 26, z: z - 18, y: 5.6, w: 27, d: 18, h: 1, col: '#F7EDDF', lw: .9 });
    // the garage where it all starts
    R.box(sc, { id, x: x - 26, z: z + 16, w: 11, d: 12, h: 6, col: '#F2D6A9', bands: [[.6, 4.8, '#C9B9A0']] });
    R.gable(sc, { id, x: x - 26, z: z + 16, y: 6, w: 12, d: 13, h: 4, axis: 'z', col: '#8B6A5C', end: '#F2D6A9' });
    [[x - 14, z + 18], [x + 10, z + 16], [x + 44, z - 4], [x - 6, z - 20]].forEach(([a, b], i) => R.oak(sc, { x: a, z: b, s: .9 + i * .08 }));
  };

  /* 我的小屋 · 旧金山 Alamo Square 彩色维多利亚排屋 */
  B.home = (sc, x, z) => {
    const id = 'home', C = ['#C6B0E0', '#A8D7C0', '#F5C39F', '#F2A6B6', '#F2DE97'];
    C.forEach((c, i) => {
      const hx = x - 18 + i * 9, hz = z - i * 1.6, h = 12 + (i % 2) * 1.5, me = i === 2;
      R.box(sc, { id, sel: me ? 'me' : null, x: hx, z: hz, w: 8.4, d: 14, h, col: c, win: WIN('#4B4766', '#FFD27A', { sides: [2], dx: 4.2, from: 2.4, top: 2.2, dy: 5, fw: .5, litP: me ? 1 : .5 }) });
      R.gable(sc, { id, x: hx, z: hz, y: h, w: 8.8, d: 14.4, h: 6, axis: 'z', col: R.mix(R.hex(c), [60, 40, 80], .35), end: c });
      R.box(sc, { id, x: hx + 1.4, z: hz + 7.8, w: 4.2, d: 1.8, y: 2, h: 7, col: c, lw: .8 });
    });
    R.cypress(sc, { x: x + 30, z: z - 14, s: 1.1 }); R.cypress(sc, { x: x + 35, z: z - 8 }); R.cypress(sc, { x: x - 30, z: z - 12, s: 1.2 });
  };

  /* 量化工坊 · 芝加哥 LaSalle 街期货交易大楼：装饰艺术风退台 + 铜绿金字塔顶 */
  B.quant = (sc, x, z) => {
    const id = 'quant', st = '#D6CEC2', st2 = '#E2DBD0';
    R.box(sc, { id, x: x - 21, z, w: 12, d: 26, h: 18, col: st2, win: WIN('#4B4766', '#FFD88A', { dx: 4.5 }) });
    R.box(sc, { id, x: x + 21, z, w: 12, d: 26, h: 18, col: st2, win: WIN('#4B4766', '#FFD88A', { dx: 4.5 }) });
    R.box(sc, { id, x, z, w: 30, d: 28, h: 34, col: st, win: WIN('#4B4766', '#FFD88A', { strips: 5, dx: 99, from: 6, top: 3 }) });
    R.box(sc, { id, x, z, y: 34, w: 23, d: 22, h: 26, col: st2, win: WIN('#4B4766', '#FFD88A', { strips: 4, dx: 99, from: 2, top: 2 }) });
    R.box(sc, { id, x, z, y: 60, w: 17, d: 16, h: 16, col: st, win: WIN('#4B4766', '#FFD88A', { strips: 3, dx: 99, from: 2, top: 2 }) });
    R.pyramid(sc, { id, x, z, y: 76, w: 18, d: 17, h: 15, col: '#5E9F95' });
    R.box(sc, { id, x, z, y: 91, w: 1, d: 1, h: 5, col: '#C79A4A', lw: .6 });
    R.cone(sc, { id, x, z, y: 96, r: 1.2, h: 3, n: 5, col: '#C79A4A', lw: .6 });
    // clock face over the door
    R.box(sc, { id, x, z: z + 14.2, y: 24, w: 6, d: .4, h: 6, col: '#F7EFD9', lw: .7, cast: false });
  };

  /* 观潮塔 · 芝加哥 Wacker Drive 的束筒摩天楼：九根方筒参差而上 */
  B.tide = (sc, x, z) => {
    const id = 'tide', H = [[120, 168, 104], [150, 210, 150], [92, 150, 120]];
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R.box(sc, { id, x: x + (i - 1) * 9, z: z + (j - 1) * 9, w: 9, d: 9, h: H[j][i], col: '#3E3A4C', top: '#5A5570', win: WIN('#5A5671', '#FFE29A', { strips: 2, dx: 99, from: 4, top: 3, litP: .6 }) });
    R.box(sc, { id, x, z: z + 13.6, y: 168, w: 6, d: 1.6, h: 4, col: '#A6D6DD', lw: .7, cast: false });
    R.cyl(sc, { id, x: x - 3, z, y: 210, r: .7, h: 34, n: 5, col: '#E8E2EE', lw: .6 });
    R.cyl(sc, { id, x: x + 3, z, y: 210, r: .7, h: 28, n: 5, col: '#E8E2EE', lw: .6 });
  };

  /* 交易所 · 纽约 Broad Street：六柱神庙立面，夹在华尔街的楼峡里 */
  B.exchange = (sc, x, z) => {
    const id = 'exchange', st = '#ECE1D0';
    R.box(sc, { id, x, z: z - 4, w: 46, d: 30, h: 27, col: st, win: WIN('#6A6479', '#FFD88A', { sides: [0, 1, 3], dx: 6 }) });
    R.box(sc, { id, x, z: z + 13.5, w: 46, d: 9, h: 2.4, col: '#E1D4C0' });
    [-17.5, -10.5, -3.5, 3.5, 10.5, 17.5].forEach(dx => R.cyl(sc, { id, x: x + dx, z: z + 14, y: 2.4, r: 1.55, h: 18.5, n: 8, col: '#F4EBDD', lw: .9 }));
    R.box(sc, { id, x, z: z + 13.5, y: 20.9, w: 46, d: 9, h: 3.6, col: st });
    R.gable(sc, { id, x, z: z + 13.5, y: 24.5, w: 46, d: 9.4, h: 7, axis: 'x', col: '#E7DACA', end: st });
    for (let k = 0; k < 3; k++) R.box(sc, { id, x, z: z + 19 + k * 1.6, w: 46 + k * 3, d: 1.6, y: 0, h: 2 - k * .65, col: '#E6DACA', lw: .7, cast: false });
    // the narrow canyon around it
    const tw = (tx, tz, w, d, h, col, top, kind) => {
      R.box(sc, { x: tx, z: tz, w, d, h, col, win: WIN('#4C4864', '#FFDE96', { strips: Math.max(2, Math.round(w / 6)), dx: 99, from: 5, top: 4, litP: .5 }) });
      if (kind === 'deco') { R.box(sc, { x: tx, z: tz, y: h, w: w * .72, d: d * .72, h: h * .22, col, win: WIN('#4C4864', '#FFDE96', { strips: 2, dx: 99, from: 2, top: 2 }) }); R.pyramid(sc, { x: tx, z: tz, y: h * 1.22, w: w * .5, d: d * .5, h: h * .2, col: top }); R.cyl(sc, { x: tx, z: tz, y: h * 1.42, r: .5, h: h * .12, n: 4, col: top, lw: .5 }); }
      else if (kind === 'step') { R.box(sc, { x: tx, z: tz, y: h, w: w * .66, d: d * .66, h: h * .18, col: top, win: WIN('#4C4864', '#FFDE96', { strips: 2, dx: 99, from: 2, top: 2 }) }); }
    };
    tw(x - 42, z - 8, 22, 22, 78, '#C97B63', '#E8B26A', 'deco');
    tw(x + 42, z - 12, 20, 22, 104, '#9AA5C2', '#D9DEEA', 'step');
    tw(x - 14, z - 44, 26, 18, 118, '#D9CBB6', '#5E9F95', 'deco');
    tw(x + 20, z - 48, 20, 20, 88, '#8F82AA', '#B7A8D2', 'step');
    tw(x + 66, z - 40, 18, 18, 66, '#C9A18E', '#E8C7A6', null);
    tw(x - 66, z - 36, 18, 20, 58, '#B9B4C9', '#E2DDF0', 'step');
  };

  /* 晨报社 · 纽约 Madison Square 的熨斗楼：楔形楼身 + 滚动新闻带 */
  B.news = (sc, x, z) => {
    const id = 'news';
    const pts = [[x - 18, z - 22], [x + 18, z - 22], [x + 1.5, z + 22], [x - 1.5, z + 22]];
    const pr = R.extrude(sc, { id, pts, h: 54, col: '#E8C9B0', win: WIN('#5F566E', '#FFD88A', { dx: 5.4, dy: 6, from: 7, top: 3, fw: .42 }) });
    R.extrude(sc, { id, pts: [[x - 19, z - 23], [x + 19, z - 23], [x + 2, z + 23.4], [x - 2, z + 23.4]], y: 54, h: 2.6, col: '#DDB89D' });
    // zipper band with the day's headline
    const sides = pr.faces.filter(f => f.base);
    sides.forEach(f => { if (f.n[2] > .2) R.decal(pr, f, f.base[0], f.base[1], 0, 1, 2.6, 5.4, '#2B2235', { emis: true, zipper: true }); });
    pr.after = (ctx, proj, env) => {
      const n = Q.D && Q.D.news; if (!n) return;
      const d = pr.decals.find(q => q.zipper && q.parent.n[0] < 0); if (!d) return;
      const P = d.p.map(proj); if (P.some(p => !p)) return;
      let [a, b, c, e] = P; if (b[0] < a[0]) { [a, b, c, e] = [b, a, e, c]; } const ux = b[0] - a[0], uy = b[1] - a[1], vx = e[0] - a[0], vy = e[1] - a[1];
      if (Math.hypot(ux, uy) < 30) return;
      ctx.save(); ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.clip();
      ctx.transform(ux / 400, uy / 400, -vx / 30, -vy / 30, a[0] + vx, a[1] + vy);
      ctx.fillStyle = '#FFCB6B'; ctx.font = '600 22px "Noto Sans SC", sans-serif'; ctx.textBaseline = 'middle';
      const txt = '　' + n.headline + '　·　' + n.items.slice(0, 4).map(i => i.title).join('　·　');
      const off = ((env.t || 0) / 40) % (ctx.measureText(txt).width + 400);
      ctx.fillText(txt, 400 - off, 15);
      ctx.restore();
    };
    // rooftop water tower
    R.cyl(sc, { id, x, z: z - 12, y: 56.6, r: 3, h: 5, n: 8, col: '#9B7B66' });
    R.cone(sc, { id, x, z: z - 12, y: 61.6, r: 3.4, h: 2.6, n: 8, col: '#6E5A55' });
    // newsstand
    R.box(sc, { x: x + 16, z: z + 30, w: 5, d: 3.2, h: 3.2, col: '#3F7F7B' });
    R.box(sc, { x: x + 16, z: z + 31.6, y: 3.2, w: 6, d: 2, h: .4, col: '#E46B4E', lw: .6 });
  };

  /* 宏观钟楼 · 旧金山渡轮大厦式的长厅 + 钟塔（利率与宏观） */
  B.clock = (sc, x, z) => {
    const id = 'clock', st = '#EEE2CF';
    R.box(sc, { id, x, z, w: 76, d: 14, h: 10, col: st, win: WIN('#6C6680', '#FFD88A', { dx: 5, from: 2, top: 2.4, fh: .75, sides: [2] }) });
    R.box(sc, { id, x, z, y: 10, w: 78, d: 16, h: 1.2, col: '#E2D3BC', lw: .8 });
    R.box(sc, { id, x, z, w: 8, d: 8, h: 40, col: st, win: WIN('#6C6680', '#FFD88A', { strips: 1, dx: 99, from: 12, top: 12 }) });
    const top = R.box(sc, { id, x, z, y: 40, w: 9.4, d: 9.4, h: 9, col: '#F3E9D8' });
    top.faces.filter(f => f.base).forEach(f => R.decal(top, f, f.base[0], f.base[1], .18, .82, 41, 48, '#FFF8E6', { emis: true }));
    R.pyramid(sc, { id, x, z, y: 49, w: 9.4, d: 9.4, h: 11, col: '#6B7FAE' });
    R.cyl(sc, { id, x, z, y: 60, r: .3, h: 4, n: 4, col: '#2B2235', lw: .5 });
  };
})();
