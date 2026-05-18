# Hermes Dispatcher 验收、风险与自审计规范

更新时间：2026-05-18
状态：开发文档 v0.1

## 1. 验收分层

Dispatcher 的验收不能只看“页面能打开”，必须分层验证：

1. **代码层**：lint、type、route generation、unit tests。
2. **API 层**：项目列表、mission 创建、mission polling、adapter health。
3. **UI 层**：导航入口、项目选择、任务输入、trace/activity 显示。
4. **运行层**：dev server / production server 的真实监听与路由可达。
5. **安全层**：secret redaction、risk gate、approval。
6. **长任务层**：多轮执行、自审计、恢复、证据归档。

## 2. 当前基线验收

### 已通过命令

```bash
pnpm exec eslint --quiet \
  src/server/dispatcher-projects.ts \
  src/routes/api/dispatcher-projects.ts \
  src/routes/dispatcher.tsx \
  src/screens/dispatcher/dispatcher-screen.tsx \
  src/screens/chat/components/chat-sidebar.tsx \
  src/components/mobile-tab-bar.tsx \
  src/components/mobile-hamburger-menu.tsx

pnpm test:workbench
pnpm exec vitest run src/router-route-resolution.test.ts src/routes/-root-layout-state.test.ts
python3 scripts/hermes_plan_artifact_guard.py
```

### 已通过 runtime smoke

临时 dev server：

```bash
PORT=3101 pnpm dev -- --host 127.0.0.1 --port 3101
curl http://127.0.0.1:3101/dispatcher
curl http://127.0.0.1:3101/api/dispatcher-projects
```

结果：

- `/dispatcher` 返回 HTML。
- `/api/dispatcher-projects` 返回 JSON 项目列表。

### 当前阻塞

全量 `pnpm exec tsc --noEmit --pretty false` 被既有无关文件阻断：

```text
src/screens/playground/components/playground-hud.tsx: JSX syntax errors
```

处理策略：

- 不把这个错误归因于 Dispatcher。
- 后续单独修复或隔离该文件后，再恢复全量类型检查作为主线门禁。

## 3. v0.2 必备测试

### 3.1 Project Catalog

- [ ] active workspace 始终排第一。
- [ ] saved workspace 标记为 recent/saved。
- [ ] git/package/workspace markers 能被识别。
- [ ] hidden project 不显示或显示在隐藏区。
- [ ] pinned project 置顶。
- [ ] 普通目录误报可被用户隐藏。

### 3.2 Mission Store

- [x] 创建 mission 后写入持久化状态。
- [x] 刷新页面后能恢复 mission。
- [x] events JSONL 追加顺序正确。
- [x] failed/blocked/done 状态可恢复。
- [x] evidence 只保存 secret-safe 摘要。

### 3.3 Adapter Registry

- [x] adapters manifest schema 校验。
- [x] health check 失败不会卡死页面。
- [ ] unavailable adapter 不会被 planner 选为必需执行目标。
- [x] riskPolicy 可驱动 approval。

### 3.4 Dispatcher UI

- [ ] 桌面 sidebar 可进入 `/dispatcher`。
- [ ] 移动 tab/hamburger 可进入 `/dispatcher`。
- [ ] 主输入 disabled/loading/error 状态可见。
- [ ] Agent Activity 有 queued/running/blocked/done 状态。
- [ ] raw logs 不在第一层暴露。

## 4. 风险等级

| 等级 | 例子 | 策略 |
| --- | --- | --- |
| Low | 读取文件、列项目、查看日志、运行只读检查 | 可自动执行，记录 evidence |
| Medium | 修改项目文件、运行测试、打开 Finder/Chrome、写 memory | 执行前说明影响面，记录 evidence |
| High | 删除文件、git push、发布、浏览器提交、权限变更、读取凭据 | 必须用户确认 |
| Forbidden | 绕过 MFA/CAPTCHA、打印 token/cookie、未授权账号操作 | 禁止 |

## 5. Secret-safe 规范

禁止进入文档、日志、Engram、Research KB、git 的内容：

- OAuth token / refresh token
- cookie / storageState
- bearer token
- recovery code
- QR code secret
- 私有 profile 原始目录内容
- 未脱敏的账号凭据

允许记录：

- token 是否存在
- 过期时间的非敏感摘要
- 哈希后的 subject/account id
- API 状态码
- secret-safe 错误类型
- 配置路径和文件名（不含 secret 内容）

## 6. 长任务多轮机制

用户要求“多轮长任务，每轮结束自审计再进入下一轮”。Dispatcher 后续应原生支持：

```mermaid
flowchart TD
  A["用户目标"] --> B["Round Plan"]
  B --> C["Execute Slice"]
  C --> D["Collect Evidence"]
  D --> E["Self Audit"]
  E -->|pass| F["Next Round"]
  E -->|blocked| G["Report Blocker / Ask Approval"]
  F --> B
  E -->|complete| H["Final Summary + Archive"]
```

每轮必须产出：

- 本轮目标
- 修改/新增文件
- 验证证据
- 自审计结论
- 下一轮入口

## 7. Release Gate

当前 Dispatcher 已设为默认入口；后续每个主线切片进入“可发布”前必须通过：

- [x] 文档 M0 完成。
- [x] M1 v0.1 稳定测试完成。
- [x] 项目列表误报可控。
- [x] Mission 持久化完成。
- [x] 至少 Swarm/Codex/Terminal adapters 可审计。
- [x] Risk gate 覆盖 high-risk actions。
- [x] Desktop/mobile shell parity 通过。
- [x] 用户确认默认入口切换。
- [ ] 本切片 targeted eslint/vitest 通过。
- [ ] `python3 scripts/hermes_plan_artifact_guard.py` 通过。
- [ ] 涉及 UI/route/runtime 时，按影响面补 typecheck/build/browser smoke；不把计划或 startup log 当完成证据。

## 8. 回滚策略

- `/dispatcher` 是新增路由，默认不影响旧入口。
- 若出现问题，可从导航移除 Dispatcher，但保留路由用于调试。
- Adapter Registry 应支持 feature flag：禁用单个 adapter 不影响页面加载。
- Mission Store 应保持 append-only events，避免损坏时丢全部状态。
- 不删除历史 evidence，必要时标记 archived/deprecated。

## 9. 本轮自审计

- [x] 验收覆盖代码/API/UI/运行/安全/长任务。
- [x] 记录当前已知 typecheck 阻塞，避免误判。
- [x] 定义风险等级和 forbidden 边界。
- [x] 定义多轮长任务自审计机制。
- [x] 定义默认入口 release gate 和回滚策略。
