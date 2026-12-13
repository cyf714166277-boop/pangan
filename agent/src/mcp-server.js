#!/usr/bin/env node
// 盘感 MCP server. Any MCP client (Claude Desktop, Claude Code, Cursor, Kimi/其他支持 MCP 的客户端, our own coach)
// can train a learner with these tools. Transport: stdio. Learner id: env PANGAN_USER (default "me").
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { pathToFileURL } from 'node:url';
import { loadData } from './engine.js';
import { Memory } from './memory.js';
import { makeTools } from './tools.js';

export function buildServer({ D = loadData(), mem = new Memory(process.env.PANGAN_USER || 'me'), now } = {}) {
  const server = new McpServer({ name: 'pangan', version: '0.1.0' }, {
    instructions: '盘感：投资判断训练。流程：get_learner_profile → pick_question → 让学员给出方向/传导链/置信度 → submit_judgement → 写复盘并 record_review → 苏格拉底追问 → remember。不推荐任何股票基金，不给买卖点和仓位；数字只用工具返回的数据。'
  });
  const ctx = { D, mem, now };
  for (const t of makeTools(ctx)) {
    server.registerTool(t.name, { description: t.description, inputSchema: t.input }, async args => {
      try { return t.run(args || {}); } catch (e) { return { content: [{ type: 'text', text: '工具出错：' + (e.message || e) }], isError: true }; }
    });
  }
  return { server, ctx };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { server } = buildServer();
  await server.connect(new StdioServerTransport());
}
