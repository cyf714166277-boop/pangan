# 盘感 Agent（v0.1）

把盘感的核心能力做成 **MCP 工具**，再在上面跑一个 **陪练 Agent**：模型自己决定先看记忆、出哪道题、什么时候对账、复盘写得不合格就重写。网页版（仓库根目录）不受影响。

```
学员 ⇄ 陪练循环 (src/agent.js) ⇄ 模型适配器 (src/llm.js: Claude / OpenAI 兼容 / 脚本模型)
            │ MCP (stdio)
            ▼
     盘感 MCP Server (src/mcp-server.js)
       7 个工具 (src/tools.js) ── 引擎 (src/engine.js, 网页 js/pg.js 的 Node 版)
            │                         └─ data/questions.json · market.json（真实收盘价）
            └─ 长期记忆 ~/.pangan/<学员>.json (src/memory.js) · 调用追踪 ~/.pangan/traces/*.jsonl
```

## 网页版

公开网页里的「问铜板」用的是同一套工具和规则的浏览器移植版（`js/pg_agent.js`，构建时由 `tools/web/build_web.sh` 从 `tools/web/pg_agent.js` 复制）。测试者在问铜板底部点 ⚙ 接入自己的 AI 后，问铜板就变成这个 Agent；没接入时保持原来的离线讲解。

## 工具

| 工具 | 作用 | 设计要点 |
|---|---|---|
| `get_learner_profile` | 读长期记忆：命中率、Brier、校准、高频错因、到期复习、教练笔记 | Agent 每次训练前先看它再决定练什么 |
| `pick_question` | 出题：today / drill（到期错因）/ tag（指定错因） | 返回的题目**不含答案** |
| `submit_judgement` | 提交方向 + 2–4 步链 + 置信度，用真实收盘价对账 | 提交后才给讲解材料；不能改答案 |
| `record_review` | 提交模型写的复盘 | 校验 schema、对账一致、数字来源、合规；不过就打回，两次不过改用规则复盘 |
| `get_market` | 查指数收盘价 | 有未提交的题时，查不到观察窗口内的数据（防偷看） |
| `explain_error_tag` | 8 类错因的知识卡和追问 | |
| `remember` | Agent 把学员的推理习惯写进长期记忆 | 下次出现在 profile.notes |

## 运行

需要 Node 20+。

```bash
cd agent && npm install
npm test          # 10 组测试：引擎与评测集一致、信息隔离、校验回退、间隔复习、完整循环、两种模型协议
npm run demo      # 不需要任何 Key：脚本模型走一遍完整流程（真实 MCP 子进程）
```

用你自己的模型跑真 Agent（Key 只在你本机）：

```bash
# Claude（默认 claude-opus-5-5）
export ANTHROPIC_API_KEY=...            # 或先 `ant auth login`
npm run coach

# OpenAI 兼容：DeepSeek / Kimi / 通义 / 智谱 ...
export PANGAN_PROVIDER=openai PANGAN_BASE_URL=https://api.deepseek.com PANGAN_MODEL=deepseek-chat PANGAN_API_KEY=...
npm run coach -- --user 小明 --import 盘感导出.json   # 可导入网页版「我的小屋」导出的记录
```

命令行里 `/trace` 看本次调用统计（模型调用数、工具调用、错误、token、耗时），`/exit` 结束。

## 接到任何 MCP 客户端

Claude Desktop / Claude Code / Cursor 等，把下面加进 MCP 配置，就能在那个客户端里直接用盘感的工具训练：

```json
{ "mcpServers": { "pangan": { "command": "node", "args": ["/绝对路径/pangan/agent/src/mcp-server.js"], "env": { "PANGAN_USER": "me" } } } }
```

## 环境变量

`PANGAN_PROVIDER`（anthropic | openai）· `PANGAN_MODEL` · `PANGAN_BASE_URL` · `PANGAN_API_KEY` · `PANGAN_EFFORT`（Claude，默认 medium）· `PANGAN_FALLBACKS=0`（关闭 Claude 服务端拒答回退，走第三方中转时用）· `PANGAN_USER` · `PANGAN_HOME`（记忆和追踪目录，默认 ~/.pangan）· `PANGAN_DATA`（题库目录，默认仓库 data/）

**声明：** 仅用于投资判断训练和教育，不构成投资建议；不推荐股票基金，不给买卖点和仓位。
