/* 钱路城 v4 · rooms A: 书院 / 晨报社 / 观潮台 */
(function () {
  const { $, $$, esc, fmt, pct, cls, S } = Q;
  const lvKey = () => ['trade', 'pro'].includes((S.profile || {}).level) ? 'pro' : 'zero';

  /* ======================= 书院 ======================= */
  const STAGES = [
    { id: 'L0', name: '钱的地基', goal: '先让自己的钱不出事：预算、应急金、负债、复利。', learn: ['记账与预算，算清每月结余', '应急金：3–6 个月开销', '信用卡、花呗、网贷的真实年化', '复利与通胀'],
      books: [['金钱心理学', '摩根·豪泽尔', '理财首先是行为问题，不是智商问题', '入门'], ['指数基金投资指南', '银行螺丝钉', '国内最常见的指数基金入门读物，概念讲得直白', '入门']],
      res: [['中国投资者网（证监会投教平台）', 'https://www.investor.gov.cn/'], ['中国人民银行 金融知识普及', 'http://www.pbc.gov.cn/']], room: ['home', '去小屋记下你的学习目标'], check: ['我能说出自己每月的结余大概是多少', '我知道一笔分期的真实年化利率怎么估'] },
    { id: 'L1', name: '市场是怎么运作的', goal: '知道股票、债券、基金、指数、交易所分别是什么，钱是怎么流动的。', learn: ['股票、债券、基金、ETF 的区别', '指数怎么编制，为什么有“权重股”', '一级市场与二级市场', '交易所、券商、结算的分工'],
      books: [['漫步华尔街', '伯顿·马尔基尔', '五十年来最经典的大众投资书，讲清楚市场有效与指数投资', '入门'], ['伟大的博弈', '约翰·S·戈登', '用华尔街两百年的故事理解市场为什么长这样', '入门'], ['金融市场基础知识', '中国证券业协会（从业资格教材）', '国内制度最权威的系统讲法，2026 年起大纲新增纪法知识', '进阶']],
      res: [['耶鲁大学 Robert Shiller《金融市场》（Coursera）', 'https://www.coursera.org/learn/financial-markets-global'], ['上交所投资者教育', 'https://edu.sse.com.cn/'], ['深交所投资者服务', 'https://investor.szse.cn/']], room: ['news', '去晨报社读今天的盘面'], check: ['我能解释为什么上证涨了、沪深300 却可能跌', '我知道 ETF 和普通基金的区别'] },
    { id: 'L2', name: '读懂一家公司', goal: '能从财报和公告里看出一家公司怎么赚钱、值多少钱。', learn: ['三张报表：利润表、资产负债表、现金流量表', '商业模式与护城河', '估值：市盈率、市净率、现金流折现', '读公告：回购、增发、并购、立案'],
      books: [['手把手教你读财报', '唐朝', '中文世界最好上手的财报书', '入门'], ['聪明的投资者', '本杰明·格雷厄姆', '安全边际与“市场先生”', '进阶'], ['巴菲特致股东的信', '沃伦·巴菲特', '伯克希尔官网免费公开的 60 年原文，最好的案例库', '进阶'], ['估值：难点、解决方案及相关案例', '阿斯沃斯·达摩达兰', '估值方法的系统讲法', '专业']],
      res: [['达摩达兰免费估值课程与数据（NYU）', 'https://pages.stern.nyu.edu/~adamodar/'], ['巨潮资讯网（法定信息披露平台）', 'http://www.cninfo.com.cn/'], ['伯克希尔致股东信原文', 'https://www.berkshirehathaway.com/letters/letters.html']], room: ['news', '去晨报社读一条公司公告'], check: ['我能从年报里找到经营现金流', '我能解释回购为什么可能提高每股收益'] },
    { id: 'L3', name: '交易、风险与行为', goal: '理解订单怎么成交、仓位怎么控制、自己会犯哪些心理错误。', learn: ['订单类型、流动性、买卖价差', '仓位管理与止损', '回撤与波动率', '追涨杀跌、过度自信、损失厌恶'],
      books: [['Trading and Exchanges（交易与交易所）', '拉里·哈里斯', '市场微观结构的标准教材：谁在和你交易', '专业'], ['思考，快与慢', '丹尼尔·卡尼曼', '行为偏差的源头', '入门'], ['期货市场技术分析', '约翰·墨菲', '技术分析是市场的“语言”，学会读，不迷信', '进阶'], ['海龟交易法则', '柯蒂斯·费思', '规则化交易与仓位管理的经典案例', '进阶']],
      res: [['证监会投资者保护：风险提示', 'https://www.investor.gov.cn/']], room: ['exchange', '去交易所做一轮盲测'], check: ['我能算出一次交易的最大回撤', '我能说出自己最常犯的一个交易错误'] },
    { id: 'L4', name: '宏观与市场的互馈', goal: '看懂利率、通胀、汇率、政策和资金流怎么推动价格，价格又怎么反过来改变它们。', learn: ['利率是资产定价的锚', '通胀、汇率与资本流动', '中国的政策传导与稳市工具', '反身性：价格改变基本面'],
      books: [['置身事内', '兰小欢', '理解中国经济与政策最好的入门书', '入门'], ['债务危机', '瑞·达利欧', '用大量历史案例讲清信贷周期', '进阶'], ['金融炼金术', '乔治·索罗斯', '反身性：市场与现实的互相塑造', '专业'], ['非理性繁荣', '罗伯特·希勒', '泡沫与情绪的系统研究', '进阶']],
      res: [['MIT 公开课 15.401 金融理论（Andrew Lo）', 'https://ocw.mit.edu/courses/15-401-finance-theory-i-fall-2008/'], ['中国人民银行 货币政策执行报告', 'http://www.pbc.gov.cn/'], ['国家统计局 数据发布', 'https://www.stats.gov.cn/']], room: ['news', '去晨报社看今日互馈图'], check: ['我能画出“油价 → 通胀 → 利率 → 股票估值”这条链', '我能解释日元急升为什么会波及全球'] },
    { id: 'L5', name: '组合与专业体系', goal: '用资产配置的语言思考，并对接行业认可的知识体系。', learn: ['风险与收益、分散化', 'CAPM 与因子', '资产配置与再平衡', '从业资格与 CFA 的知识框架'],
      books: [['投资学', '博迪、凯恩、马库斯', '全球商学院标准教材', '专业'], ['主动投资组合管理', '格里纳德、卡恩', '机构投资的数学框架', '专业']],
      res: [['中国证券业协会（从业资格、2026 新大纲）', 'https://www.sac.net.cn/'], ['中国证券投资基金业协会（基金从业资格）', 'https://www.amac.org.cn/'], ['CFA Institute', 'https://www.cfainstitute.org/']], room: ['quant', '去量化工坊看看组合的回撤'], check: ['我能解释分散化为什么能降低风险', '我知道从业资格和 CFA 分别考什么'] },
    { id: 'L6', name: '量化入门', goal: '把投资想法写成规则和代码，在历史数据上检验，学会识别过拟合。', learn: ['Python 与数据处理', '回测框架与交易成本', '样本内 / 样本外', '因子与机器学习的陷阱'],
      books: [['Python 金融大数据分析', '伊夫·希尔皮斯科', '用 Python 做金融分析的工具书', '进阶'], ['量化交易', '欧内斯特·陈', '个人量化从零起步的路线', '进阶'], ['打开量化投资的黑箱', '里什·纳兰', '量化机构是怎么运作的', '进阶'], ['Advances in Financial Machine Learning', '马科斯·洛佩斯·德普拉多', '回测过拟合与金融机器学习', '专业']],
      res: [['MIT 18.S096 金融中的数学专题', 'https://ocw.mit.edu/courses/18-s096-topics-in-mathematics-with-applications-in-finance-fall-2013/'], ['Microsoft Qlib（开源量化平台）', 'https://github.com/microsoft/qlib'], ['vn.py（国内开源交易框架）', 'https://github.com/vnpy/vnpy']], room: ['quant', '去量化工坊跑第一条策略'], check: ['我能说出回测里最常见的三个坑', '我知道为什么参数“最优”往往样本外失效'] },
    { id: 'V', name: '支线：一级市场与风投', goal: '理解公司上市之前的融资：估值、条款、稀释与退出。', learn: ['投前、投后估值与股权结构表', '期权池与稀释', '清算优先权与退出瀑布', '幂律：为什么 VC 只看少数大赢家'],
      books: [['风险投资交易（Venture Deals）', '布拉德·菲尔德、杰森·门德尔松', '投资条款最清楚的实务书', '进阶'], ['风险投资史（The Power Law）', '塞巴斯蒂安·马拉比', '硅谷 VC 的历史与方法', '入门'], ['从 0 到 1', '彼得·蒂尔', '创业者与投资人如何看待垄断与增长', '入门']],
      res: [['上交所科创板 发行上市审核信息公开', 'https://kcb.sse.com.cn/'], ['中国证券投资基金业协会 私募基金信息公示', 'https://gs.amac.org.cn/']], room: ['vc', '去创投街做一回分析师'], check: ['我能算出一轮融资后的创始人持股', '我能解释 1 倍不参与清算优先权'] }
  ];
  Q.STAGES = STAGES;
  const startAt = () => ({ zero: 0, some: 1, trade: 2, pro: 3 })[(S.profile || {}).level] || 0;
  Q.ROOMS.academy = { tabs: [
    { id: 'path', name: '学习路线', render(el) {
      const st = startAt(), goals = (S.profile || {}).goals || [];
      const doneN = STAGES.filter(s => S.done[s.id]).length;
      el.innerHTML = `<div class="cols"><div>
        <p class="lede">从管好自己的钱，到看懂市场、读懂公司、理解宏观互馈，再到量化和一级市场。按你的情况，建议从 <b>${STAGES[st].id} ${STAGES[st].name}</b> 开始。</p>
        <div id="stg"></div></div>
        <div style="position:sticky;top:0"><div class="card"><h3>你的进度</h3><div class="kpis"><div class="kpi"><b>${doneN} / ${STAGES.length}</b><span>完成的阶段</span></div><div class="kpi"><b>${S.journal.length}</b><span>条学习记录</span></div></div>
        <p class="muted">每个阶段勾完“我能做到”就算完成。书单里标“入门 / 进阶 / 专业”，中文版书名以出版社为准。</p></div>
        <div class="card"><h3>为什么这样排</h3><p class="muted" style="margin:0">参考了中国证券业协会从业资格大纲、CFA 知识体系、高校金融课程（耶鲁、MIT、NYU 公开课）和量化社区的常见路线。顺序原则：先防守后进攻、先制度后技巧、先理解再建模。</p></div>
        <div class="card"><h3>问铜板</h3><p class="muted" style="margin:0 0 8px">不知道先读哪本？让铜板按你的目标挑。</p><button class="btn teal sm" id="pickb">帮我挑第一本书</button><div class="ai-out" id="pickout" hidden></div></div></div></div>`;
      $('#stg').innerHTML = STAGES.map((s, i) => {
        const emph = (s.id === 'L6' && goals.includes('quant')) || (s.id === 'V' && goals.includes('vc')) || (s.id === 'L3' && goals.includes('stock')) || (s.id === 'L4' && goals.includes('news')) || (s.id === 'L0' && goals.includes('money'));
        return `<div class="stage ${S.done[s.id] ? 'done' : i === st ? 'on' : ''}"><div class="num">${s.id}</div><div>
          <h3 style="font-size:22px">${esc(s.name)} ${emph ? '<span class="chip" style="background:var(--mustard)">你的重点</span>' : ''} ${i === st ? '<span class="chip">从这里开始</span>' : ''}</h3>
          <p style="margin:4px 0">${esc(s.goal)}</p>
          <details ${i === st ? 'open' : ''}><summary style="cursor:pointer;font-weight:600">学什么、读什么、去哪练</summary>
          <ul style="margin:6px 0">${s.learn.map(x => `<li>${esc(x)}</li>`).join('')}</ul>
          <div class="books">${s.books.map(b => `<div class="bk"><b>《${esc(b[0])}》</b><i>${esc(b[1])} · ${esc(b[3])}</i><br>${esc(b[2])}</div>`).join('')}</div>
          <div style="margin-top:8px" class="muted">${s.res.map(r => `<a href="${esc(r[1])}" target="_blank" rel="noopener">${esc(r[0])}</a>`).join(' · ')}</div>
          <div class="row" style="margin-top:8px"><button class="btn sm" data-go="${s.room[0]}">${esc(s.room[1])}</button></div>
          <div style="margin-top:8px">${s.check.map((c, k) => `<label class="ck" style="display:flex;margin:4px 0"><input type="checkbox" data-c="${s.id}-${k}" ${S.done[s.id + '-' + k] ? 'checked' : ''}> 我能做到：${esc(c)}</label>`).join('')}</div>
          </details></div></div>`;
      }).join('');
      $$('[data-go]', el).forEach(b => b.onclick = () => { Q.closeRoom(); Q.walkTo(b.dataset.go); });
      $$('input[data-c]', el).forEach(c => c.onchange = () => {
        S.done[c.dataset.c] = c.checked; const sid = c.dataset.c.split('-')[0], s = STAGES.find(x => x.id === sid);
        const all = s.check.every((_, k) => S.done[sid + '-' + k]);
        if (all && !S.done[sid]) { S.done[sid] = true; Q.log('stage', `完成书院阶段 ${sid}「${s.name}」`); Q.toast(`完成 ${sid} ${s.name}`); }
        if (!all) S.done[sid] = false; Q.save();
      });
      $('#pickb').onclick = () => {
        const list = STAGES.map(s => s.id + ' ' + s.name + '：' + s.books.map(b => '《' + b[0] + '》' + b[3]).join('、')).join('\n');
        Q.aiInto($('#pickout'), `${Q.context()}\n【书院书单】\n${list}\n\n请只从书单里为这位用户挑 1 本最该先读的书和 1 本第二本，说明理由（结合他的水平和目标），并给出读第一本时的一个小练习。`,
          `离线建议：从《${STAGES[st].books[0][0]}》开始，它在 ${STAGES[st].id}「${STAGES[st].name}」阶段，最贴合你现在的水平。读完一章就去对应的房间练一次。`);
      };
    } },
    { id: 'cert', name: '证书与课程地图', render(el) {
      el.innerHTML = `<p class="lede">如果你想把学习变成行业认可的能力，下面是国内外常见的资格与课程，以及它们和钱路城各阶段的对应。</p>
      <div class="tbl"><table><thead><tr><th>名称</th><th>发证 / 开课方</th><th>覆盖内容</th><th>对应阶段</th><th>适合谁</th></tr></thead><tbody>
      <tr><td>证券从业资格（金融市场基础知识、证券市场基本法律法规）</td><td>中国证券业协会</td><td>市场制度、产品、法规；2026 年起新增纪法知识考核</td><td>L1、L5</td><td>想进券商、了解 A 股制度</td></tr>
      <tr><td>基金从业资格</td><td>中国证券投资基金业协会</td><td>基金法规、投资管理基础</td><td>L1、L5</td><td>想进公募、私募、销售机构</td></tr>
      <tr><td>CFA 一级至三级</td><td>CFA Institute</td><td>道德、数量方法、经济学、财报、估值、组合管理</td><td>L2–L5</td><td>投研、资管、PE/VC</td></tr>
      <tr><td>Financial Markets（Coursera）</td><td>耶鲁大学 Robert Shiller</td><td>金融市场、行为金融、风险管理</td><td>L1、L4</td><td>零基础到入门</td></tr>
      <tr><td>15.401 Finance Theory I</td><td>MIT OpenCourseWare</td><td>现值、债券、股票、CAPM、资本预算</td><td>L4、L5</td><td>想打理论底子</td></tr>
      <tr><td>18.S096 金融中的数学专题</td><td>MIT OpenCourseWare</td><td>时间序列、随机过程、组合优化</td><td>L6</td><td>量化方向</td></tr>
      <tr><td>估值课程（免费）</td><td>NYU Aswath Damodaran</td><td>DCF、相对估值、行业数据</td><td>L2</td><td>想学估值</td></tr>
      </tbody></table></div>
      <p class="tiny" style="margin-top:8px">课程与考试信息以发证方官网为准。钱路城后续会把这些大纲拆成知识点，挂到每个房间的练习上。</p>`;
    } }
  ] };

  /* ======================= 晨报社 ======================= */
  const NODES = [
    ['hormuz', '霍尔木兹油轮触雷', 0, .08], ['data', '美国经济数据偏强', 0, .3], ['chip', '美国查芯片流向', 0, .52], ['boj', '日本干预 / 加息预期', 0, .72], ['nt', '国家队买宽基 ETF', 0, .9],
    ['oil', '油价', 1, .08], ['infl', '通胀预期', 1, .24], ['cut', '降息预期', 1, .4], ['ust', '美债收益率', 1, .56], ['jpy', '日元', 1, .74], ['lev', '杠杆与资金', 1, .9],
    ['gold', '黄金', 2, .06], ['growth', '成长股估值', 2, .24], ['usd', '美元', 2, .4], ['nvda', '英伟达', 2, .54], ['cnai', 'A 股算力 / 半导体', 2, .7], ['ashare', 'A 股指数', 2, .88],
    ['carry', '套息交易平仓', 3, .5], ['em', '新兴市场资金', 3, .3], ['acct', '新开户与情绪', 3, .82], ['reg', '监管再调节', 3, .96]
  ];
  const EDGES = [
    ['hormuz', 'oil', 1, 'n_hormuz'], ['hormuz', 'gold', 1, 'n_hormuz'], ['oil', 'infl', 1, 'n_hormuz'], ['infl', 'cut', -1, 'n_hormuz'], ['data', 'cut', -1, 'n_ust'], ['cut', 'ust', -1, 'n_ust'],
    ['ust', 'growth', -1, 'n_ust'], ['ust', 'usd', 1, 'n_ust'], ['usd', 'em', -1, 'n_ust'], ['em', 'ashare', -1, 'n_ust', 1],
    ['chip', 'nvda', -1, 'n_nvda'], ['chip', 'cnai', 1, 'n_nvda'], ['cnai', 'ashare', 1, 'n_sector'],
    ['boj', 'jpy', 1, 'n_jpy'], ['jpy', 'carry', 1, 'n_jpy'], ['carry', 'growth', -1, 'n_jpy', 1],
    ['nt', 'ashare', 1, 'n_etf'], ['lev', 'ashare', 1, 'n_margin'], ['ashare', 'acct', 1, 'n_accounts'], ['acct', 'lev', 1, 'n_accounts', 1], ['ashare', 'reg', 1, 'n_margin'], ['reg', 'lev', -1, 'n_margin', 1]
  ];
  const themeOf = id => (Q.D.news.themes.find(t => t.id === id) || {});
  function newsCard(it, open) {
    const th = themeOf(it.theme), lv = it._lv || lvKey(), q = it.quiz, ans = S.quiz[it.id];
    const arrow = d => d === '+' ? '<span class="ar up">↑</span>' : d === '-' ? '<span class="ar dn">↓</span>' : '<span class="ar" style="color:var(--mustard)">?</span>';
    return `<div class="ni" data-id="${it.id}" style="border-left:8px solid ${th.color}">
      <button aria-expanded="${!!open}"><span class="row"><span class="chip">${esc(it.cat)}</span><span class="tiny">${esc(th.name)}</span>${it.flag ? `<span class="chip" style="border-color:var(--brick);color:var(--brick)">${esc(it.flag)}</span>` : ''}</span>
      <span class="t">${esc(it.title)}</span><span class="o">${esc(it.one[lv])}</span></button>
      ${open ? `<div class="more">
        <div class="row"><span class="tiny">讲法：</span><div class="seg"><button data-lv="zero" aria-pressed="${lv === 'zero'}">大白话</button><button data-lv="pro" aria-pressed="${lv === 'pro'}">专业版</button></div><button class="btn sm teal" data-ai="1">让铜板按我的水平再讲</button></div>
        <div class="ai-out" hidden></div>
        ${q && ans == null ? `<div class="card" style="background:#FFF4D6"><div class="lab">先猜一猜，再看解释</div><p style="margin:4px 0">${esc(q.q)}</p>${q.opts.map((o, k) => `<button class="opt" data-q="${k}">${esc(o)}</button>`).join('')}</div>` : ''}
        ${q && ans != null ? `<div class="note">你选了“${esc(q.opts[ans])}”，${ans === q.ans ? '答对了。' : '正确的是“' + esc(q.opts[q.ans]) + '”。'}${esc(q.explain)}</div>` : ''}
        ${!q || ans != null ? `
        <div><div class="lab">发生了什么</div><ul>${it.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul></div>
        <div><div class="lab">为什么重要</div><div>${esc(it.why)}</div></div>
        <div><div class="lab">影响链（↑ 推高，↓ 压低，? 不确定）</div><div class="chain">${it.chain.map(c => `<div class="lk"><span class="a">${esc(c.a)}</span>${arrow(c.dir)}<span class="b">${esc(c.b)}</span>${c.note ? `<span class="n">${esc(c.note)}</span>` : ''}</div>`).join('')}</div></div>
        <div><div class="lab">你可以接着观察</div><ul>${it.watch.map(w => `<li>${esc(w)}</li>`).join('')}</ul></div>
        <div class="row"><span class="lab">名词：</span>${it.terms.map(t => `<button class="chip" data-term="${esc(t)}" style="cursor:pointer">${esc(t)}</button>`).join('')}</div>
        <div class="tiny">来源：${it.src.map(s => `<a href="${esc(s.u)}" target="_blank" rel="noopener">${esc(s.n)}</a>`).join(' · ')}</div>
        <div class="row"><input type="text" placeholder="写一句你的看法，记进判断日志" style="flex:1" data-note><button class="btn sm" data-save>记下</button></div>` : ''}
      </div>` : ''}</div>`;
  }
  function bindNews(box, items, rer) {
    $$('.ni', box).forEach(card => {
      const it = items.find(x => x.id === card.dataset.id);
      $(':scope>button', card).onclick = () => { it._open = !it._open; rer(); };
      $$('[data-lv]', card).forEach(b => b.onclick = () => { it._lv = b.dataset.lv; rer(); });
      $$('[data-q]', card).forEach(b => b.onclick = () => { const k = +b.dataset.q; S.quiz[it.id] = k; Q.log('quiz', `晨报社小题「${it.quiz.q}」选了“${it.quiz.opts[k]}”，${k === it.quiz.ans ? '答对' : '答错'}`, { id: it.id, ok: k === it.quiz.ans }); rer(); });
      const ai = $('[data-ai]', card); if (ai) ai.onclick = () => Q.aiInto($('.ai-out', card), `${Q.context()}\n【新闻】${it.title}\n事实：${it.facts.join(' ')}\n影响链：${it.chain.map(c => c.a + (c.dir === '+' ? '推高' : c.dir === '-' ? '压低' : '不确定地影响') + c.b).join('；')}\n\n请用适合这位用户的方式重新讲这条新闻：先一句话讲清发生了什么，再用一个类比讲为什么重要，最后说它和用户自己的生活或钱有什么关系。不要给投资建议。`, `离线版：${it.one.zero} ${it.why}`);
      $$('[data-term]', card).forEach(b => b.onclick = () => { const out = $('.ai-out', card); Q.aiInto(out, `${Q.context()}\n请用 3 句话解释金融名词“${b.dataset.term}”，并用今天这条新闻“${it.title}”举例。`, `“${b.dataset.term}”：铜板离线时没法展开讲，可以在书院对应阶段的书里查到。`); });
      const sv = $('[data-save]', card); if (sv) sv.onclick = () => { const v = $('[data-note]', card).value.trim(); if (!v) return; Q.log('note', `读「${it.title}」：${v}`, { id: it.id }); $('[data-note]', card).value = ''; Q.toast('记进判断日志了'); };
    });
  }
  function webFig(el, sel) {
    return Q.fig(el, (W, H) => {
      const narrow = W < 640, colX = narrow ? [.02, .27, .52, .76] : [.02, .27, .53, .79], bw = narrow ? W * .22 : Math.min(170, W * .19), bh = 30;
      const pos = {}; NODES.forEach(n => { pos[n[0]] = [colX[n[2]] * W, 20 + n[3] * (H - 56)]; });
      const on = sel ? new Set([sel, ...EDGES.filter(e => e[0] === sel || e[1] === sel).flatMap(e => [e[0], e[1]])]) : null;
      let s = `<defs>${['up', 'dn'].map(k => `<marker id="m${k}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0,0L10,5L0,10z" fill="${k === 'up' ? '#B9472F' : '#2F7A55'}"/></marker>`).join('')}</defs>`;
      ['事件', '传导变量', '资产价格', '反馈'].forEach((t, i) => { s += `<text x="${colX[i] * W + 2}" y="12" style="font-weight:700">${t}</text>`; });
      EDGES.forEach(e => {
        const a = pos[e[0]], b = pos[e[1]]; if (!a || !b) return;
        const back = b[0] <= a[0];
        const x1 = back ? a[0] : a[0] + bw, y1 = a[1] + bh / 2, x2 = back ? b[0] + bw : b[0], y2 = b[1] + bh / 2;
        const dim = on && !(on.has(e[0]) && on.has(e[1]) && (e[0] === sel || e[1] === sel));
        const mx = back ? Math.max(x1, x2) + 40 : (x1 + x2) / 2;
        const d = back ? `M${x1 + bw},${y1} C${x1 + bw + 50},${y1} ${x2 + 50},${y2} ${x2},${y2}` : `M${x1},${y1} C${mx},${y1} ${mx},${y2} ${x2},${y2}`;
        s += `<path d="${d}" fill="none" stroke="${e[2] > 0 ? '#B9472F' : '#2F7A55'}" stroke-width="${dim ? 1 : 2.2}" opacity="${dim ? .18 : .9}" ${e[4] ? 'stroke-dasharray="5 4"' : ''} marker-end="url(#m${e[2] > 0 ? 'up' : 'dn'})"/>`;
      });
      NODES.forEach(n => {
        const [x, y] = pos[n[0]], dim = on && !on.has(n[0]);
        s += `<g data-n="${n[0]}" style="cursor:pointer" opacity="${dim ? .3 : 1}"><rect x="${x}" y="${y}" width="${bw}" height="${bh}" fill="${n[0] === sel ? '#E0A93B' : '#FFFaf0'}" stroke="#2B2420" stroke-width="2"/><text x="${x + 8}" y="${y + 20}" style="font-size:${narrow ? 12 : 14}px">${esc(n[1])}</text></g>`;
      });
      return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="今日新闻互馈图">${s}</svg>`;
    });
  }
  Q.ROOMS.news = { tabs: [
    { id: 'today', name: '今日要闻', needsData: 1, render(el) {
      const n = Q.D.news; let theme = Q.roomArg === 'rates' ? 'rates' : null; Q.roomArg = null;
      const paint = () => {
        const items = n.items.filter(i => !theme || i.theme === theme);
        el.innerHTML = `<div class="tiny">更新于 ${esc(n.asof)} · ${esc(n.editor)} · 解读用于学习，不构成投资建议</div>
          <h3 style="font-size:28px;margin:8px 0 12px;line-height:1.25">${esc(n.headline)}</h3>
          <div class="theme">${n.themes.map(t => `<button class="th" data-th="${t.id}" aria-pressed="${theme === t.id}" style="border-left:8px solid ${t.color}"><b>${esc(t.name)}</b><span>${esc(t.line)}</span></button>`).join('')}</div>
          <div class="row" style="margin-bottom:10px"><span class="muted">${theme ? '只看「' + esc(themeOf(theme).name) + '」' : '全部 ' + n.items.length + ' 条'}</span>${theme ? '<button class="btn sm" id="allb">看全部</button>' : ''}</div>
          <div class="news" id="nl">${items.map(i => newsCard(i, i._open)).join('')}</div>`;
        $$('.th', el).forEach(b => b.onclick = () => { theme = theme === b.dataset.th ? null : b.dataset.th; paint(); });
        const ab = $('#allb'); if (ab) ab.onclick = () => { theme = null; paint(); };
        bindNews($('#nl'), n.items, paint);
      };
      paint();
    } },
    { id: 'web', name: '今日互馈图', needsData: 1, render(el) {
      let sel = 'ust';
      el.innerHTML = `<div class="cols"><div><p class="lede">今天的新闻不是孤立的。点一个节点，看它从哪里来、推动了谁。虚线是“价格反过来改变现实”的反馈。</p>
        <div class="fig" id="wf" style="min-height:560px"></div><p class="tiny">红色箭头＝推高，绿色箭头＝压低（与 A 股红涨绿跌一致）。</p></div>
        <div><div class="card" id="wd"></div></div></div>`;
      const fig = $('#wf');
      const detail = () => {
        const node = NODES.find(x => x[0] === sel), es = EDGES.filter(e => e[0] === sel || e[1] === sel);
        const nm = id => NODES.find(x => x[0] === id)[1];
        const items = [...new Set(es.map(e => e[3]))].map(id => Q.D.news.items.find(i => i.id === id)).filter(Boolean);
        $('#wd').innerHTML = `<h3>${esc(node[1])}</h3><ul>${es.map(e => `<li>${esc(nm(e[0]))} ${e[2] > 0 ? '推高' : '压低'} ${esc(nm(e[1]))}${e[4] ? '（反馈）' : ''}</li>`).join('')}</ul>
          <div class="lab" style="margin-top:8px">相关新闻</div>${items.map(i => `<p style="margin:4px 0">· ${esc(i.title)}</p>`).join('')}
          <button class="btn sm teal" id="wai" style="margin-top:8px">让铜板讲这一条传导</button><div class="ai-out" hidden id="wao"></div>`;
        $('#wai').onclick = () => Q.aiInto($('#wao'), `${Q.context()}\n【今日互馈图中的节点】${node[1]}\n相关关系：${es.map(e => nm(e[0]) + (e[2] > 0 ? '推高' : '压低') + nm(e[1])).join('；')}\n相关新闻：${items.map(i => i.title + '（' + i.facts[0] + '）').join('；')}\n\n请讲清这个节点上的传导机制，并指出哪一环最不确定、用户可以观察什么数据来验证。`, '离线版：沿着箭头读一遍，每一环问自己“这一步一定成立吗？靠什么数据验证？”');
      };
      const redraw = webFig(fig, null);
      const re = () => { fig._ro.disconnect(); webFig(fig, sel); bind(); detail(); };
      const bind = () => setTimeout(() => $$('[data-n]', fig).forEach(gn => gn.onclick = () => { sel = gn.getAttribute('data-n'); re(); }), 30);
      re();
    } },
    { id: 'method', name: '怎么读一条新闻', render(el) {
      el.innerHTML = `<div class="grid2"><div class="card"><h3>五步读新闻</h3><ol style="padding-left:20px;margin:0">
        <li><b>分清事实和观点</b>：数字、公告、数据是事实；“利好”“拐点”是观点。今天的新浪文章标题《两个大利好落地，A 股临近重大拐点》就是观点。</li>
        <li><b>找到主体</b>：被立案的是公司还是股东？增资的是母公司还是子公司？</li>
        <li><b>量化规模</b>：回购 19 亿听起来很多，但只占总股本 0.67%。</li>
        <li><b>画出传导链</b>：事件 → 哪个变量 → 哪类资产，每一环都问“一定吗”。</li>
        <li><b>写下可验证的信号</b>：说清楚什么数据出来时，你会改变看法。</li></ol></div>
        <div class="card"><h3>来源可信度分级</h3><div class="tbl"><table><thead><tr><th>等级</th><th>例子</th><th>怎么用</th></tr></thead><tbody>
        <tr><td>A 原始来源</td><td>交易所公告、巨潮资讯、央行、统计局、公司年报</td><td>作为事实依据</td></tr>
        <tr><td>B 专业媒体</td><td>财新、第一财经、证券时报、路透、彭博</td><td>事实可用，观点需辨别</td></tr>
        <tr><td>C 聚合与快讯</td><td>门户快讯、AI 快讯、券商晨报</td><td>线索，回到 A 级核实</td></tr>
        <tr><td>D 自媒体与论坛</td><td>公众号、股吧、短视频</td><td>只看情绪，不当事实</td></tr></tbody></table></div>
        <p class="tiny">今天的解读主要来自 B、C 级来源，带红色标记（如“仅核到标题”“报道未经公司确认”）的条目还需要回到公告原文。</p></div></div>`;
    } }
  ] };

  /* ======================= 观潮台 ======================= */
  const EVENTS = [
    { d: '2026-12-01', t: '融资保证金比例降至 80% 起实施（仅见标题）', id: 'n_margin' },
    { d: '2026-12-02', t: '三大指数缩量小涨，科技领涨', id: 'n_close' },
    { d: '2026-12-03', t: '国资委组建中国特化集团，化工领涨；指数缩量小跌', id: 'n_chem' },
    { d: '2026-12-04', t: '创业板指跌 4.48%，超 5000 只下跌，成交放量至 2.02 万亿', id: 'n_close' },
    { d: '2026-12-04', t: '（美东）美国 11 月非农 -6000，失业率 4.0%', id: 'n_nfp' },
    { d: '2026-12-07', t: '政治局会议定调 2027 年：更加积极有效的财政政策、适度宽松的货币政策', id: 'n_politburo' },
    { d: '2026-12-08', t: '三大指数均涨超 1%，超 5200 只上涨', id: 'n_close' },
    { d: '2026-12-09', t: '11 月 CPI 同比 +0.6%，PPI 同比 +5.3%、环比转降', id: 'n_cpi' },
    { d: '2026-12-10', t: '美联储全票加息 25bp 至 4.00%–4.25%，点阵图转鹰', id: 'n_fed' },
    { d: '2026-12-11', t: '美股隔夜跌约 3%，A 股低开收跌 0.65%', id: 'n_close' }
  ];
  const ma = (a, n) => a.map((_, i) => i < n - 1 ? null : a.slice(i - n + 1, i + 1).reduce((s, x) => s + x, 0) / n);
  function zigzag(c, th) {
    const piv = []; let dir = 0, ext = 0;
    for (let i = 1; i < c.length; i++) {
      if (dir >= 0) { if (c[i] > c[ext]) ext = i; else if (c[i] < c[ext] * (1 - th)) { if (dir === 0 || true) { piv.push({ i: ext, t: 'H' }); } dir = -1; ext = i; } }
      else { if (c[i] < c[ext]) ext = i; else if (c[i] > c[ext] * (1 + th)) { piv.push({ i: ext, t: 'L' }); dir = 1; ext = i; } }
    }
    // first pivot may be spurious at index 0: drop if equals start
    return piv.filter(p => p.i > 0);
  }
  Q.calc = (code) => {
    const x = Q.series(code); const c = x.map(r => r.c), v = x.map(r => r.v);
    const m20 = ma(c, 20), m60 = ma(c, 60), vm = ma(v, 20);
    let peak = c[0], mdd = 0, ddArr = [], pk = 0, mddPk = 0, mddTr = 0;
    c.forEach((p, i) => { if (p > peak) { peak = p; pk = i; } const dd = p / peak - 1; ddArr.push(dd); if (dd < mdd) { mdd = dd; mddPk = pk; mddTr = i; } });
    const ret = c.slice(1).map((p, i) => Math.log(p / c[i]));
    const vol20 = (() => { const r = ret.slice(-20), m = r.reduce((s, y) => s + y, 0) / r.length; return Math.sqrt(r.reduce((s, y) => s + (y - m) ** 2, 0) / (r.length - 1) * 252); })();
    return { x, c, v, m20, m60, vm, ddArr, mdd, mddPk, mddTr, vol20 };
  };
  Q.ROOMS.tide = { tabs: [
    { id: 'chart', name: '拐点地图', needsData: 1, render(el) {
      const ST = { code: 'sh000001', range: 0, th: .05, m20: true, m60: true, vol: true, dd: false, sel: null };
      el.innerHTML = `<div id="tf" class="tiny"></div><h3 id="thl" style="font-size:26px;margin:6px 0 4px;line-height:1.25"></h3><div class="kpis" id="tk"></div>
        <div class="row" style="margin-bottom:8px"><div class="seg" id="sc"><button data-v="sh000001">上证指数</button><button data-v="sh000300">沪深300</button></div>
        <div class="seg" id="sr"><button data-v="0">今年</button><button data-v="120">近半年</button><button data-v="60">近三月</button></div>
        <label class="ck">拐点灵敏度 <input type="range" id="thr" min="3" max="10" step="1" value="5" style="width:110px"> <b id="thv">5%</b></label></div>
        <div class="row" style="margin-bottom:8px"><label class="ck"><input type="checkbox" data-o="m20" checked>20 日均线</label><label class="ck"><input type="checkbox" data-o="m60" checked>60 日均线</label><label class="ck"><input type="checkbox" data-o="vol" checked>放量日</label><label class="ck"><input type="checkbox" data-o="dd">最大回撤</label></div>
        <div class="cols"><div><div class="fig" id="cf" style="min-height:430px"></div><div class="row" id="pl" style="margin-top:8px"></div></div><div><div class="card" id="pd"></div></div></div>`;
      const fig = $('#cf');
      let K;
      const view = () => { const n = K.x.length, from = ST.range ? Math.max(0, n - ST.range) : 0; return { from, to: n - 1 }; };
      const pivots = () => zigzag(K.c, ST.th);
      const head = () => {
        const s = Q.D.market.series[ST.code], c = K.c, n = c.length, last = c[n - 1];
        const hi = c.indexOf(Math.max(...c)), lo = c.indexOf(Math.min(...c)), pv = pivots(), lp = pv[pv.length - 1];
        $('#tf').textContent = `${s.name} · 日线 · ${K.x[0].d} 至 ${K.x[n - 1].d} · ${Q.D.market.source}`;
        $('#thl').textContent = `${s.name}自 1 月 5 日以来${pct(last / c[0] - 1)}；${lp ? `${K.x[lp.i].d.slice(5)} 出现${lp.t === 'L' ? '低点' : '高点'} ${fmt(c[lp.i])} 后${lp.t === 'L' ? '反弹' : '回落'} ${pct(last / c[lp.i] - 1)}` : ''}`;
        $('#tk').innerHTML = [[fmt(last), '12/2 收盘'], [pct(last / c[n - 2] - 1, 2), '当日涨跌', last / c[n - 2] - 1], [fmt(c[hi]), '年内最高 ' + K.x[hi].d.slice(5)], [pct(K.mdd), '最大回撤 ' + K.x[K.mddPk].d.slice(5) + '→' + K.x[K.mddTr].d.slice(5), -1], [(K.vol20 * 100).toFixed(1) + '%', '近 20 日年化波动'], [pct(last / K.m60[n - 1] - 1), '距 60 日均线', last / K.m60[n - 1] - 1]]
          .map(k => `<div class="kpi"><b class="${k[2] != null ? cls(k[2]) : ''}">${k[0]}</b><span>${esc(k[1])}</span></div>`).join('');
      };
      const draw = (W, H) => {
        const { from, to } = view(), xs = K.x.slice(from, to + 1), n = xs.length;
        const ml = 52, mr = 12, mt = 14, mb = 24, ph = (H - mt - mb) * .74, vt = mt + ph + 10, vh = H - mb - vt;
        let lo = Math.min(...xs.map(r => r.l)), hi = Math.max(...xs.map(r => r.h)); const pad = (hi - lo) * .06; lo -= pad; hi += pad;
        const X = i => ml + (i - from + .5) * (W - ml - mr) / n, Y = p => mt + (hi - p) / (hi - lo) * ph, bw = Math.max(1, (W - ml - mr) / n * .62);
        const vmax = Math.max(...xs.map(r => r.v)), VY = v => vt + vh - v / vmax * vh;
        let s = '';
        // grid
        const step = (hi - lo) > 600 ? 200 : (hi - lo) > 250 ? 100 : 50;
        for (let p = Math.ceil(lo / step) * step; p < hi; p += step) s += `<line x1="${ml}" x2="${W - mr}" y1="${Y(p)}" y2="${Y(p)}" stroke="#2B242022"/><text x="${ml - 6}" y="${Y(p) + 4}" text-anchor="end">${p}</text>`;
        // month ticks
        let lastM = ''; xs.forEach((r, k) => { const m = r.d.slice(5, 7); if (m !== lastM) { lastM = m; const x = X(from + k); s += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${H - mb}" stroke="#2B242014"/>${W < 520 && +m % 2 ? '' : `<text x="${x + 2}" y="${H - 6}">${+m}月</text>`}`; } });
        // drawdown band
        if (ST.dd && K.mddTr >= from) { const a = X(Math.max(from, K.mddPk)), b = X(K.mddTr); s += `<rect x="${a}" y="${mt}" width="${b - a}" height="${ph}" fill="#B9472F14"/><text x="${a + 4}" y="${mt + 14}" style="fill:#B9472F">最大回撤 ${pct(K.mdd)}</text>`; }
        // volume
        xs.forEach((r, k) => { const i = from + k, big = ST.vol && K.vm[i] && r.v > K.vm[i] * 1.3; s += `<rect x="${X(i) - bw / 2}" y="${VY(r.v)}" width="${bw}" height="${vt + vh - VY(r.v)}" fill="${big ? '#E0A93B' : (r.c >= r.o ? '#B9472F55' : '#2F7A5555')}"/>`; });
        s += `<text x="${ml - 6}" y="${vt + 10}" text-anchor="end" class="tiny">量</text>`;
        // price
        if (n <= 70) xs.forEach((r, k) => { const i = from + k, up = r.c >= r.o, col = up ? '#B9472F' : '#2F7A55'; s += `<line x1="${X(i)}" x2="${X(i)}" y1="${Y(r.h)}" y2="${Y(r.l)}" stroke="${col}"/><rect x="${X(i) - bw / 2}" y="${Y(Math.max(r.o, r.c))}" width="${bw}" height="${Math.max(1, Math.abs(Y(r.o) - Y(r.c)))}" fill="${up ? '#FFFaf0' : col}" stroke="${col}" stroke-width="1.2"/>`; });
        else { const d = xs.map((r, k) => `${k ? 'L' : 'M'}${X(from + k).toFixed(1)},${Y(r.c).toFixed(1)}`).join(''); s += `<path d="${d}L${X(to)},${mt + ph}L${X(from)},${mt + ph}Z" fill="#B9472F14"/><path d="${d}" fill="none" stroke="#2B2420" stroke-width="1.8"/>`; }
        const line = (arr, col, dash) => { const pts = []; for (let i = from; i <= to; i++) if (arr[i] != null) pts.push(`${pts.length ? 'L' : 'M'}${X(i).toFixed(1)},${Y(arr[i]).toFixed(1)}`); return `<path d="${pts.join('')}" fill="none" stroke="${col}" stroke-width="1.6" ${dash ? 'stroke-dasharray="5 3"' : ''}/>`; };
        if (ST.m20) s += line(K.m20, '#2F6F73');
        if (ST.m60) s += line(K.m60, '#E0A93B', 1);
        // events
        EVENTS.forEach(e => { const i = K.x.findIndex(r => r.d === e.d); if (i >= from) { const x = X(i); s += `<line x1="${x}" x2="${x}" y1="${mt}" y2="${mt + ph}" stroke="#3D4F7A" stroke-dasharray="2 3"/><circle cx="${x}" cy="${mt + 6}" r="4" fill="#3D4F7A"/>`; } });
        // pivots
        pivots().forEach((p, k) => { if (p.i < from) return; const x = X(p.i), y = p.t === 'H' ? Y(K.x[p.i].h) - 10 : Y(K.x[p.i].l) + 10, on = ST.sel === p.i; const tri = p.t === 'H' ? `${x - 7},${y - 12} ${x + 7},${y - 12} ${x},${y - 2}` : `${x - 7},${y + 12} ${x + 7},${y + 12} ${x},${y + 2}`;
          s += `<g data-p="${p.i}" style="cursor:pointer"><circle cx="${x}" cy="${p.t === 'H' ? y - 8 : y + 8}" r="14" fill="transparent"/><polygon points="${tri}" fill="${on ? '#E0A93B' : p.t === 'H' ? '#2F7A55' : '#B9472F'}" stroke="#2B2420" stroke-width="1.5"/><text x="${x}" y="${p.t === 'H' ? y - 16 : y + 26}" text-anchor="middle" style="font-weight:700">${k + 1}</text></g>`; });
        // legend
        s += `<text x="${W - mr}" y="${mt + 12}" text-anchor="end">${ST.m20 ? '<tspan fill="#2F6F73">— 20日线 </tspan>' : ''}${ST.m60 ? '<tspan fill="#C98A1E">- - 60日线 </tspan>' : ''}${ST.vol ? '<tspan fill="#C98A1E">▮ 放量(>1.3倍均量)</tspan>' : ''}</text>`;
        return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="指数日线与拐点">${s}</svg>`;
      };
      const detail = () => {
        const pv = pivots(); const box = $('#pd');
        $('#pl').innerHTML = '<span class="tiny">拐点：</span>' + pv.map((p, k) => `<button class="chip" data-pi="${p.i}" style="cursor:pointer;${ST.sel === p.i ? 'background:var(--mustard)' : ''}">${k + 1} ${p.t === 'H' ? '高' : '低'} ${K.x[p.i].d.slice(5)}</button>`).join('');
        $$('[data-pi]').forEach(b => b.onclick = () => { ST.sel = +b.dataset.pi; redraw(); detail(); });
        const k = pv.findIndex(p => p.i === ST.sel);
        if (k < 0) {
          box.innerHTML = `<h3>怎么看这张图</h3><p style="margin:0 0 8px">三角形是程序自动找出的<b>拐点</b>：价格从一个极值反向走了超过“灵敏度”设定的幅度，才算一次转向。灵敏度调低，拐点变多但噪音也多。</p>
            <p class="muted" style="margin:0 0 8px">橙色量柱是“放量日”：成交量超过 20 日平均的 1.3 倍，说明那天分歧或共识特别大。蓝色虚线是我们掌握了新闻的日子。</p><p class="note" style="margin:0">点任意一个三角形，看那段行情的数字，和复盘它的方法。</p>`;
          return;
        }
        const p = pv[k], prev = pv[k - 1], next = pv[k + 1], r = K.x[p.i], c = K.c, last = c.length - 1;
        const fromI = prev ? prev.i : 0, toI = next ? next.i : last;
        const before = c[p.i] / c[fromI] - 1, after = c[toI] / c[p.i] - 1, vr = K.vm[p.i] ? r.v / K.vm[p.i] : null;
        const near = EVENTS.filter(e => Math.abs(K.x.findIndex(x => x.d === e.d) - p.i) <= 4);
        const ap = v => (Math.abs(v) * 100).toFixed(1) + '%';
        const facts = [`${r.d} ${p.t === 'H' ? '阶段高点' : '阶段低点'}，收盘 ${fmt(r.c)}`, `此前从 ${K.x[fromI].d.slice(5)} 起${before >= 0 ? '上涨' : '下跌'} ${ap(before)}，用了 ${p.i - fromI} 个交易日`, `此后到 ${K.x[toI].d.slice(5)}${after >= 0 ? '上涨' : '下跌'} ${ap(after)}${next ? '' : '（仍在进行）'}`, vr ? `当天成交量是 20 日均量的 ${vr.toFixed(2)} 倍` : '', K.m60[p.i] ? `当天${c[p.i] > K.m60[p.i] ? '高于' : '低于'} 60 日均线 ${ap(c[p.i] / K.m60[p.i] - 1)}` : ''].filter(Boolean);
        box.innerHTML = `<h3>拐点 ${k + 1} · ${p.t === 'H' ? '高点' : '低点'}</h3><ul style="margin:0 0 8px;padding-left:20px">${facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>
          ${near.length ? `<div class="lab">同期我们掌握的信息</div><ul style="margin:0 0 8px;padding-left:20px">${near.map(e => `<li>${e.d.slice(5)} ${esc(e.t)}</li>`).join('')}</ul><p class="tiny">只说明时间上相邻，不代表因果。</p>` : `<p class="note">这个时间点的新闻归因还没接入（需要历史新闻库，见路线文档任务清单）。下面用复盘清单自己查。</p>`}
          <div class="lab" style="margin-top:8px">复盘五问</div><ol style="margin:0;padding-left:20px;font-size:15px"><li>那几天有没有政策或监管消息？（证监会、央行官网）</li><li>资金面：两融、ETF 份额、北向或南向资金有什么变化？</li><li>海外市场与汇率同期怎么走？</li><li>成交量说明分歧大还是一致？</li><li>如果你当时在场，什么信号能让你提前意识到？</li></ol>
          <button class="btn sm teal" id="pai" style="margin-top:10px">让铜板带我复盘</button><div class="ai-out" id="pao" hidden></div>`;
        $('#pai').onclick = () => Q.aiInto($('#pao'), `${Q.context()}\n【${Q.D.market.series[ST.code].name} 拐点】\n${facts.join('；')}\n${near.length ? '同期已知信息：' + near.map(e => e.d + ' ' + e.t).join('；') : '没有同期新闻数据。'}\n\n请带用户复盘这个拐点：只使用上面的数字，绝对不要编造当时的新闻或原因；如果不知道原因就明确说不知道。讲清这些数字说明了什么（趋势、量能、与均线关系），再给出 2 个用户可以去查证的方向。`, '离线版：先看量能（放量还是缩量），再看与 60 日均线的位置，最后按复盘五问去查当时的新闻。');
        Q.log('pivot', `在观潮台复盘了${Q.D.market.series[ST.code].name} ${r.d} 的${p.t === 'H' ? '高点' : '低点'}`);
      };
      let fd;
      const redraw = () => { if (fig._ro) fig._ro.disconnect(); fd = Q.fig(fig, draw); setTimeout(() => $$('[data-p]', fig).forEach(gp => gp.onclick = () => { ST.sel = +gp.getAttribute('data-p'); redraw(); detail(); }), 40); };
      const all = () => { K = Q.calc(ST.code); head(); redraw(); detail(); $$('#sc button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === ST.code)); $$('#sr button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.v === ST.range)); };
      $$('#sc button').forEach(b => b.onclick = () => { ST.code = b.dataset.v; ST.sel = null; all(); });
      $$('#sr button').forEach(b => b.onclick = () => { ST.range = +b.dataset.v; all(); });
      $('#thr').oninput = e => { ST.th = e.target.value / 100; $('#thv').textContent = e.target.value + '%'; ST.sel = null; head(); redraw(); detail(); };
      $$('[data-o]').forEach(c => c.onchange = () => { ST[c.dataset.o] = c.checked; redraw(); });
      all();
    } },
    { id: 'ind', name: '指标小课', needsData: 1, render(el) {
      const K = Q.calc('sh000001'), n = K.c.length - 1, c = K.c;
      const vr = K.v[n] / K.vm[n];
      const spark = (arr, col, ref) => { const a = arr.slice(-80).filter(x => x != null), lo = Math.min(...a), hi = Math.max(...a); const d = a.map((y, i) => `${i ? 'L' : 'M'}${(i / (a.length - 1) * 300).toFixed(1)},${(56 - (y - lo) / (hi - lo || 1) * 50).toFixed(1)}`).join(''); return `<svg viewBox="0 0 300 60" style="width:100%;height:60px">${ref != null ? `<line x1="0" x2="300" y1="${56 - (ref - lo) / (hi - lo || 1) * 50}" y2="${56 - (ref - lo) / (hi - lo || 1) * 50}" stroke="#2B242044" stroke-dasharray="3 3"/>` : ''}<path d="${d}" fill="none" stroke="${col}" stroke-width="2"/></svg>`; };
      const cards = [
        ['均线：市场的平均成本', `上证现在 ${fmt(c[n])}，20 日均线 ${fmt(K.m20[n])}，60 日均线 ${fmt(K.m60[n])}。价格在 60 日线${c[n] > K.m60[n] ? '上方' : '下方'}，说明过去三个月买入的人平均${c[n] > K.m60[n] ? '赚钱' : '亏钱'}。`, '均线只是“过去的平均价”，它不预测未来，但能告诉你大多数人的盈亏状态。', spark(K.m60, '#E0A93B')],
        ['成交量：分歧有多大', `12/2 成交 ${(K.v[n] / 1e8).toFixed(2)} 亿股，是 20 日平均的 ${vr.toFixed(2)} 倍，属于${vr < .9 ? '缩量' : vr > 1.3 ? '放量' : '正常'}。`, '上涨放量说明有人愿意追，缩量上涨说明跟的人少。量是价的“燃料”。', spark(K.v, '#B9472F')],
        ['回撤：最难熬的那一段', `今年最大回撤 ${pct(K.mdd)}，从 ${K.x[K.mddPk].d} 到 ${K.x[K.mddTr].d}。现在距最高点 ${pct(K.ddArr[n])}。`, '回撤衡量“最坏的时候你会亏多少”。很多人不是被亏损打败，而是被回撤吓得在最低点卖出。', spark(K.ddArr, '#2F7A55', 0)],
        ['波动率：起伏的幅度', `近 20 个交易日的年化波动率约 ${(K.vol20 * 100).toFixed(1)}%。粗略说，一年里价格在 ±${(K.vol20 * 100).toFixed(0)}% 范围内波动是常态。`, '波动不等于风险，但波动越大，你需要的心理承受力和仓位控制越强。', spark(c.slice(1).map((p, i) => Math.abs(Math.log(p / c[i]))), '#3D4F7A')]
      ];
      el.innerHTML = `<p class="lede">四个最基础的指标，全部用上证指数今天的真实数据计算。</p><div class="grid2">${cards.map(k => `<div class="card"><h3>${esc(k[0])}</h3>${k[3]}<p style="margin:6px 0">${esc(k[1])}</p><p class="muted" style="margin:0">${esc(k[2])}</p></div>`).join('')}</div>
        <p class="note" style="margin-top:14px">指标是描述，不是预言。钱路城不会告诉你“金叉买、死叉卖”，而是让你在量化工坊里亲手验证这些规则到底灵不灵。</p>`;
    } }
  ] };
})();
