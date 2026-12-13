// Model adapters. Each adapter keeps the conversation in its provider's native format (so Claude's
// thinking blocks are passed back unchanged) and exposes the same three calls to the agent loop:
//   addUser(text) · step(tools) -> {text, calls, usage, stop} · addToolResults([{id, name, text, isError}])
// Testers bring their own key (the project does not pay for model calls), so both Claude and
// OpenAI-compatible providers (DeepSeek, Kimi, 通义, 智谱 ...) are supported.
import Anthropic from '@anthropic-ai/sdk';

const cleanSchema = s => { const o = { ...s }; delete o.$schema; return o; };

export class ClaudeChat {
  constructor({ model = 'claude-opus-5-5', system, apiKey, baseURL, effort = 'medium', fallbacks = true } = {}) {
    this.client = new Anthropic({ ...(apiKey ? { apiKey } : {}), ...(baseURL ? { baseURL } : {}) });
    Object.assign(this, { model, system, effort, fallbacks, messages: [], name: 'anthropic:' + model });
  }
  addUser(text) { this.messages.push({ role: 'user', content: text }); }
  async step(tools) {
    const req = {
      model: this.model, max_tokens: 16000,
      system: [{ type: 'text', text: this.system, cache_control: { type: 'ephemeral' } }],
      tools: tools.map(t => ({ name: t.name, description: t.description, input_schema: cleanSchema(t.inputSchema) })),
      messages: this.messages, output_config: { effort: this.effort }
    };
    // server-side refusal fallback: if the model declines, the API re-runs the request on a fallback model
    const r = this.fallbacks
      ? await this.client.beta.messages.create({ ...req, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
      : await this.client.messages.create(req);
    this.messages.push({ role: 'assistant', content: r.content });
    const text = r.content.filter(b => b.type === 'text').map(b => b.text).join('');
    const calls = r.content.filter(b => b.type === 'tool_use').map(b => ({ id: b.id, name: b.name, input: b.input }));
    return { text: r.stop_reason === 'refusal' ? (text || '这个请求我没法处理，换个问法试试。') : text, calls, stop: r.stop_reason, usage: { input: r.usage.input_tokens, output: r.usage.output_tokens, cache_read: r.usage.cache_read_input_tokens || 0 } };
  }
  addToolResults(results) {
    // all results of one step go back in a single user message
    this.messages.push({ role: 'user', content: results.map(x => ({ type: 'tool_result', tool_use_id: x.id, content: x.text, is_error: !!x.isError })) });
  }
}

export class OpenAICompatChat {
  constructor({ model = 'deepseek-chat', system, apiKey, baseURL = 'https://api.deepseek.com' } = {}) {
    if (!apiKey) throw new Error('缺少 API Key（PANGAN_API_KEY）');
    Object.assign(this, { model, apiKey, baseURL: baseURL.replace(/\/$/, ''), messages: [{ role: 'system', content: system }], name: 'openai-compat:' + model });
  }
  addUser(text) { this.messages.push({ role: 'user', content: text }); }
  async step(tools) {
    const res = await fetch(this.baseURL + '/chat/completions', {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + this.apiKey },
      body: JSON.stringify({ model: this.model, max_tokens: 4000, messages: this.messages, tools: tools.map(t => ({ type: 'function', function: { name: t.name, description: t.description, parameters: cleanSchema(t.inputSchema) } })) })
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(`模型接口报错 ${res.status}: ${(j.error && j.error.message) || ''}`.slice(0, 200));
    const m = j.choices[0].message;
    this.messages.push({ role: 'assistant', content: m.content || null, ...(m.tool_calls ? { tool_calls: m.tool_calls } : {}) });
    const calls = (m.tool_calls || []).map(c => { let input = {}; try { input = JSON.parse(c.function.arguments || '{}'); } catch { input = { __bad_json: c.function.arguments }; } return { id: c.id, name: c.function.name, input }; });
    return { text: m.content || '', calls, stop: j.choices[0].finish_reason, usage: { input: (j.usage || {}).prompt_tokens || 0, output: (j.usage || {}).completion_tokens || 0, cache_read: ((j.usage || {}).prompt_tokens_details || {}).cached_tokens || 0 } };
  }
  addToolResults(results) { results.forEach(x => this.messages.push({ role: 'tool', tool_call_id: x.id, content: x.text })); }
}

/** deterministic stand-in for tests and offline demos: policy(state) returns {text?, calls?} */
export class ScriptedChat {
  constructor(policy) { this.policy = policy; this.log = []; this.name = 'scripted'; }
  addUser(text) { this.log.push({ role: 'user', text }); }
  async step(tools) {
    const r = await this.policy({ log: this.log, tools });
    const calls = (r.calls || []).map((c, i) => ({ id: 'c' + this.log.length + '_' + i, ...c }));
    this.log.push({ role: 'assistant', text: r.text || '', calls });
    return { text: r.text || '', calls, stop: calls.length ? 'tool_use' : 'end_turn', usage: { input: 0, output: 0, cache_read: 0 } };
  }
  addToolResults(results) { this.log.push({ role: 'tool', results }); }
}

export function fromEnv(system, env = process.env) {
  const p = (env.PANGAN_PROVIDER || (env.ANTHROPIC_API_KEY ? 'anthropic' : 'openai')).toLowerCase();
  if (p === 'anthropic') return new ClaudeChat({ system, model: env.PANGAN_MODEL || 'claude-opus-5-5', apiKey: env.PANGAN_API_KEY || undefined, baseURL: env.PANGAN_BASE_URL || undefined, effort: env.PANGAN_EFFORT || 'medium', fallbacks: env.PANGAN_FALLBACKS !== '0' });
  return new OpenAICompatChat({ system, model: env.PANGAN_MODEL || 'deepseek-chat', apiKey: env.PANGAN_API_KEY || env.OPENAI_API_KEY, baseURL: env.PANGAN_BASE_URL || 'https://api.deepseek.com' });
}
