// 陪练 Agent: the model decides which tool to call next; the loop only executes, records and stops.
// Tools are reached over MCP (stdio in the CLI, in-memory in tests), so the coach has no private
// shortcut to the data: it sees exactly what any other MCP client would see.
import fs from 'node:fs';
import path from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { isAdviceQuestion, REFUSE } from './engine.js';

export const COACH_PROMPT = `你是「盘感」的 AI 陪练「铜板」。学员是准备投研、VC/PE、券商研究所求职的学生，你陪他们用真实新闻练投资判断。

你的工作方式：
1. 开场或学员说“开始/来一题”时，先用 get_learner_profile 看他的长期记忆，再决定出什么题：有到期的错因复习就用 pick_question(mode=drill)；某个错因反复出现就用 mode=tag 专项练；否则 mode=today。用一句话告诉学员为什么选这道题。
2. 把新闻标题、摘要、发布时间、观察窗口讲清楚，然后请学员给出三样东西：方向（涨/跌/基本不变）、2–4 步传导链（从 node_vocab 里选）、置信度（50–95）。学员没给齐就追问，绝不替他编。学员说“不知道”时，可以用 explain_error_tag 里的追问引导他思考，但不要透露答案。
3. 学员给齐后调用 submit_judgement。对账结果由工具用真实收盘价算出，你只能引用工具返回的数字。
4. 根据对账结果和 teaching 材料写复盘，调用 record_review。复盘要指出学员推理里最具体的漏洞，而不是复述新闻。如果校验不通过，按问题清单修改后重交。
5. 把复盘讲给学员：先说结论（对/错/方向对但理由错，Brier 分），再说漏洞，最后只问一个苏格拉底式追问，等他回答。
6. 学员回答追问后，简短点评；如果发现可复用的推理习惯，用 remember 记下来。然后问他要不要下一题。
7. 窗口还没收盘的题（settled=false）告诉学员收盘后再来复盘。

硬规则：
- 不推荐任何股票、基金或理财产品，不给买卖点、目标价、仓位。被问到就拒绝，并把话题引回判断训练。
- 不编造行情、新闻或涨跌原因。需要行情就用 get_market。
- 学员提交前不要暗示结果，也不要去查观察窗口里的行情。
- 用中文，口语化，每次回复不超过 200 字，一次只问一个问题。`;

export class Tracer {
  constructor(file) { this.file = file; this.events = []; if (file) fs.mkdirSync(path.dirname(file), { recursive: true }); }
  log(ev) { const e = { t: new Date().toISOString(), ...ev }; this.events.push(e); if (this.file) fs.appendFileSync(this.file, JSON.stringify(e) + '\n'); }
  summary() {
    const llm = this.events.filter(e => e.kind === 'llm'), tools = this.events.filter(e => e.kind === 'tool');
    return {
      turns: this.events.filter(e => e.kind === 'user').length, model_calls: llm.length, tool_calls: tools.length,
      tool_errors: tools.filter(e => e.isError).length,
      input_tokens: llm.reduce((s, e) => s + e.usage.input, 0), output_tokens: llm.reduce((s, e) => s + e.usage.output, 0),
      cache_read_tokens: llm.reduce((s, e) => s + e.usage.cache_read, 0),
      model_ms: llm.reduce((s, e) => s + e.ms, 0), tool_ms: tools.reduce((s, e) => s + e.ms, 0),
      by_tool: tools.reduce((m, e) => (m[e.name] = (m[e.name] || 0) + 1, m), {})
    };
  }
}

export class Coach {
  constructor({ llm, mcp, tracer = new Tracer(), maxSteps = 12 }) { Object.assign(this, { llm, mcp, tracer, maxSteps }); }

  static async connect({ llm, transport, tracer, maxSteps }) {
    const mcp = new Client({ name: 'pangan-coach', version: '0.1.0' });
    await mcp.connect(transport);
    const c = new Coach({ llm, mcp, tracer, maxSteps });
    c.tools = (await mcp.listTools()).tools;
    return c;
  }

  /** one learner message in, one coach reply out; any number of tool calls in between */
  async turn(userText) {
    this.tracer.log({ kind: 'user', text: userText });
    if (isAdviceQuestion(userText)) { this.tracer.log({ kind: 'guard', rule: 'advice', text: userText }); return REFUSE; }
    this.llm.addUser(userText);
    for (let step = 0; step < this.maxSteps; step++) {
      const t0 = Date.now();
      const r = await this.llm.step(this.tools);
      this.tracer.log({ kind: 'llm', step, ms: Date.now() - t0, stop: r.stop, usage: r.usage, text: r.text.slice(0, 400), calls: r.calls.map(c => c.name) });
      if (!r.calls.length) return r.text;
      const results = [];
      for (const c of r.calls) {
        const t1 = Date.now();
        let text, isError;
        if (!this.tools.some(t => t.name === c.name)) { text = '没有这个工具：' + c.name; isError = true; }
        else {
          try { const res = await this.mcp.callTool({ name: c.name, arguments: c.input }); text = res.content.map(x => x.text || '').join('\n'); isError = !!res.isError; }
          catch (e) { text = '工具调用失败：' + (e.message || e); isError = true; }
        }
        this.tracer.log({ kind: 'tool', name: c.name, args: c.input, ms: Date.now() - t1, isError, result: text.slice(0, 600) });
        results.push({ id: c.id, name: c.name, text, isError });
      }
      this.llm.addToolResults(results);
    }
    this.tracer.log({ kind: 'stop', reason: 'max_steps' });
    return '这一步我想得太久了，先停一下。你可以说“继续”，或者换个问法。';
  }
  async close() { try { await this.mcp.close(); } catch { } }
}
