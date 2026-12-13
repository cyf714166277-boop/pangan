#!/usr/bin/env node
// 命令行陪练。用法见 agent/README.md。
//   node src/coach-cli.js [--user 名字] [--import 盘感导出.json] [--demo]
import readline from 'node:readline';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js';
import { Coach, Tracer, COACH_PROMPT } from './agent.js';
import { fromEnv } from './llm.js';
import { demoPolicy } from './demo.js';
import { ScriptedChat } from './llm.js';
import { Memory, HOME } from './memory.js';
import fs from 'node:fs';

const here = path.dirname(fileURLToPath(import.meta.url));
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : undefined; };
const user = arg('--user') || process.env.PANGAN_USER || 'me';
const demo = process.argv.includes('--demo');

if (arg('--import')) { new Memory(user).importWeb(fs.readFileSync(arg('--import'), 'utf8')); console.log('已导入网页版训练记录。'); }

let llm;
try { llm = demo ? new ScriptedChat(demoPolicy) : fromEnv(COACH_PROMPT); }
catch (e) { console.error(e.message + '\n没有 Key 也可以先用 --demo 看完整流程（脚本模型，不调用任何 AI）。'); process.exit(1); }

const session = new Date().toISOString().replace(/[:.]/g, '-');
const tracer = new Tracer(path.join(HOME(), 'traces', `${user}-${session}.jsonl`));
const transport = new StdioClientTransport({ command: process.execPath, args: [path.join(here, 'mcp-server.js')], env: { ...process.env, PANGAN_USER: user }, stderr: 'inherit' });
const coach = await Coach.connect({ llm, transport, tracer });

console.log(`盘感 · 铜板陪练（${llm.name}，学员 ${user}）。输入 /exit 结束，/trace 看本次调用统计。\n`);
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '你：' });
const lines = rl[Symbol.asyncIterator]();
const say = async t => { try { console.log('\n铜板：' + (await coach.turn(t)) + '\n'); } catch (e) { console.log('\n[出错] ' + (e.message || e) + '\n'); } };
await say('开始');
for (;;) {
  rl.prompt();
  const { value, done } = await lines.next(); if (done) break;
  const line = value.trim();
  if (!process.stdin.isTTY) console.log(line);
  if (!line) continue;
  if (line === '/exit') break;
  if (line === '/trace') { console.log(JSON.stringify(tracer.summary(), null, 1)); continue; }
  await say(line);
}
console.log('\n本次统计：' + JSON.stringify(tracer.summary()) + '\n调用记录：' + tracer.file);
rl.close(); await coach.close(); process.exit(0);
