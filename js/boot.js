/* 盘感 · boot */
(function () {
  const { $, S } = Q, P = PG.P;
  $('#bRoute').onclick = () => Q.openRoom('news', 'bank');
  $('#bAsk').onclick = () => Q.openRoom('chat');
  $('#bHome').onclick = () => Q.walkTo('home');
  const oo = Q.openRoom; // 宏观钟楼 leads to the rates theme of 今日资讯
  Q.openRoom = (id, tab) => { if (id === 'news' && tab === 'rates') { oo(id, 'brief'); Q.roomArg = 'rates'; return; } oo(id, tab); };
  PG.ready.then(() => {
    if (PG.err) { Q.toast('题库没有载入：' + PG.err, 6000); }
    PG.visit();
    const ready = P.uid && P.profile;
    if (ready) {
      S.stage = 'city';
      S.profile = S.profile || { name: '练习生', level: P.profile.bg === 'fin' ? 'pro' : 'some', goals: [], market: 'A', look: { skin: Q.LOOK.skin[0], hair: Q.LOOK.hair[1], hairStyle: 'short', hat: 'none', coat: Q.LOOK.coat[1], scarf: Q.LOOK.scarf[0] } };
      Q.enterCity(); $('#side').hidden = false;
      const newly = Object.values(P.ans).filter(a => a.settled && !a.review && !a.seen);
      if (newly.length) { newly.forEach(a => a.seen = 1); PG.save(); Q.guide(`有 ${newly.length} 道题已经揭晓，去小屋的判断日志里打开复盘。`); }
      else Q.guide();
    } else { S.stage = 'ob'; Q.onboard(); }
    PG.dbReady.then(ok => { if (ok) { PG.hud && PG.hud(); PG.paintToday(); } });
  });
})();
