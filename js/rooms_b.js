/* 钱路城 v4 · rooms B: 交易所 / 量化工坊 / 创投街 / 我的小屋 */
(function () {
  const { $, $$, esc, fmt, pct, cls, S } = Q;
  const ma = (a, n) => a.map((_, i) => i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((s, x) => s + x, 0) / n);
  const FEE = .00025, MINFEE = 5;

  /* ---------- candle svg shared ---------- */
  function candles(W, H, bars, marks, opt = {}) {
    const ml = 48, mr = 10, mt = 10, mb = 22, n = bars.length;
    let lo = Math.min(...bars.map(r => r.l)), hi = Math.max(...bars.map(r => r.h)); const pad = (hi - lo) * .08 || 10; lo -= pad; hi += pad;
    const X = i => ml + (i + .5) * (W - ml - mr) / Math.max(n, opt.slots || n), Y = p => mt + (hi - p) / (hi - lo) * (H - mt - mb), bw = Math.max(2, (W - ml - mr) / Math.max(n, opt.slots || n) * .6);
    let s = '';
    const step = (hi - lo) > 500 ? 100 : 50;
    for (let p = Math.ceil(lo / step) * step; p < hi; p += step) s += `<line x1="${ml}" x2="${W - mr}" y1="${Y(p)}" y2="${Y(p)}" stroke="#2B242018"/><text x="${ml - 5}" y="${Y(p) + 4}" text-anchor="end">${p}</text>`;
    if (opt.split != null) { const x = X(opt.split - .5); s += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${H - mb}" stroke="#2B2420" stroke-dasharray="4 3"/><text x="${x + 4}" y="${mt + 12}">你从这里开始决策</text>`; }
    bars.forEach((r, i) => { const up = r.c >= r.o, col = up ? '#B9472F' : '#2F7A55'; s += `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(r.h)}" y2="${Y(r.l)}" stroke="${col}"/><rect x="${X(i) - bw / 2}" y="${Y(Math.max(r.o, r.c))}" width="${bw}" height="${Math.max(1, Math.abs(Y(r.o) - Y(r.c)))}" fill="${up ? '#FFFaf0' : col}" stroke="${col}"/>`; });
    (marks || []).forEach(m => { const x = X(m.i), up = m.k === 'B'; const y = up ? Y(bars[m.i].l) + 14 : Y(bars[m.i].h) - 14; s += `<g><circle cx="${x}" cy="${y}" r="8" fill="${up ? '#B9472F' : '#2F7A55'}" stroke="#2B2420"/><text x="${x}" y="${y + 4}" text-anchor="middle" style="fill:#fff;font-size:11px;font-weight:700">${up ? '买' : '卖'}</text></g>`; });
    if (opt.labels) bars.forEach((r, i) => { if (i % Math.ceil(n / 6) === 0) s += `<text x="${X(i)}" y="${H - 6}" text-anchor="middle">${opt.labels(i)}</text>`; });
    return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
  }

  /* ======================= 交易所 ======================= */
  const REASONS = ['看趋势', '看新闻', '看估值', '止损 / 止盈', '凭感觉'];
  function newGame(code) {
    const x = Q.series(code), n = x.length, steps = 20, pre = 40;
    const s0 = pre + Math.floor(Math.random() * (n - pre - steps - 1));
    return { code, s0, steps, pre, k: 0, cash: 100000, units: 0, target: 0, hist: [], fees: 0, eq: [100000], done: false };
  }
  Q.ROOMS.exchange = { tabs: [
    { id: 'blind', name: '盲测训练', needsData: 1, render(el) {
      let G = newGame(Math.random() < .5 ? 'sh000001' : 'sh000300'); let reason = null, tgt = 0;
      const X = () => Q.series(G.code);
      const paint = () => {
        const x = X(), cur = G.s0 + G.k, bars = x.slice(G.s0 - G.pre, cur + 1), price = x[cur].c, eq = G.cash + G.units * price;
        const marks = G.hist.filter(h => h.trade).map(h => ({ i: h.at - (G.s0 - G.pre), k: h.trade > 0 ? 'B' : 'S' }));
        el.innerHTML = `<div class="cols"><div>
          <p class="lede" style="margin-bottom:6px">${G.done ? '本轮结束，日期揭晓。' : `这是一段真实的${Q.D.market.series[G.code].name}走势，日期先藏起来。你有 10 万元，按“跟踪这个指数的 ETF”来交易。每一步决定仓位，下一个交易日开盘成交。`}</p>
          <div class="fig" id="gf" style="min-height:360px"></div>
          <div class="kpis"><div class="kpi"><b>${G.k} / ${G.steps}</b><span>已过交易日</span></div><div class="kpi"><b class="${cls(eq / 1e5 - 1)}">${pct(eq / 1e5 - 1, 2)}</b><span>你的收益</span></div><div class="kpi"><b>${Math.round(G.units * price / eq * 100)}%</b><span>当前仓位</span></div><div class="kpi"><b>${fmt(G.fees, 0)} 元</b><span>累计手续费</span></div></div>
        </div><div id="gp"></div></div>`;
        const fig = $('#gf');
        Q.fig(fig, (W, H) => candles(W, H, bars, marks, { split: G.pre, slots: G.pre + G.steps + 1, labels: G.done ? i => x[G.s0 - G.pre + i].d.slice(5) : null }));
        const gp = $('#gp');
        if (!G.done) {
          gp.innerHTML = `<div class="card"><h3>第 ${G.k + 1} 步：明天你想持有多少仓位？</h3>
            <div class="seg" id="pos" style="flex-wrap:wrap">${[0, 25, 50, 75, 100].map(v => `<button data-v="${v}" aria-pressed="${tgt === v}">${v}%</button>`).join('')}</div>
            <div class="lab" style="margin-top:10px">主要依据（选一个，复盘时用）</div><div class="row">${REASONS.map(r => `<button class="chip" data-r="${r}" style="cursor:pointer;${reason === r ? 'background:var(--mustard)' : ''}">${r}</button>`).join('')}</div>
            <div class="row" style="margin-top:12px"><button class="btn pri" id="nx">下一个交易日</button><button class="btn sm" id="rs">换一段行情</button></div>
            <p class="tiny" style="margin-top:8px">规则：A 股 ETF 实行 T+1，免印花税；佣金按万分之 2.5、单笔最低 5 元。成交价为下一日开盘价。</p></div>
            <div class="card"><h3>今天的盘面</h3><p style="margin:0">收盘 ${fmt(price)}，${pct(price / x[cur - 1].c - 1, 2)}；成交量是近 20 日平均的 ${(x[cur].v / (x.slice(cur - 19, cur + 1).reduce((s, r) => s + r.v, 0) / 20)).toFixed(2)} 倍。</p></div>`;
          $$('#pos button').forEach(b => b.onclick = () => { tgt = +b.dataset.v; $$('#pos button').forEach(y => y.setAttribute('aria-pressed', y === b)); });
          $$('[data-r]').forEach(b => b.onclick = () => { reason = b.dataset.r; $$('[data-r]').forEach(y => y.style.background = y === b ? 'var(--mustard)' : ''); });
          $('#rs').onclick = () => { G = newGame(G.code === 'sh000001' ? 'sh000300' : 'sh000001'); tgt = 0; reason = null; paint(); };
          $('#nx').onclick = () => {
            const at = G.s0 + G.k + 1, op = x[at].o, eq0 = G.cash + G.units * op, want = eq0 * tgt / 100 / op, du = want - G.units;
            let trade = 0;
            if (Math.abs(du * op) > 200) { const val = Math.abs(du * op), fee = Math.max(MINFEE, val * FEE); G.cash -= du * op + fee; G.units = want; G.fees += fee; trade = Math.sign(du); }
            const prior = x[at - 1].c / x[at - 4].c - 1;
            G.hist.push({ at, tgt, reason: reason || '未选', trade, prior });
            G.k++; const eq = G.cash + G.units * x[at].c; G.eq.push(eq);
            if (G.k >= G.steps) finish();
            paint();
          };
        } else {
          const R = G.res;
          gp.innerHTML = `<div class="card"><h3>复盘：${esc(Q.D.market.series[G.code].name)} ${x[G.s0 + 1].d} 至 ${x[G.s0 + G.steps].d}</h3>
            <div class="tbl"><table><tbody><tr><td>你的收益</td><td class="n ${cls(R.ret)}">${pct(R.ret, 2)}</td></tr><tr><td>一直满仓持有</td><td class="n ${cls(R.bh)}">${pct(R.bh, 2)}</td></tr><tr><td>你的最大回撤</td><td class="n">${pct(R.mdd, 2)}</td></tr><tr><td>调仓次数 / 手续费</td><td class="n">${R.trades} 次 / ${fmt(G.fees, 0)} 元</td></tr></tbody></table></div>
            <div class="lab" style="margin-top:10px">行为观察</div><ul style="margin:0;padding-left:20px">${R.flags.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
            <div class="lab" style="margin-top:10px">你的决策依据</div><div class="row">${Object.entries(R.rs).map(([k, v]) => `<span class="chip">${esc(k)} × ${v}</span>`).join('')}</div>
            <div class="row" style="margin-top:12px"><button class="btn teal sm" id="rv">让铜板复盘我的决策</button><button class="btn pri sm" id="again">再来一轮</button></div><div class="ai-out" id="rvo" hidden></div></div>`;
          $('#again').onclick = () => { G = newGame(Math.random() < .5 ? 'sh000001' : 'sh000300'); tgt = 0; reason = null; paint(); };
          $('#rv').onclick = () => Q.aiInto($('#rvo'), `${Q.context()}\n【盲测训练结果】${Q.D.market.series[G.code].name} ${x[G.s0 + 1].d}–${x[G.s0 + G.steps].d}\n收益 ${pct(R.ret, 2)}，满仓持有 ${pct(R.bh, 2)}，最大回撤 ${pct(R.mdd, 2)}，调仓 ${R.trades} 次。\n逐日决策（目标仓位/依据/之前3日涨跌）：${G.hist.map((h, i) => `D${i + 1}:${h.tgt}%/${h.reason}/${pct(h.prior, 1)}`).join('；')}\n程序发现：${R.flags.join('；')}\n\n请像一位严格但友善的交易教练复盘：指出 1 个做得好的地方、1–2 个行为偏差（用数据说话），并给一个下一轮可以练习的具体规则。不要预测未来行情。`, '离线版：先对比你和满仓持有的差距，再看是否有“涨了才加仓、跌了才减仓”的模式。下一轮试试先写下规则再行动。');
        }
      };
      const finish = () => {
        const x = X(), e = G.eq, a = G.s0, b = G.s0 + G.steps;
        let pk = e[0], mdd = 0; e.forEach(v => { pk = Math.max(pk, v); mdd = Math.min(mdd, v / pk - 1); });
        const trades = G.hist.filter(h => h.trade).length;
        const chase = G.hist.filter((h, i) => h.trade > 0 && h.prior > .02).length, panic = G.hist.filter(h => h.trade < 0 && h.prior < -.02).length;
        const flags = [];
        if (chase) flags.push(`有 ${chase} 次在前 3 天累计涨超 2% 后加仓（可能是追涨）`);
        if (panic) flags.push(`有 ${panic} 次在前 3 天累计跌超 2% 后减仓（可能是恐慌卖出）`);
        if (trades > 8) flags.push(`20 天里调仓 ${trades} 次，手续费和判断成本都在累积`);
        if (!trades) flags.push('全程没有交易，这也是一种选择，记得想清楚是“有意不动”还是“不知道该怎么动”');
        if (!flags.length) flags.push('没有发现明显的追涨杀跌模式');
        const rs = {}; G.hist.forEach(h => rs[h.reason] = (rs[h.reason] || 0) + 1);
        G.res = { ret: e[e.length - 1] / 1e5 - 1, bh: x[b].c / x[a + 1].o - 1, mdd, trades, flags, rs };
        G.done = true;
        S.trades.unshift({ t: Date.now(), code: G.code, from: x[a + 1].d, to: x[b].d, ret: G.res.ret, bh: G.res.bh, trades }); S.trades = S.trades.slice(0, 30);
        Q.log('trade', `盲测训练 ${x[a + 1].d.slice(5)}–${x[b].d.slice(5)}：收益 ${pct(G.res.ret, 2)}，满仓持有 ${pct(G.res.bh, 2)}，调仓 ${trades} 次。${flags[0]}`, G.res);
      };
      paint();
    } },
    { id: 'rules', name: '三地交易规则', render(el) {
      const rows = [
        ['交易时间', '9:30–11:30，13:00–15:00（北京时间）', '9:30–12:00，13:00–16:00（香港时间）', '9:30–16:00（美东时间），另有盘前盘后'],
        ['集合竞价', '9:15–9:25 开盘，14:57–15:00 收盘', '9:00–9:30 开市前，16:00–16:10 收市竞价', '开盘与收盘竞价'],
        ['当天买入能否卖出', '股票与多数股票 ETF 为 T+1，不能', 'T+0，可以', 'T+0，可以'],
        ['资金交收', 'T+1', 'T+2', 'T+1（2024 年 5 月起）'],
        ['涨跌幅限制', '主板 ±10%，创业板、科创板 ±20%，ST ±5%，北交所 ±30%', '无涨跌停，设市场波动调节机制', '无涨跌停，个股有 LULD 限价带，全市场有熔断'],
        ['最小交易单位', '100 股一手（科创板 200 股起，可按 1 股递增）', '每手股数由公司决定', '1 股，很多券商支持碎股'],
        ['最小价格变动', '0.01 元', '按价位分档，如 10–20 港元为 0.02', '1 美元以上为 0.01 美元'],
        ['印花税', '卖出 0.05%（2023 年 8 月起减半）', '买卖双边各 0.1%', '无'],
        ['做空', '融券，门槛高，近年持续收紧', '指定证券可卖空', '可融券卖空'],
        ['参与门槛', '主板无；创业板 10 万元，科创板、北交所 50 万元，均需 24 个月经验', '内地投资者经港股通需 50 万元', '需境外券商账户，注意跨境监管要求']
      ];
      el.innerHTML = `<p class="lede">同一个“买股票”的动作，在三个市场里规则完全不同。先看表，再去右边的下单练习里试错。</p>
        <div class="cols"><div><div class="tbl"><table><thead><tr><th>规则</th><th>A 股</th><th>港股</th><th>美股</th></tr></thead><tbody>${rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td>${r[2]}</td><td>${r[3]}</td></tr>`).join('')}</tbody></table></div>
        <p class="tiny" style="margin-top:6px">整理于 2026 年 12 月，具体以各交易所最新规则和你的券商为准。</p></div>
        <div><div class="card"><h3>下单练习</h3><p class="muted" style="margin:0 0 8px">示例股票都是虚构的。你持有 1000 股，其中 500 股是今天刚买的。</p>
          <div class="seg" id="mk"><button data-v="A" aria-pressed="true">A 股</button><button data-v="HK">港股</button><button data-v="US">美股</button></div>
          <p id="mkinfo" style="margin:8px 0"></p>
          <div class="row"><div class="seg" id="sd"><button data-v="b" aria-pressed="true">买入</button><button data-v="s">卖出</button></div></div>
          <div class="row" style="margin-top:8px"><label>价格 <input type="number" id="op" step="0.01" style="width:110px"></label><label>数量 <input type="number" id="oq" step="1" style="width:110px" value="150"></label></div>
          <button class="btn pri" id="sub" style="margin-top:10px">提交委托</button><div id="ores" style="margin-top:10px"></div></div></div></div>`;
      const MK = { A: { nm: '示例股份（A 股主板）', prev: 12.34, lot: 100, cur: '元' }, HK: { nm: '示例控股（港股，每手 500 股）', prev: 15.20, lot: 500, cur: '港元' }, US: { nm: 'Example Corp（美股）', prev: 48.62, lot: 1, cur: '美元' } };
      let mk = 'A', side = 'b';
      const info = () => { const m = MK[mk]; $('#mkinfo').textContent = `${m.nm}，昨收 ${m.prev} ${m.cur}`; $('#op').value = m.prev; };
      info();
      $$('#mk button').forEach(b => b.onclick = () => { mk = b.dataset.v; $$('#mk button').forEach(y => y.setAttribute('aria-pressed', y === b)); info(); $('#ores').innerHTML = ''; });
      $$('#sd button').forEach(b => b.onclick = () => { side = b.dataset.v; $$('#sd button').forEach(y => y.setAttribute('aria-pressed', y === b)); });
      $('#sub').onclick = () => {
        const m = MK[mk], p = +$('#op').value, q = Math.round(+$('#oq').value), err = [], ok = [];
        if (!(p > 0) || !(q > 0)) err.push('价格和数量都要大于 0。');
        if (mk === 'A') {
          const up = Math.round(m.prev * 1.1 * 100) / 100, dn = Math.round(m.prev * .9 * 100) / 100;
          if (p > up || p < dn) err.push(`价格超出涨跌停范围：今天只能在 ${dn}–${up} 元之间委托。`);
          if (Math.abs(p * 100 - Math.round(p * 100)) > 1e-6) err.push('A 股最小价格变动是 0.01 元。');
          if (side === 'b' && q % 100) err.push('买入必须是 100 股的整数倍（一手 = 100 股）。');
          if (side === 's' && q > 500) err.push(`T+1：今天买的 500 股明天才能卖，现在最多卖 500 股。`);
          if (!err.length) { const v = p * q, c = Math.max(5, v * .00025), t = side === 's' ? v * .0005 : 0, tr = v * .00001; ok.push(`委托有效。成交金额约 ${fmt(v)} 元；佣金约 ${fmt(c)} 元（按万 2.5、最低 5 元），过户费约 ${fmt(tr)} 元${side === 's' ? `，印花税 ${fmt(t)} 元` : ''}。`); }
        } else if (mk === 'HK') {
          const tick = .02; if (Math.abs(p / tick - Math.round(p / tick)) > 1e-6) err.push('这个价位（10–20 港元）的最小变动是 0.02 港元。');
          if (q % 500) err.push('港股要按“手”买卖，这只股票每手 500 股。碎股要走碎股市场，价格通常更差。');
          if (Math.abs(p / m.prev - 1) > .2) ok.push('港股没有涨跌停，但偏离太大的价格可能触发市场波动调节机制的冷静期。');
          if (!err.length) { const v = p * q; ok.push(`委托有效。成交约 ${fmt(v)} 港元；印花税 ${fmt(Math.ceil(v * .001))} 港元（买卖都收 0.1%），另有交易征费、交易费和佣金。港股 T+0，今天买的也能卖。`); }
        } else {
          if (Math.abs(p * 100 - Math.round(p * 100)) > 1e-6) err.push('1 美元以上的股票最小报价单位是 0.01 美元。');
          if (!err.length) ok.push(`委托有效。成交约 ${fmt(p * q)} 美元；很多券商零佣金，卖出时有少量 SEC 与 FINRA 规费。美股 T+0，没有涨跌停，但单只股票有限价带，大盘有熔断。`);
        }
        $('#ores').innerHTML = (err.length ? `<div class="note">${err.map(esc).join('<br>')}</div>` : '') + (ok.length && !err.length ? `<div class="ai-out">${ok.map(esc).join('\n')}</div>` : ok.length ? `<p class="tiny">${ok.map(esc).join('')}</p>` : '');
        Q.log('order', `在交易所练习${({ A: 'A 股', HK: '港股', US: '美股' })[mk]}${side === 'b' ? '买入' : '卖出'} ${q} 股 @${p}：${err.length ? '被拒（' + err[0] + '）' : '有效'}`);
      };
    } }
  ] };

  /* ======================= 量化工坊 ======================= */
  function backtest(x, f, s, split) {
    const c = x.map(r => r.c), F = ma(c, f), L = ma(c, s), n = x.length, i0 = s - 1;
    const eq = new Array(n).fill(null), bh = new Array(n).fill(null); let cash = 1, units = 0, pos = 0, trades = [0, 0], inm = [0, 0];
    eq[i0] = 1; bh[i0] = 1;
    for (let i = i0 + 1; i < n; i++) {
      const sig = F[i - 1] > L[i - 1] ? 1 : 0, per = i >= split ? 1 : 0;
      if (sig !== pos) { const p = x[i].o; if (sig) { units = cash * (1 - FEE) / p; cash = 0; } else { cash = units * p * (1 - FEE); units = 0; } pos = sig; trades[per]++; }
      inm[per] += pos; eq[i] = cash + units * c[i]; bh[i] = c[i] / c[i0];
    }
    const seg = (a, b) => { const e = eq.slice(a, b + 1), h = bh.slice(a, b + 1); let pk = e[0], dd = 0; e.forEach(v => { pk = Math.max(pk, v); dd = Math.min(dd, v / pk - 1); }); return { ret: e[e.length - 1] / e[0] - 1, bh: h[h.length - 1] / h[0] - 1, dd }; };
    return { eq, bh, i0, tr: seg(i0, split - 1), te: seg(split - 1, n - 1), trades, inm, F, L };
  }
  Q.ROOMS.quant = { tabs: [
    { id: 'ma', name: '第一条策略', needsData: 1, render(el) {
      const ST = { code: 'sh000300', f: 5, s: 20 };
      const FS = [3, 5, 8, 10, 15], SS = [20, 30, 40, 50, 60];
      el.innerHTML = `<p class="lede">规则很简单：短期均线在长期均线上方就满仓，否则空仓。用 1–7 月“训练”挑参数，再用 8–12 月“检验”。</p>
        <div class="row" style="margin-bottom:8px"><div class="seg" id="qc"><button data-v="sh000300">沪深300</button><button data-v="sh000001">上证指数</button></div>
        <label class="ck">短均线 <select id="qf">${FS.map(v => `<option>${v}</option>`).join('')}</select></label><label class="ck">长均线 <select id="qs">${SS.map(v => `<option>${v}</option>`).join('')}</select></label></div>
        <div class="cols"><div><div class="fig" id="qfg" style="min-height:330px"></div><div class="tbl" style="margin-top:10px" id="qt"></div></div>
        <div><div class="card"><h3>参数热力图（训练期收益）</h3><p class="muted" style="margin:0 0 6px">每格是一组参数。点一格看它在检验期的表现。</p><div id="hm"></div><p id="hmx" style="margin:8px 0 0"></p></div>
        <div class="card"><h3>写成代码是这样</h3><pre style="font-size:13px;margin:0;white-space:pre-wrap;overflow-x:auto">fast = close.rolling(<b id="cf1">5</b>).mean()
slow = close.rolling(<b id="cs1">20</b>).mean()
signal = (fast > slow).shift(1)   # 今天收盘出信号，明天开盘成交
ret = signal * open_to_open_return - cost</pre><p class="tiny" style="margin:6px 0 0">每次换仓扣万分之 2.5。指数本身不能直接买，这里视作跟踪指数的 ETF。</p></div></div></div>`;
      const run = () => {
        const x = Q.series(ST.code), split = x.findIndex(r => r.d >= '2026-08-01');
        const R = backtest(x, ST.f, ST.s, split); $('#cf1').textContent = ST.f; $('#cs1').textContent = ST.s;
        Q.fig($('#qfg'), (W, H) => {
          const ml = 46, mr = 12, mt = 12, mb = 22, n = x.length, i0 = R.i0;
          const vals = [...R.eq.slice(i0), ...R.bh.slice(i0)]; const lo = Math.min(...vals) * .98, hi = Math.max(...vals) * 1.02;
          const Xp = i => ml + (i - i0) / (n - 1 - i0) * (W - ml - mr), Yp = v => mt + (hi - v) / (hi - lo) * (H - mt - mb);
          const path = a => a.slice(i0).map((v, k) => `${k ? 'L' : 'M'}${Xp(i0 + k).toFixed(1)},${Yp(v).toFixed(1)}`).join('');
          let s = `<rect x="${Xp(split)}" y="${mt}" width="${W - mr - Xp(split)}" height="${H - mt - mb}" fill="#E0A93B22"/><text x="${Xp(split) + 6}" y="${mt + 14}">检验期</text><text x="${ml + 6}" y="${mt + 14}">训练期</text>`;
          for (let v = Math.ceil(lo * 20) / 20; v < hi; v += .05) s += `<line x1="${ml}" x2="${W - mr}" y1="${Yp(v)}" y2="${Yp(v)}" stroke="#2B242018"/><text x="${ml - 5}" y="${Yp(v) + 4}" text-anchor="end">${Math.round((v - 1) * 100)}%</text>`;
          s += `<path d="${path(R.bh)}" fill="none" stroke="#8A7A6A" stroke-width="1.6" stroke-dasharray="5 3"/><path d="${path(R.eq)}" fill="none" stroke="#B9472F" stroke-width="2.4"/>`;
          s += `<text x="${W - mr}" y="${H - mb - 8}" text-anchor="end"><tspan fill="#B9472F">— 策略</tspan>  <tspan fill="#8A7A6A">- - 买入持有</tspan></text>`;
          let lm = '', lx = -99; x.slice(i0).forEach((r, k) => { const m = r.d.slice(5, 7); if (m !== lm) { lm = m; const xx = Xp(i0 + k); if (xx - lx > 34) { s += `<text x="${xx}" y="${H - 6}">${+m}月</text>`; lx = xx; } } });
          return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
        });
        $('#qt').innerHTML = `<table><thead><tr><th></th><th class="n">策略收益</th><th class="n">买入持有</th><th class="n">策略最大回撤</th><th class="n">换仓次数</th></tr></thead><tbody>
          <tr><td>训练期（${x[R.i0].d.slice(5)}–7/31）</td><td class="n ${cls(R.tr.ret)}">${pct(R.tr.ret)}</td><td class="n ${cls(R.tr.bh)}">${pct(R.tr.bh)}</td><td class="n">${pct(R.tr.dd)}</td><td class="n">${R.trades[0]}</td></tr>
          <tr><td>检验期（8/1–12/2）</td><td class="n ${cls(R.te.ret)}">${pct(R.te.ret)}</td><td class="n ${cls(R.te.bh)}">${pct(R.te.bh)}</td><td class="n">${pct(R.te.dd)}</td><td class="n">${R.trades[1]}</td></tr></tbody></table>`;
        // heatmap
        const grid = FS.map(f => SS.map(s => backtest(x, f, s, split)));
        let best = [0, 0]; grid.forEach((row, a) => row.forEach((r, b) => { if (r.tr.ret > grid[best[0]][best[1]].tr.ret) best = [a, b]; }));
        const mx = Math.max(...grid.flat().map(r => Math.abs(r.tr.ret))) || 1;
        $('#hm').innerHTML = `<div class="heat" style="grid-template-columns:44px repeat(${SS.length},minmax(0,1fr))"><div style="border:0">短\\长</div>${SS.map(s => `<div style="border:0;font-weight:700">${s}</div>`).join('')}${FS.map((f, a) => `<div style="border:0;font-weight:700">${f}</div>` + SS.map((s, b) => { const r = grid[a][b], v = r.tr.ret, al = Math.min(1, Math.abs(v) / mx); const on = f === ST.f && s === ST.s, isB = a === best[0] && b === best[1]; return `<div data-f="${f}" data-s="${s}" style="background:${v >= 0 ? `rgba(185,71,47,${.12 + al * .6})` : `rgba(47,122,85,${.12 + al * .6})`};${on ? 'outline:3px solid #2B2420;outline-offset:-3px;' : ''}${isB ? 'font-weight:700;' : ''}">${(v * 100).toFixed(1)}${isB ? '★' : ''}</div>`; }).join('')).join('')}</div>`;
        const B = grid[best[0]][best[1]];
        $('#hmx').innerHTML = `★ 训练期最好的参数是 <b>${FS[best[0]]} / ${SS[best[1]]}</b>，训练期 ${pct(B.tr.ret)}；到了检验期变成 <b class="${cls(B.te.ret)}">${pct(B.te.ret)}</b>（同期买入持有 ${pct(B.te.bh)}）。${B.te.ret < B.tr.ret ? '过去最好的参数，未来不一定最好，这就是过拟合。' : '这次检验期也还行，但只有一段样本，不能说明规则长期有效。'}`;
        $$('#hm [data-f]').forEach(d => d.onclick = () => { ST.f = +d.dataset.f; ST.s = +d.dataset.s; sync(); run(); });
        if (!S.done.qrun) { S.done.qrun = 1; Q.log('quant', `在量化工坊回测了 ${FS[best[0]]}/${SS[best[1]]} 均线策略：训练期 ${pct(B.tr.ret)}，检验期 ${pct(B.te.ret)}`); }
      };
      const sync = () => { $('#qf').value = ST.f; $('#qs').value = ST.s; $$('#qc button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ST.code)); };
      $('#qf').onchange = e => { ST.f = +e.target.value; run(); };
      $('#qs').onchange = e => { ST.s = +e.target.value; run(); };
      $$('#qc button').forEach(b => b.onclick = () => { ST.code = b.dataset.v; sync(); run(); });
      sync(); run();
    } },
    { id: 'pit', name: '回测七个坑', render(el) {
      const P = [['未来函数', '用了当时还不知道的数据。比如用今天收盘价算信号，却按今天开盘价成交。本工坊的规则是“今天出信号，明天成交”。'], ['过拟合', '参数试得越多，越容易找到只在过去有效的组合。热力图里的★就是例子。'], ['幸存者偏差', '只用今天还在的股票回测，等于提前删掉了退市的输家。'], ['忽略成本', '佣金、印花税、冲击成本、滑点。高频换仓的策略常常被成本吃光。'], ['样本太短', '这里只有不到一年数据，换一年行情结论可能相反。'], ['数据窥探', '看过结果再改规则，检验期也就不“干净”了。'], ['容量与执行', '小资金能做的策略，钱多了可能做不了，也可能根本成交不了。']];
      el.innerHTML = `<div class="grid2">${P.map((p, i) => `<div class="card"><h3>${i + 1}. ${p[0]}</h3><p style="margin:0">${p[1]}</p></div>`).join('')}</div><p class="tiny" style="margin-top:12px">延伸阅读：书院 L6《Advances in Financial Machine Learning》第 11–12 章讲回测过拟合。</p>`;
    } }
  ] };

  /* ======================= 创投街 ======================= */
  const QS = [
    ['用户留存：按月分组的留存曲线是什么样？', 1, '好问题。月活增长 12% 可能全靠拉新，留存才说明产品是否被需要。'],
    ['获客成本和回本周期是多少？', 1, '关键。如果每个付费商户的获客成本超过一年的收入，增长越快亏得越快。'],
    ['商户的财务数据怎么存、谁能看？', 1, '对 AI 记账公司至关重要。数据合规出问题，可能直接失去牌照或大客户。'],
    ['支付宝、微信如果做同样的功能，你们怎么办？', 1, '必问。大平台有现成的商户和流水数据，这是最大的竞争风险。'],
    ['两位创始人毕业于哪所学校？', 0, '可以了解，但优先级低。更该问的是他们过去做成过什么、为什么是他们来做这件事。'],
    ['办公室租在哪里、多大？', 0, '和投资判断关系不大，尽调时间有限，要花在最可能出问题的地方。']
  ];
  Q.ROOMS.vc = { tabs: [
    { id: 'case', name: '案例：织账科技', render(el) {
      const picked = S.vcq || [];
      const mrr = 18000 * .06 * 39;
      el.innerHTML = `<p class="note" style="margin-top:0">虚构教学案例。你是一家早期基金的投资分析师，合伙人让你在周五前给出对「织账科技」的初步意见。</p>
        <div class="cols"><div class="card"><h3>一页纸</h3><div class="tbl"><table><tbody>
        <tr><td>做什么</td><td>给小微商户的 AI 记账助手，拍小票、读流水，自动出报表和报税提醒</td></tr>
        <tr><td>团队</td><td>6 人，两位创始人分别做过 SaaS 销售和支付风控</td></tr>
        <tr><td>月活商户</td><td class="n">18,000，近 6 个月月均增长 12%</td></tr>
        <tr><td>付费率 / 月费</td><td class="n">6% / 39 元</td></tr>
        <tr><td>月收入（MRR）</td><td class="n">约 ${fmt(mrr, 0)} 元，年化约 ${fmt(mrr * 12 / 1e4, 1)} 万</td></tr>
        <tr><td>每月花销 / 账上现金</td><td class="n">85 万 / 300 万</td></tr>
        <tr><td>本轮</td><td>融 1500 万，投前估值 6000 万</td></tr></tbody></table></div>
        <div class="kpis"><div class="kpi"><b>${(300 / 85).toFixed(1)} 个月</b><span>现金还能撑多久</span></div><div class="kpi"><b>${Math.round(6000e4 / (mrr * 12))} 倍</b><span>投前估值 / 年化收入</span></div></div>
        <p class="muted" style="margin:0">现金只够 3.5 个月，说明创始人很急；按收入算估值非常贵，投资人买的是增长和团队的故事。这两点会直接影响谈判。</p></div>
        <div class="card"><h3>你只有时间问 3 个问题</h3>${QS.map((q, i) => `<button class="opt ${picked.includes(i) ? (q[1] ? 'ok' : 'no') : ''}" data-q="${i}" ${picked.length >= 3 && !picked.includes(i) ? 'disabled' : ''}>${esc(q[0])}${picked.includes(i) ? `<div class="tiny" style="margin-top:4px">${esc(q[2])}</div>` : ''}</button>`).join('')}
        ${picked.length >= 3 ? `<p class="note">你的 3 个问题里有 ${picked.filter(i => QS[i][1]).length} 个是关键问题。下一步去“估值与稀释”算一算这轮条款。</p><button class="btn sm" id="vr">重新选</button>` : ''}</div></div>`;
      $$('[data-q]', el).forEach(b => b.onclick = () => { const i = +b.dataset.q; if (picked.includes(i) || picked.length >= 3) return; picked.push(i); S.vcq = picked; if (picked.length === 3) Q.log('vc', `创投街尽调选题：${picked.filter(k => QS[k][1]).length}/3 是关键问题`); Q.save(); Q.ROOMS.vc.tabs[0].render(el); });
      const vr = $('#vr'); if (vr) vr.onclick = () => { S.vcq = []; Q.save(); Q.ROOMS.vc.tabs[0].render(el); };
    } },
    { id: 'cap', name: '估值与稀释', render(el) {
      const V = S.vcCap || { pre: 6000, inv: 1500, pool: 10, apre: 30000, araise: 6000 };
      el.innerHTML = `<div class="cols"><div><div class="card"><h3>本轮之后，股份怎么分</h3><div id="capbar"></div><div class="tbl" id="captbl" style="margin-top:10px"></div><p id="capnote" class="muted" style="margin:8px 0 0"></p></div>
        <div class="card"><h3>再融一轮 A 轮之后</h3><div id="abar"></div><p id="anote" class="muted" style="margin:8px 0 0"></p></div></div>
        <div class="card"><h3>条款</h3>
          ${[['pre', '投前估值（万元）', 3000, 12000, 500], ['inv', '本轮投资（万元）', 500, 3000, 100], ['pool', '期权池（占投后 %）', 0, 20, 1], ['apre', 'A 轮投前估值（万元）', 10000, 60000, 1000], ['araise', 'A 轮融资（万元）', 2000, 15000, 500]].map(k => `<label style="display:block;margin:10px 0 2px">${k[1]}：<b id="v_${k[0]}">${V[k[0]]}</b></label><input type="range" id="r_${k[0]}" min="${k[2]}" max="${k[3]}" step="${k[4]}" value="${V[k[0]]}">`).join('')}
          <p class="tiny" style="margin-top:10px">期权池按惯例在投前设立，等于由老股东承担稀释，这叫 option pool shuffle。</p></div></div>`;
      const bar = (parts) => `<div style="display:flex;height:44px;border:2px solid var(--ink)">${parts.map(p => `<div style="width:${p[1] * 100}%;background:${p[2]};display:flex;align-items:center;justify-content:center;font-size:13px;color:${p[3] || '#fff'};overflow:hidden;white-space:nowrap">${p[1] > .08 ? esc(p[0]) + ' ' + (p[1] * 100).toFixed(1) + '%' : ''}</div>`).join('')}</div>`;
      const run = () => {
        ['pre', 'inv', 'pool', 'apre', 'araise'].forEach(k => { V[k] = +$('#r_' + k).value; $('#v_' + k).textContent = V[k]; });
        S.vcCap = V; Q.save();
        const post = V.pre + V.inv, inv = V.inv / post, pool = V.pool / 100, fd = Math.max(0, 1 - inv - pool), eff = V.pre - pool * post;
        $('#capbar').innerHTML = bar([['创始人', fd, '#B9472F'], ['期权池', pool, '#E0A93B', '#2B2420'], ['本轮投资人', inv, '#2F6F73']]);
        $('#captbl').innerHTML = `<table><tbody><tr><td>投后估值</td><td class="n">${fmt(post, 0)} 万</td></tr><tr><td>投资人持股</td><td class="n">${(inv * 100).toFixed(1)}%</td></tr><tr><td>创始人合计持股</td><td class="n">${(fd * 100).toFixed(1)}%</td></tr><tr><td>创始人眼里的“有效投前估值”</td><td class="n">${fmt(eff, 0)} 万</td></tr></tbody></table>`;
        $('#capnote').textContent = pool ? `名义投前 ${V.pre} 万，但期权池从投前里扣，创始人实际按 ${fmt(eff, 0)} 万的估值出让股份。` : '没有期权池时，名义投前就是有效投前。';
        const k = V.apre / (V.apre + V.araise);
        $('#abar').innerHTML = bar([['创始人', fd * k, '#B9472F'], ['期权池', pool * k, '#E0A93B', '#2B2420'], ['天使投资人', inv * k, '#2F6F73'], ['A 轮', 1 - k, '#3D4F7A']]);
        $('#anote').textContent = `A 轮让所有老股东同比例稀释 ${((1 - k) * 100).toFixed(1)}%。创始人从 ${(fd * 100).toFixed(1)}% 变成 ${(fd * k * 100).toFixed(1)}%，但公司估值从 ${fmt(post, 0)} 万涨到 ${fmt(V.apre + V.araise, 0)} 万，创始人股份的账面价值约 ${fmt(fd * k * (V.apre + V.araise), 0)} 万。`;
      };
      $$('input[type=range]', el).forEach(r => r.oninput = run);
      run();
    } },
    { id: 'exit', name: '退出时谁拿多少', render(el) {
      const V = S.vcCap || { pre: 6000, inv: 1500, pool: 10 };
      const post = V.pre + V.inv, sh = V.inv / post;
      let ex = 3000;
      el.innerHTML = `<p class="lede">公司被收购时，投资人通常有 <b>1 倍清算优先权</b>：先拿回本金。是否“参与分配”会让结果差很多。数字沿用你在“估值与稀释”里设的条款：投资 ${V.inv} 万，占 ${(sh * 100).toFixed(1)}%。</p>
        <div class="cols"><div><div class="fig" id="xf" style="min-height:340px"></div><label style="display:block;margin-top:10px">退出金额：<b id="xv"></b></label><input type="range" id="xr" min="0" max="30000" step="250" value="${ex}"></div>
        <div class="card" id="xd"></div></div>`;
      const pay = (E, part) => { const pref = Math.min(E, V.inv); return part ? pref + Math.max(0, E - pref) * sh : Math.max(pref, E * sh); };
      const draw = (W, H) => {
        const ml = 56, mr = 12, mt = 14, mb = 26, maxE = 30000, X = e => ml + e / maxE * (W - ml - mr), maxY = Math.max(pay(maxE, 1), maxE * (1 - sh)), Y = v => mt + (1 - v / maxY) * (H - mt - mb);
        let s = '';
        for (let v = 0; v <= maxY; v += 5000) s += `<line x1="${ml}" x2="${W - mr}" y1="${Y(v)}" y2="${Y(v)}" stroke="#2B242018"/><text x="${ml - 5}" y="${Y(v) + 4}" text-anchor="end">${v / 10000}亿</text>`;
        for (let e = 0; e <= maxE; e += 5000) s += `<text x="${X(e)}" y="${H - 8}" text-anchor="middle">${e / 10000}亿</text>`;
        const pts = f => Array.from({ length: 121 }, (_, k) => { const e = k / 120 * maxE; return `${k ? 'L' : 'M'}${X(e).toFixed(1)},${Y(f(e)).toFixed(1)}`; }).join('');
        s += `<path d="${pts(e => pay(e, 0))}" fill="none" stroke="#2F6F73" stroke-width="2.4"/><path d="${pts(e => pay(e, 1))}" fill="none" stroke="#2F6F73" stroke-width="2" stroke-dasharray="6 4"/><path d="${pts(e => e - pay(e, 0))}" fill="none" stroke="#B9472F" stroke-width="2.4"/><path d="${pts(e => e - pay(e, 1))}" fill="none" stroke="#B9472F" stroke-width="2" stroke-dasharray="6 4"/>`;
        s += `<line x1="${X(ex)}" x2="${X(ex)}" y1="${mt}" y2="${H - mb}" stroke="#2B2420"/>`;
        s += `<text x="${ml + 8}" y="${mt + 14}"><tspan fill="#2F6F73">— 投资人（不参与）  - - 投资人（参与）</tspan></text><text x="${ml + 8}" y="${mt + 32}"><tspan fill="#B9472F">— 其他股东（不参与）  - - 其他股东（参与）</tspan></text>`;
        return `<svg viewBox="0 0 ${W} ${H}">${s}</svg>`;
      };
      const fd = Q.fig($('#xf'), draw);
      const upd = () => {
        ex = +$('#xr').value; $('#xv').textContent = fmt(ex, 0) + ' 万元'; fd();
        const a = pay(ex, 0), b = pay(ex, 1), conv = V.inv / sh;
        $('#xd').innerHTML = `<h3>退出 ${fmt(ex, 0)} 万时</h3><div class="tbl"><table><thead><tr><th></th><th class="n">投资人</th><th class="n">其他股东</th></tr></thead><tbody><tr><td>不参与分配</td><td class="n">${fmt(a, 0)}</td><td class="n">${fmt(ex - a, 0)}</td></tr><tr><td>参与分配</td><td class="n">${fmt(b, 0)}</td><td class="n">${fmt(ex - b, 0)}</td></tr></tbody></table></div>
          <p style="margin:8px 0 0">${ex < V.inv ? '退出金额连本金都不到，全部归投资人，创始人一分钱拿不到。' : ex < conv ? `退出低于 ${fmt(conv, 0)} 万时，不参与型投资人选择拿回本金，比按股份分更多。` : '退出足够大时，不参与型投资人会选择转成普通股按比例分。'}参与型条款下，投资人既拿本金又按比例分剩余，创始人在中等规模的退出里损失最大。</p>
          <p class="muted" style="margin:8px 0 0">教训：估值高不等于条款好。谈判时，创始人常用更高估值换更严条款，结果在“不温不火”的退出里吃亏。</p>`;
      };
      $('#xr').oninput = upd; upd();
    } }
  ] };

  /* ======================= 我的小屋 ======================= */
  Q.ROOMS.home = { tabs: [
    { id: 'me', name: '我的记录', render(el) {
      const p = S.profile, qz = S.journal.filter(j => j.kind === 'quiz'), ok = qz.filter(j => j.data && j.data.ok).length;
      const kinds = { start: '入城', quiz: '小题', note: '看法', trade: '交易', pivot: '复盘', stage: '书院', quant: '量化', vc: '创投', order: '下单' };
      el.innerHTML = `<div class="cols"><div><div class="kpis"><div class="kpi"><b>${S.journal.length}</b><span>条学习记录</span></div><div class="kpi"><b>${qz.length ? ok + ' / ' + qz.length : '—'}</b><span>新闻小题答对</span></div><div class="kpi"><b>${S.trades.length}</b><span>轮盲测交易</span></div><div class="kpi"><b>${Q.STAGES.filter(s => S.done[s.id]).length}</b><span>完成的书院阶段</span></div></div>
        <div class="card"><h3>判断日志</h3><div class="log">${S.journal.length ? S.journal.slice(0, 60).map(j => `<div class="le"><span class="tiny">${new Date(j.t).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · ${kinds[j.kind] || j.kind}</span><br>${esc(j.text)}</div>`).join('') : '<p class="muted">还没有记录。去晨报社答一道小题，或在交易所做一轮盲测。</p>'}</div></div></div>
        <div><div class="card" style="text-align:center"><canvas id="hav" width="240" height="280" style="width:120px;height:140px"></canvas><h3>${esc(p.name)}</h3>
          <label class="muted">讲解深度 <select id="lvsel">${[['zero', '完全零基础'], ['some', '有一点基础'], ['trade', '自己交易过'], ['pro', '金融相关背景']].map(o => `<option value="${o[0]}" ${p.level === o[0] ? 'selected' : ''}>${o[1]}</option>`).join('')}</select></label></div>
        <div class="card"><h3>铜板对你的认识</h3><p class="muted" style="margin:0 0 8px">铜板读你的判断日志，总结你的思考习惯和下一步该练什么。这就是钱路城“越用越懂你”的部分。</p><button class="btn teal sm" id="mem">生成我的学习画像</button><div class="ai-out" id="memo" hidden></div></div>
        <div class="card"><h3>重新开始</h3><p class="muted" style="margin:0 0 8px">清除本浏览器里的所有记录，重新入城登记。</p><button class="btn sm" id="rst">清除并重来</button><div id="rstc"></div></div></div></div>`;
      const g = $('#hav').getContext('2d'); g.fillStyle = '#E9D8B3'; g.fillRect(0, 0, 240, 280); Q.drawKid(g, 120, 250, 4.2, p.look, 0, 1);
      $('#lvsel').onchange = e => { p.level = e.target.value; Q.save(); Q.toast('之后的讲解会按新的深度来'); };
      $('#mem').onclick = () => Q.aiInto($('#memo'), `${Q.context()}\n【完整判断日志（最近 40 条）】\n${S.journal.slice(0, 40).map(j => '- ' + j.text).join('\n')}\n\n请总结：1）这位用户目前掌握了什么；2）他的判断习惯（例如是否追涨、是否重视数据）；3）下一周最该练的两件事，分别对应钱路城的哪个房间。`, '离线版：多做几次晨报社小题和盲测交易，记录越多，画像越准。');
      $('#rst').onclick = () => { $('#rstc').innerHTML = '<p class="note" style="margin-top:8px">确定吗？所有记录都会消失。<button class="btn sm pri" id="rst2">确定清除</button></p>'; $('#rst2').onclick = Q.reset; };
    } }
  ] };
})();
