/* 钱路城 v5 · look: the traveller and 铜板, flat colour with a lit side and a shade side, inked */
(function () {
  const R = Q.R;
  Q.PAL = Object.assign(Q.PAL || {}, { ink: '#2B2235', brick: '#E0654A', teal: '#3C8C88', mustard: '#F2B544', navy: '#4C5C8F', sage: '#7FA37A', shade: '#5E4F96' });
  const shade = (c, t = .32) => R.css(R.mix(R.hex(c), R.hex('#5E4F96'), t));
  const lite = (c, t = .12) => R.css(R.mix(R.hex(c), [255, 248, 236], t));
  // figure stands on (x,y), 60 units tall at s = 1, faces right when face = 1
  Q.drawKid = (g, x, y, s, L, frame = 0, face = 1) => {
    L = L || {};
    const ink = '#2B2235', lw = Math.max(.6, Math.min(2.4, 1.5 * Math.sqrt(s) * 1.2));
    const ph = frame / 4 * Math.PI * 2, sw = frame ? Math.sin(ph) * 5 : 0, bob = frame ? Math.abs(Math.cos(ph)) * 1.2 : 0;
    g.save(); g.translate(x, y - bob * s); g.scale(face * s, s); g.lineJoin = 'round'; g.lineCap = 'round';
    g.lineWidth = lw / s; g.strokeStyle = ink;
    const P = pts => { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); g.closePath(); };
    const coat = L.coat || '#E0654A', pants = '#3D3A57', boot = '#4A3838';
    // scarf tail behind
    g.fillStyle = shade(L.scarf || '#F2B544', .18);
    g.beginPath(); g.moveTo(-2, -47); g.bezierCurveTo(-9, -45 + sw * .2, -14, -40, -19 - Math.abs(sw) * .3, -36 + sw * .4); g.lineTo(-17, -33 + sw * .3); g.bezierCurveTo(-12, -37, -8, -41, -2, -43); g.closePath(); g.fill(); g.stroke();
    // backpack
    g.fillStyle = '#8C6A5C'; P([[-9, -45], [-3, -45], [-3, -30], [-10, -31]]); g.fill(); g.stroke();
    // legs
    const leg = (dx, k, col) => { g.fillStyle = col; P([[dx - 2.2, -27], [dx + 2.4, -27], [dx + 1.8 + k, -5], [dx - 1.6 + k, -5]]); g.fill(); g.stroke(); g.fillStyle = boot; P([[dx - 2.2 + k, -7], [dx + 2.4 + k, -7], [dx + 4.6 + k, -1.6], [dx + 4.4 + k, 0], [dx - 2.4 + k, 0]]); g.fill(); g.stroke(); };
    leg(-1.8, -sw, shade(pants, .25)); leg(2.2, sw, pants);
    // long coat, lit front half, shaded back half
    g.fillStyle = coat; P([[-6.5, -47], [6, -47], [8.5, -36], [9.5, -22], [-8, -22], [-7.6, -36]]); g.fill();
    g.save(); g.clip(); g.fillStyle = shade(coat); g.fillRect(-10, -50, 7.2, 30); g.fillStyle = lite(coat, .18); g.fillRect(5, -50, 6, 30); g.restore();
    P([[-6.5, -47], [6, -47], [8.5, -36], [9.5, -22], [-8, -22], [-7.6, -36]]); g.stroke();
    g.beginPath(); g.moveTo(1.6, -46); g.lineTo(2.6, -22); g.stroke();
    g.beginPath(); g.moveTo(-7.4, -33); g.lineTo(8.6, -33); g.stroke();
    // front arm
    g.save(); g.translate(4.2, -45); g.rotate((-sw * 3.4 + (frame ? 0 : 4)) * Math.PI / 180);
    g.fillStyle = lite(coat, .06); P([[-2.4, 0], [2.6, 0], [2.2, 15], [-1.8, 15]]); g.fill(); g.stroke();
    g.fillStyle = L.skin || '#E2B48C'; g.beginPath(); g.ellipse(.2, 16.6, 2, 2.2, 0, 0, 7); g.fill(); g.stroke();
    g.restore();
    // scarf wrap
    g.fillStyle = L.scarf || '#F2B544'; P([[-6.6, -50], [6.4, -50], [6.8, -45.6], [-6.8, -45.6]]); g.fill(); g.stroke();
    // head
    const skin = L.skin || '#E2B48C';
    g.fillStyle = skin; g.beginPath(); g.ellipse(.6, -56.5, 6.4, 6.9, 0, 0, 7); g.fill();
    g.save(); g.clip(); g.fillStyle = shade(skin, .26); g.fillRect(-7, -64, 4.6, 16); g.restore();
    g.beginPath(); g.ellipse(.6, -56.5, 6.4, 6.9, 0, 0, 7); g.stroke();
    g.fillStyle = ink; g.beginPath(); g.ellipse(4, -56.6, .85, 1.1, 0, 0, 7); g.fill();
    g.fillStyle = 'rgba(226,120,100,.55)'; g.beginPath(); g.ellipse(3.6, -53.6, 1.5, .9, 0, 0, 7); g.fill();
    // hair
    const hc = L.hair || '#2B2420', st = L.hairStyle || 'short';
    g.fillStyle = hc;
    if (st === 'bob') P([[-6.6, -52], [-7, -60], [-3, -64.4], [4, -64.2], [7.4, -60], [6.6, -58.6], [2.2, -60.6], [-1.6, -59], [-2.6, -52]]);
    else if (st === 'curly') { g.beginPath(); [[-5.6, -58], [-3.4, -62.6], [1, -64.2], [5.2, -62.2], [-6.4, -54]].forEach(([a, b]) => { g.moveTo(a + 3, b); g.arc(a, b, 3, 0, 7); }); }
    else P([[-6.2, -55], [-6.6, -60.6], [-2.6, -64.2], [4.4, -64], [7.2, -59.4], [3, -60.4], [-.6, -58.8], [-3.6, -56]]);
    g.fill(); g.stroke();
    if (st === 'bun') { g.beginPath(); g.arc(-4.6, -64, 3.1, 0, 7); g.fill(); g.stroke(); }
    // hats
    if (L.hat === 'beret') { g.fillStyle = '#E0654A'; g.beginPath(); g.ellipse(.2, -62.4, 7.4, 3, -.12, 0, 7); g.fill(); g.stroke(); }
    if (L.hat === 'cap') { g.fillStyle = '#4C5C8F'; P([[-6.6, -60], [-4.4, -65.4], [4.6, -65.6], [7, -60.4]]); g.fill(); g.stroke(); g.beginPath(); g.moveTo(5, -60.4); g.lineTo(11, -59.6); g.stroke(); }
    if (L.hat === 'straw') { g.fillStyle = '#F2C76E'; g.beginPath(); g.ellipse(.4, -61, 11.5, 2.6, 0, 0, 7); g.fill(); g.stroke(); P([[-5, -61.6], [-3.6, -67.6], [4.4, -67.8], [5.8, -61.6]]); g.fill(); g.stroke(); g.fillStyle = '#E0654A'; g.fillRect(-4.8, -63.6, 10.4, 1.6); }
    g.restore();
  };
  // 铜板: a square-holed copper coin, lit from the upper left
  Q.drawCoin = (g, cx, cy, r, t = 0) => {
    const ink = '#2B2235';
    g.save(); g.translate(cx, cy + Math.sin(t / 420) * r * .07); g.rotate(Math.sin(t / 900) * .06);
    g.lineJoin = 'round'; g.lineWidth = Math.max(1.4, r * .07); g.strokeStyle = ink;
    g.fillStyle = '#B9733A'; g.beginPath(); g.ellipse(r * .1, r * .06, r, r, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = '#E39A4E'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill();
    g.save(); g.clip(); g.fillStyle = '#C97F3E'; g.beginPath(); g.arc(r * .55, r * .5, r * 1.05, 0, 7); g.fill(); g.restore();
    g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
    g.lineWidth = Math.max(1, r * .045); g.beginPath(); g.arc(0, 0, r * .8, 0, 7); g.stroke();
    const hs = r * .2; g.fillStyle = '#2B2235'; g.fillRect(-hs, -hs - r * .05, hs * 2, hs * 2);
    g.fillStyle = '#F7C98A'; g.fillRect(-hs + 1, -hs - r * .05 + 1, hs * 2 - 2, (hs * 2 - 2) * .35);
    g.fillStyle = ink;
    const bl = (Math.floor(t / 3200) % 9 === 0 && (t % 3200) < 160) ? .15 : 1;
    g.beginPath(); g.ellipse(-r * .42, -r * .02, r * .07, r * .1 * bl, 0, 0, 7); g.ellipse(r * .42, -r * .02, r * .07, r * .1 * bl, 0, 0, 7); g.fill();
    g.lineWidth = Math.max(1, r * .05); g.beginPath(); g.arc(0, r * .36, r * .16, .25, Math.PI - .25); g.stroke();
    g.fillStyle = 'rgba(255,246,230,.55)'; g.beginPath(); g.ellipse(-r * .52, -r * .5, r * .16, r * .09, -.7, 0, 7); g.fill();
    g.restore();
  };
})();
