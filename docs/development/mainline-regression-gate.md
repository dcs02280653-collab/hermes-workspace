# Mainline Regression Gate

Hermes Workspace 的日常主线门禁用于在每轮托管收尾前确认：核心诊断、stream 生命周期、Dashboard/desktop 壳层和计划产物守卫没有回退。

## 默认门禁（不消耗模型 token）

```bash
npm run check:mainline
```

默认执行：

- `python3 scripts/hermes_plan_artifact_guard.py check`
- `npx vitest run src/routes/api/-send-stream.test.ts src/routes/api/-provider-runtime-diagnostics.test.ts src/screens/settings/provider-runtime-diagnostics.test.ts src/screens/dashboard/dashboard-screen.test.ts`
- `node scripts/desktop-shell-smoke.mjs`

这些检查不调用模型，适合每轮提交前运行。

## Live HTTP 门禁（不调用模型）

```bash
npm run check:mainline:live
```

额外检查：

- `GET /api/provider-runtime-diagnostics`
- `summary.status === "ok"`
- active provider/model 存在

默认 base URL 是 `http://127.0.0.1:3000`；需要覆盖时：

```bash
node scripts/mainline-regression-gate.mjs --live --base-url http://127.0.0.1:3002
```

## 模型 smoke（显式授权才跑）

```bash
npm run check:mainline:model
```

这会 POST `/api/send-stream` 并要求模型回复 `OK`，会消耗 provider/API/OAuth 配额。不要把它放进定时任务或默认门禁。

## JSON 输出

```bash
node scripts/mainline-regression-gate.mjs --live --json
```

用于自动化读取：

- `ok`
- `options`
- `results[]`

## GitNexus 状态检查

```bash
npm run check:impact
```

该命令在默认主线门禁基础上额外检查 GitNexus 索引状态。当前 Node/npm 组合上 `npx gitnexus` 可能触发 npm/arborist 错误；脚本会优先复用 `~/.npm/_npx/*/node_modules/gitnexus/dist/cli/index.js` 中已缓存的 GitNexus CLI。

如需指定 CLI：

```bash
GITNEXUS_CLI=/path/to/gitnexus/dist/cli/index.js node scripts/mainline-regression-gate.mjs --gitnexus
```

## 退出标准

主线收尾前至少通过：

```bash
npm run check:mainline
```

涉及运行链路、provider、gateway、OAuth 或 local endpoint 时，再跑：

```bash
npm run check:mainline:live
```

只有在明确需要端到端模型返回时才跑：

```bash
npm run check:mainline:model
```
