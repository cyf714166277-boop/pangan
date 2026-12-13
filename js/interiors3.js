/* 盘感 · the four walk-in interiors (three.js). Stations are where the camera goes for each tab.
   Side quests (观潮塔 / 量化工坊 / 创投街) open as plain cards, per the scene cards. */
(function () {
  if (!Q.W3) return;
  const C = G3.camFrom, por = () => innerWidth / innerHeight < .8;
  const st = (at, eye, target, fov) => { const cam = C(eye, target, fov || 46); cam.dist *= 1.55; return { at, cam }; };
  Q.INT3 = {
    news: {
      g3: true, place: '编辑室 · 今日一题与历史题库', fog: [30, 80],
      ov: () => por() ? C([.6, 3.4, 6.2], [.4, 1.2, -1.6], 64) : C([2.6, 3.4, 6.4], [0, 1.4, -1.6], 50),
      stations: {
        q: st([0, 1.7, -1], [.8, 3.2, 2.6], [0, 1.1, -1.2]),
        bank: st([-4.4, 3.8, -4.8], [-2.2, 2.4, 1.6], [-4.4, 2.7, -4.9]),
        brief: st([0, 5, -4.8], [1, 2.4, 2.2], [0, 3, -4.9])
      }
    },
    home: {
      g3: true, place: '帐篷 · 校准仪、错因石架和判断日志', fog: [30, 80],
      ov: () => por() ? C([2, 1.7, 4.8], [-1, 1.5, -3], 70) : C([2.6, 1.9, 5], [-.8, 1.5, -3], 56),
      stations: {
        cal: st([-3.4, 3, -2.4], [-.6, 1.9, 1.6], [-3.3, 1.6, -2.4]),
        err: st([0, 3, -4.3], [.8, 1.8, .8], [0, 1.2, -4.2]),
        log: st([3.6, 3, -3.2], [.6, 1.9, 1.2], [3.6, 1.9, -3.4]),
        mail: st([-1.8, 1.2, 1.6], [.6, 1.8, 4], [-1.8, .6, 1.6])
      }
    },
    exchange: {
      g3: true, place: '沙盘大厅 · 只看走势做决定', fog: [40, 100],
      ov: () => por() ? C([0, 13, 19], [0, 1, -1], 58) : C([7, 10, 18], [0, 1.5, -1], 46),
      stations: {
        blind: st([0, 3, 0], [2, 6.5, 8.5], [0, 1, 0]),
        rules: st([0, 3, 10], [3, 3.5, 15.5], [0, 1.2, 10])
      }
    },
    academy: {
      g3: true, place: '书库 · 按错因分区的书架', fog: [40, 100],
      ov: () => por() ? C([0, 1.7, 5.6], [0, 5.5, -3], 68) : C([1.6, 2, 5.6], [0, 4.2, -3], 58),
      stations: {
        fix: st([-4, 4.4, -5], [.5, 3, 2], [-4, 3.5, -5.2]),
        route: st([0, 1.6, -.4], [1, 2.6, 3], [0, 1, -.5])
      }
    }
  };
})();
