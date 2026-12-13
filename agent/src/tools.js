// The tool layer: one definition per capability, used by the MCP server (and by tests directly).
// Design rule: tools own facts and state; the model owns judgement and wording.
//  - pick_question hides the answer key until the learner commits (information isolation)
//  - get_market never returns closes on or after an open question's window (no peeking)
//  - record_review rejects reviews that break schema/facts/compliance, so the model must fix them;
//    after 2 rejections the deterministic review is stored instead (graceful degradation)
import { z } from 'zod';
import * as E from './engine.js';

const TAG = z.enum(Object.keys(E.TAGS));
const NODE = z.enum(Object.keys(E.NODES));
const ok = obj => ({ content: [{ type: 'text', text: JSON.stringify(obj, null, 1) }] });
const err = msg => ({ content: [{ type: 'text', text: msg }], isError: true });

function publicQuestion(D, q) {
  return {
    qid: q.id, title: q.title, summary: q.summary, published: q.pub, source: q.src.n,
    window: E.windowText(D, q), live: q.live,
    note: '答案（结果、理想传导链、讲解）在学员提交判断之前不可见。'
  };
}
function pickFor(D, mem, tag) { return D.bank.find(q => q.traps.includes(tag) && !mem.P.ans[q.id]) || null; }

export function makeTools(ctx) {
  const { D, mem } = ctx;
  ctx.pending = ctx.pending || new Set();
  ctx.reviewTries = ctx.reviewTries || {};
  const now = () => (ctx.now ? ctx.now() : Date.now());
  mem.clock = now;

  return [
    {
      name: 'get_learner_profile',
      description: '读取学员的长期记忆：已答题数、命中率、最近 20 题 Brier 分、各置信区间的校准、高频错因前三、到期的错因复习、最近 8 题和教练笔记。每次开始训练前先调用它，再决定练什么。',
      input: {},
      run: () => ok(mem.profile(D))
    },
    {
      name: 'pick_question',
      description: '出题。mode=today：优先当天未截止的实盘题，否则按日期轮换历史回放题；mode=drill：从到期的错因复习里挑一道带该陷阱的题；mode=tag：指定错因编号出一道带该陷阱的题。返回的题目不含答案。',
      input: { mode: z.enum(['today', 'drill', 'tag']), tag: TAG.optional().describe('mode=tag 时必填') },
      run: ({ mode, tag }) => {
        let q = null, drill = null;
        if (mode === 'today') {
          q = D.live.find(x => E.isOpen(x, now()) && !mem.P.ans[x.id]);
          if (!q) { const k = Math.floor(Date.parse(E.today(now())) / 864e5) % D.bank.length; for (let s = 0; s < D.bank.length && !q; s++) { const c = D.bank[(k + s) % D.bank.length]; if (!mem.P.ans[c.id]) q = c; } }
        } else if (mode === 'drill') {
          for (const d of mem.dueDrills(E.today(now()))) { q = pickFor(D, mem, d.tag); if (q) { drill = d.tag; break; } }
          if (!q) return err('没有到期且还有题可练的错因复习。可以改用 mode=today 或 mode=tag。');
        } else {
          if (!tag) return err('mode=tag 需要 tag 参数（E1–E8）。');
          q = pickFor(D, mem, tag); drill = tag;
          if (!q) return err(`题库里已经没有带 ${tag} 陷阱且未做过的题。`);
        }
        if (!q) return err('题库已全部做完。');
        ctx.pending.add(q.id); if (drill) ctx.drillFor = { ...(ctx.drillFor || {}), [q.id]: drill };
        return ok({ ...publicQuestion(D, q), drill_tag: drill, node_vocab: E.NODES });
      }
    },
    {
      name: 'submit_judgement',
      description: '学员在看到结果之前提交判断：方向、2–4 个节点的传导链、置信度（50–95）、一句话理由。只有学员亲口给出方向、链条和置信度后才能调用，不得替学员编造。返回用真实指数收盘价对账的结果、Brier 分，以及本题的讲解材料（理想链条、要点、常见陷阱），供你写复盘。',
      input: {
        qid: z.string(), dir: z.enum(['up', 'down', 'flat']),
        chain: z.array(NODE).min(2).max(4).describe('节点编号，按传导顺序'),
        conf: z.number().min(50).max(95), reason: z.string().max(60).optional()
      },
      run: ({ qid, dir, chain, conf, reason }) => {
        const q = D.byId[qid]; if (!q) return err('没有这道题：' + qid);
        if (mem.P.ans[qid]) return err('这道题已经提交过了，不能改答案。');
        conf = Math.max(50, Math.min(95, Math.round(conf / 5) * 5));
        const a = { qid, dir, chain, reason: String(reason || '').slice(0, 60), conf, t: now(), day: E.today(now()), drill: (ctx.drillFor || {})[qid] || null };
        const o = E.outcome(D, q);
        if (o) Object.assign(a, { outcome: o, correct: dir === o.dir ? 1 : 0, settled: true }), a.brier = E.brier(conf, a.correct);
        mem.recordAnswer(a); ctx.pending.delete(qid);
        const base = { qid, submitted: { dir: E.DIR[dir], chain: chain.map(n => E.NODES[n]), conf } };
        if (!o) return ok({ ...base, settled: false, message: `观察窗口还没收盘（${E.windowText(D, q)}，起始 ${q.target.start}），收盘后再对账和复盘。` });
        return ok({
          ...base, settled: true,
          outcome: { from: o.from, close_before: o.c0, to: o.to, close_after: o.c1, pct: o.pct, result: E.DIR[o.dir], threshold: q.target.th },
          correct: !!a.correct, brier: a.brier, verdict_rule: E.verdictRule(a, q),
          teaching: { ideal_chain: q.ideal.map(n => E.NODES[n]), key_points: q.points, traps: q.traps.map(t => `${t} ${E.TAGS[t].n}`), lesson: q.lesson, socratic: q.follow }
        });
      }
    },
    {
      name: 'record_review',
      description: '提交你写的复盘，系统会校验：verdict 必须与对账一致；error_tags 0–2 个；explanation ≤150 字且只能引用对账和新闻里出现过的数字；不能有买卖建议。校验不通过会返回问题清单，请修改后重新提交；连续两次不通过，系统改用规则复盘。',
      input: {
        qid: z.string(), verdict: z.enum(['对', '错', '方向对但理由错']),
        error_tags: z.array(TAG).max(2), explanation: z.string(), follow_up: z.string(), next_drill: TAG
      },
      run: ({ qid, ...r }) => {
        const q = D.byId[qid], a = mem.P.ans[qid];
        if (!q || !a) return err('这道题还没有提交判断。');
        if (!a.settled) return err('这道题还没对账，不能复盘。');
        if (a.review) return err('这道题已经复盘过了。');
        const errs = E.validateReview(D, r, q, a);
        if (!errs.length) { mem.recordReview(qid, r, 'ai'); return ok({ accepted: true, scheduled_drills: r.error_tags }); }
        ctx.reviewTries[qid] = (ctx.reviewTries[qid] || 0) + 1;
        if (ctx.reviewTries[qid] < 2) return err('复盘未通过校验，请修改后重新提交：\n- ' + errs.join('\n- '));
        const top = mem.errorList()[0];
        const fb = E.localReview(a, q, top && top.tag);
        mem.recordReview(qid, fb, 'local');
        return ok({ accepted: false, fallback: fb, problems: errs, message: '连续两次未通过校验，已改用规则复盘。请把 fallback 的内容讲给学员。' });
      }
    },
    {
      name: 'get_market',
      description: '查行情：返回指数在某日（含）之前最近若干个交易日的收盘价和日涨跌幅。数据来自 data/market.json 的真实收盘价。学员有未提交的题时，只能查到该题观察窗口开始之前的数据。',
      input: { code: z.enum(['sh000300', 'sh000001']).default('sh000300'), end: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(), days: z.number().int().min(1).max(60).default(10) },
      run: ({ code = 'sh000300', end, days = 10 }) => {
        const s = D.market.series[code]; if (!s) return err('没有这个指数：' + code);
        let cap = end || '9999-12-31', capped = false;
        for (const id of ctx.pending) { const q = D.byId[id]; const lim = E.addDays(q.target.start, -1); if (lim < cap) { cap = lim; capped = true; } }
        const rows = s.rows.filter(r => r[0] <= cap), sl = rows.slice(-days - 1);
        const out = sl.slice(1).map((r, i) => ({ date: r[0], close: r[4], pct: Math.round((r[4] / sl[i][4] - 1) * 1e4) / 100 }));
        return ok({ code, name: s.name, asof: D.market.asof, source: D.market.source, rows: out, period_pct: out.length ? Math.round((sl[sl.length - 1][4] / sl[0][4] - 1) * 1e4) / 100 : null, capped_for_open_question: capped || undefined });
      }
    },
    {
      name: 'explain_error_tag',
      description: '取某个错因的知识卡片和一个苏格拉底式追问，用于讲解或出练习。',
      input: { tag: TAG },
      run: ({ tag }) => ok({ tag, ...E.TAGS[tag] })
    },
    {
      name: 'remember',
      description: '把一条关于学员推理习惯的观察写进长期记忆（≤120 字），下次训练时会出现在 get_learner_profile 的 notes 里。只记可复用的规律，例如“总把海外加息直接连到 A 股，跳过汇率环节”，不要记一次性的细节。',
      input: { note: z.string().min(4).max(120) },
      run: ({ note }) => ok({ saved: mem.addNote(note) })
    }
  ];
}
