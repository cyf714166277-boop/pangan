import Anthropic from '@anthropic-ai/sdk';
import { DurableObject } from 'cloudflare:workers';

// USD per 1M tokens (input, output)
const PRICE = {
  'claude-opus-5-5': [4, 20],
  'claude-sonnet-5-5': [2, 10],
  'claude-haiku-5-5': [0.1, 0.5],
};
const FALLBACK_OK = new Set(['claude-opus-5-5', 'claude-sonnet-5-5']);
const MAX_PROMPT = 12000; // chars
const SYSTEM = `你在「盘感」里工作：一个投资判断训练平台，用户是准备投研、VC/PE、券商研究所求职的学生。
硬规则：不推荐任何具体股票、基金或理财产品，不给买卖点、目标价和仓位；不编造行情或新闻原因，不知道就直说；只做判断训练和教育。
按用户消息里给出的格式作答。`;

const cors = (env, req) => {
  const o = req.headers.get('Origin') || '';
  const allow = o === env.ALLOWED_ORIGIN || /^http:\/\/localhost(:\d+)?$/.test(o) ? o : env.ALLOWED_ORIGIN;
  return { 'Access-Control-Allow-Origin': allow, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'content-type', 'Vary': 'Origin' };
};
const json = (env, req, status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', ...cors(env, req) } });
const list = s => new Set(String(s || '').toUpperCase().split(/[\s,;]+/).filter(Boolean));

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env, req) });
    const url = new URL(req.url);
    if (req.method !== 'POST' || url.pathname !== '/v1/ask') return json(env, req, 404, { code: 'not_found' });

    let body; try { body = await req.json(); } catch { return json(env, req, 400, { code: 'bad_request' }); }
    const code = String(body.code || '').trim().toUpperCase();
    const prompt = String(body.prompt || '');
    const owner = list(env.OWNER_CODES).has(code);
    if (!owner && !list(env.INVITE_CODES).has(code)) return json(env, req, 403, { code: 'bad_code', message: '邀请码无效' });
    const now = Date.now();
    if (!owner && now < Date.parse(env.BETA_START)) return json(env, req, 403, { code: 'not_started', message: '内测还没开始' });
    if (!owner && now > Date.parse(env.BETA_END)) return json(env, req, 403, { code: 'ended', message: '内测已结束' });
    if (!prompt || prompt.length > MAX_PROMPT) return json(env, req, 400, { code: 'bad_prompt' });

    const winMs = Number(env.WINDOW_HOURS) * 3600e3;
    const win = Math.floor(now / winMs);
    const total = Number(env.WINDOW_BUDGET_USD);
    const perUser = total / Number(env.USERS);
    const ledger = env.LEDGER.get(env.LEDGER.idFromName('global'));
    const st = await ledger.status(win, code);
    const resetAt = (win + 1) * winMs;
    if (!owner && (st.user >= perUser || st.all >= total)) {
      return json(env, req, 429, { code: 'quota', message: st.user >= perUser ? '你这 5 小时的 AI 额度用完了' : '全体 AI 额度这 5 小时用完了', reset_at: resetAt });
    }

    const model = env.MODEL;
    const client = new Anthropic({ apiKey: env.ANTHROPIC_API_KEY, baseURL: env.ANTHROPIC_BASE_URL || undefined, maxRetries: 1, timeout: 60e3 });
    const params = {
      model, max_tokens: 2000, system: SYSTEM,
      output_config: { effort: 'low' },
      messages: [{ role: 'user', content: prompt }],
    };
    let res;
    try {
      res = FALLBACK_OK.has(model)
        ? await client.beta.messages.create({ ...params, betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' })
        : await client.messages.create(params);
    } catch (e) {
      if (e instanceof Anthropic.RateLimitError) return json(env, req, 503, { code: 'busy', message: 'AI 繁忙，稍后再试' });
      if (e instanceof Anthropic.APIStatusError) return json(env, req, 502, { code: 'upstream', message: 'AI 服务出错（' + e.status + '）' });
      return json(env, req, 502, { code: 'upstream', message: 'AI 服务连不上' });
    }
    const [pi, po] = PRICE[res.model] || PRICE[model] || [5, 25];
    const u = res.usage || {};
    const inTok = (u.input_tokens || 0) + (u.cache_creation_input_tokens || 0) * 1.25 + (u.cache_read_input_tokens || 0) * 0.1;
    const cost = (inTok * pi + (u.output_tokens || 0) * po) / 1e6;
    const after = await ledger.add(win, code, cost);
    if (res.stop_reason === 'refusal') return json(env, req, 200, { text: '这个问题我没法回答。盘感只做判断训练，我们换个角度练：把你关心的消息写成一道题，再一起复盘推理。', refused: true });
    const text = (res.content || []).filter(b => b.type === 'text').map(b => b.text).join('');
    return json(env, req, 200, { text, left_usd: owner ? null : Math.max(0, perUser - after.user), reset_at: resetAt });
  },
};

// One global ledger: spend per (window, code) and per window. 50 users of light traffic fit in one object.
export class Ledger extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec('CREATE TABLE IF NOT EXISTS spend (win INTEGER, code TEXT, usd REAL, calls INTEGER, PRIMARY KEY (win, code))');
  }
  status(win, code) {
    const one = this.sql.exec('SELECT usd FROM spend WHERE win = ? AND code = ?', win, code).toArray()[0];
    const all = this.sql.exec('SELECT COALESCE(SUM(usd), 0) AS s FROM spend WHERE win = ?', win).toArray()[0];
    return { user: one ? one.usd : 0, all: all.s };
  }
  add(win, code, usd) {
    this.sql.exec('INSERT INTO spend (win, code, usd, calls) VALUES (?, ?, ?, 1) ON CONFLICT (win, code) DO UPDATE SET usd = usd + excluded.usd, calls = calls + 1', win, code, usd);
    return this.status(win, code);
  }
}
