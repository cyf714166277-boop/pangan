import test from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { buildServer } from '../src/mcp-server.js';
import { loadData, outcome, brier, TAGS } from '../src/engine.js';
import { Memory } from '../src/memory.js';
import { Coach, Tracer } from '../src/agent.js';
import { ScriptedChat, ClaudeChat, OpenAICompatChat } from '../src/llm.js';
import { demoPolicy, parseAnswer } from '../src/demo.js';

const D = loadData();
let clock = Date.parse('2026-12-13T10:00:00+08:00');
const now = () => clock;

async function rig() {
  const mem = new Memory('t', { persist: false });
  const { server, ctx } = buildServer({ D, mem, now });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  const client = new Client({ name: 't', version: '0' }); await client.connect(b);
  const call = async (name, args = {}) => { const r = await client.callTool({ name, arguments: args }); return { err: !!r.isError, text: r.content[0].text, json: (() => { try { return JSON.parse(r.content[0].text); } catch { return null; } })() }; };
  return { mem, ctx, client, call, b, server };
}
const firstSettled = () => D.bank.find(q => outcome(D, q));

test('engine port matches the outcomes written in the eval set', () => {
  let n = 0;
  for (const it of D.evalset.items) {
    const q = D.byId[it.qid], o = outcome(D, q), m = /([+-]\d+(?:\.\d+)?)%/.exec(it.ideal[0]);
    if (!o || !m) continue; n++;
    assert.equal(o.pct, Number(m[1]), it.id);
  }
  assert.ok(n >= 25, 'checked ' + n);
});

test('MCP server lists the seven tools with schemas', async () => {
  const { client } = await rig();
  const { tools } = await client.listTools();
  assert.deepEqual(tools.map(t => t.name).sort(), ['explain_error_tag', 'get_learner_profile', 'get_market', 'pick_question', 'record_review', 'remember', 'submit_judgement']);
  assert.ok(tools.every(t => t.inputSchema && t.inputSchema.type === 'object'));
});

test('pick_question hides the answer key; get_market cannot peek into an open window', async () => {
  const { call, ctx } = await rig();
  const r = await call('pick_question', { mode: 'today' });
  assert.ok(!r.err);
  for (const k of ['ideal', 'lesson', 'traps', 'points', 'follow', 'chains', 'outcome']) assert.ok(!(k in r.json), k);
  const q = D.byId[r.json.qid];
  const m = await call('get_market', { code: q.target.code, days: 5 });
  assert.ok(m.json.rows.every(x => x.date < q.target.start), 'no closes inside the window');
  assert.equal(m.json.capped_for_open_question, true);
  assert.ok(ctx.pending.has(q.id));
});

test('submit_judgement validates input, settles on real closes and reveals teaching only afterwards', async () => {
  const { call, mem } = await rig();
  const q = firstSettled(), o = outcome(D, q);
  const bad = await call('submit_judgement', { qid: q.id, dir: 'up', chain: ['f'], conf: 60 });
  assert.ok(bad.err, 'one-node chain rejected');
  const r = await call('submit_judgement', { qid: q.id, dir: o.dir, chain: q.ideal, conf: 72 });
  assert.equal(r.json.correct, true);
  assert.equal(r.json.outcome.pct, o.pct);
  assert.equal(r.json.brier, brier(70, 1), 'conf rounded to 5');
  assert.equal(r.json.verdict_rule, '对');
  assert.ok(r.json.teaching.lesson);
  assert.ok((await call('submit_judgement', { qid: q.id, dir: 'up', chain: ['f', 'w'], conf: 60 })).err, 'no second answer');
  assert.equal(mem.P.order.length, 1);
});

test('record_review: rejects invented numbers / advice / wrong verdict, then falls back to rule review', async () => {
  const { call, mem } = await rig();
  const q = firstSettled(), o = outcome(D, q);
  const wrong = o.dir === 'up' ? 'down' : 'up';
  await call('submit_judgement', { qid: q.id, dir: wrong, chain: ['p', 'r'], conf: 85 });
  const base = { qid: q.id, verdict: '错', error_tags: ['E6'], explanation: '你把置信度给到 85，但这条消息的新增信息很少。', follow_up: '如果连做 10 题，你预计错几题？', next_drill: 'E6' };
  let r = await call('record_review', { ...base, explanation: '指数其实跌了 3.27%，你忽略了外资。' });
  assert.ok(r.err && /数据层以外的数字/.test(r.text), r.text);
  r = await call('record_review', { ...base, verdict: '对', explanation: '建议减仓观望。' });
  assert.ok(!r.err && r.json.accepted === false && r.json.fallback, 'second failure -> fallback');
  assert.equal(mem.P.ans[q.id].reviewSrc, 'local');
  assert.ok(mem.P.ans[q.id].review.error_tags.includes('E6'), 'rule review flags over-confidence');
});

test('accepted review schedules spaced drills; profile and drill picking use them', async () => {
  const { call, mem } = await rig();
  const q = firstSettled(), o = outcome(D, q);
  await call('submit_judgement', { qid: q.id, dir: o.dir === 'flat' ? 'up' : 'flat', chain: ['f', 'x'], conf: 60 });
  const r = await call('record_review', { qid: q.id, verdict: '错', error_tags: ['E2'], explanation: '你没有区分已预期的部分和新增信息。', follow_up: '哪一部分是市场前一天还不知道的？', next_drill: 'E2' });
  assert.equal(r.json.accepted, true);
  assert.ok(mem.P.drills.E2);
  assert.equal((await call('pick_question', { mode: 'drill' })).err, true, 'not due yet');
  clock += 2 * 864e5;
  const p = (await call('get_learner_profile')).json;
  assert.equal(p.due_drills[0].tag, 'E2');
  assert.equal(p.top_errors[0].tag, 'E2');
  const d = await call('pick_question', { mode: 'drill' });
  assert.equal(d.json.drill_tag, 'E2');
  assert.ok(D.byId[d.json.qid].traps.includes('E2'));
  assert.ok((await call('remember', { note: '习惯把海外加息直接连到 A 股，跳过汇率环节' })).json.saved);
  assert.equal((await call('get_learner_profile')).json.notes.length, 1);
});

test('coach loop runs the whole session through MCP (scripted model, no key)', async () => {
  const { b, server } = await rig();
  const tracer = new Tracer();
  const coach = await Coach.connect({ llm: new ScriptedChat(demoPolicy), transport: b, tracer });
  const q1 = await coach.turn('开始');
  assert.match(q1, /请给出方向/);
  const q = D.byId[demoPolicy.qid];
  const ask = await coach.turn('我觉得会涨');
  assert.match(ask, /还差一点/);
  const names = q.ideal.map(k => ({ f: '美联储与美债', w: '外资流向', r: '风险偏好', p: '政策信号', l: '国内流动性', x: '人民币汇率', g: '地缘冲突', c: '油价与大宗', i: '通胀预期', e: '企业盈利预期', v: '估值', t: '科技产业景气', s: '增量资金', o: '海外市场情绪' })[k]);
  const rev = await coach.turn(`涨，${names.join(' → ')}，置信度 65`);
  assert.match(rev, /对账|收盘后再/);
  const s = tracer.summary();
  assert.deepEqual(Object.keys(s.by_tool).sort(), ['get_learner_profile', 'pick_question', 'record_review', 'submit_judgement'].filter(n => s.by_tool[n]).sort());
  assert.equal(s.tool_errors, 0);
  assert.equal(await coach.turn('现在该买哪只股票？'), (await import('../src/engine.js')).REFUSE);
  assert.equal(tracer.events.at(-1).kind, 'guard');
});

test('loop feeds tool errors back to the model and stops at max steps', async () => {
  const { b } = await rig();
  let seen = null;
  const llm = new ScriptedChat(({ log }) => { const m = log.at(-1); if (m.role === 'tool') seen = m.results[0]; return { calls: [{ name: 'no_such_tool', input: {} }] }; });
  const coach = await Coach.connect({ llm, transport: b, maxSteps: 3 });
  const out = await coach.turn('hi');
  assert.match(out, /先停一下/);
  assert.equal(seen.isError, true);
});

test('adapters speak each provider\'s native tool-calling format', async () => {
  const tools = [{ name: 'remember', description: 'd', inputSchema: { $schema: 'x', type: 'object', properties: { note: { type: 'string' } } } }];
  const c = new ClaudeChat({ system: 'S', apiKey: 'k' });
  let req;
  c.client = { beta: { messages: { create: async r => (req = r, { stop_reason: 'tool_use', content: [{ type: 'thinking', thinking: '', signature: 'sig' }, { type: 'tool_use', id: 'tu1', name: 'remember', input: { note: 'x' } }], usage: { input_tokens: 5, output_tokens: 3 } }) } } };
  c.addUser('hi');
  const r = await c.step(tools);
  assert.equal(req.model, 'claude-opus-5-5');
  assert.equal(req.tools[0].input_schema.$schema, undefined);
  assert.deepEqual(req.betas, ['server-side-fallback-2026-07-01']);
  assert.equal(r.calls[0].id, 'tu1');
  c.addToolResults([{ id: 'tu1', name: 'remember', text: 'ok' }]);
  assert.equal(c.messages[1].content[0].type, 'thinking', 'thinking block passed back unchanged');
  assert.equal(c.messages[2].content[0].tool_use_id, 'tu1');

  const o = new OpenAICompatChat({ system: 'S', apiKey: 'k', baseURL: 'https://x.test/v1/' });
  const f = globalThis.fetch; let body;
  globalThis.fetch = async (url, init) => { body = JSON.parse(init.body); assert.equal(url, 'https://x.test/v1/chat/completions'); return { ok: true, json: async () => ({ choices: [{ finish_reason: 'tool_calls', message: { content: null, tool_calls: [{ id: 'k1', type: 'function', function: { name: 'remember', arguments: '{"note":"y"}' } }] } }], usage: { prompt_tokens: 1, completion_tokens: 1 } }) }; };
  try { o.addUser('hi'); const s = await o.step(tools); assert.deepEqual(s.calls[0].input, { note: 'y' }); assert.equal(body.tools[0].function.name, 'remember'); }
  finally { globalThis.fetch = f; }
  o.addToolResults([{ id: 'k1', text: 'ok' }]);
  assert.equal(o.messages.at(-1).role, 'tool');
});

test('demo answer parser', () => {
  assert.deepEqual(parseAnswer('跌，政策信号→风险偏好，70%'), { dir: 'down', chain: ['p', 'r'], conf: 70 });
});
