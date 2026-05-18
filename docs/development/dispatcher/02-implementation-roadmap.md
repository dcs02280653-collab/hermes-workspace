# Hermes Dispatcher 实施路线图

更新时间：2026-05-18
状态：开发文档 v0.1

## 1. 实施原则

1. **最小可用切片优先**：每轮只交付一个可验证能力，不做大爆炸重构。
2. **保持现有 Workspace 可用**：不破坏 Chat、Conductor、Swarm、Memory、Settings 等既有入口。
3. **先投影再替换**：先在 Dispatcher 聚合现有能力，再逐步将 Conductor/Swarm/Operations 降级为详情页。
4. **先安全后自动化**：Browser/Finder/Terminal/Codex goal 等高风险 adapter 必须先有 risk gate。
5. **每轮自审计**：每轮结束必须检查文档、代码、验证、风险和下一轮入口。

## 2. 里程碑总览

| 里程碑 | 目标                          | 主要产物                      | 完成标准                   |
| ------ | ----------------------------- | ----------------------------- | -------------------------- |
| M0     | 文档和边界完成                | 本目录开发文档                | 文档自审计通过             |
| M1     | Dispatcher v0.1 稳定          | `/dispatcher`、项目 API、导航 | 页面/API/测试可验证        |
| M2     | 项目列表可用                  | 收藏/隐藏/分组/评分           | 误报可管理                 |
| M3     | Mission 持久化                | Mission/Run/Evidence 存储     | 刷新不丢状态               |
| M4     | Adapter Registry              | adapter manifest + health     | adapters 可枚举/可检测     |
| M5     | Swarm/Codex/Terminal MVP      | 三类 adapter 可运行           | Trace 有证据               |
| M6     | Browser/Finder/Memory/Trae CN | 本地/外部能力接入             | 风险门禁通过               |
| M7     | 默认入口收敛                  | 首页/导航/高级入口重排        | 用户日常从 Dispatcher 开始 |

## 3. M0：开发文档完成

### 任务

- [x] 产品需求与边界：`00-product-requirements.md`
- [x] 架构与 Adapter 设计：`01-architecture-and-adapters.md`
- [x] 实施路线图：`02-implementation-roadmap.md`
- [x] 验收与风险：`03-validation-and-risk.md`
- [x] 文档索引：`README.md`

### 验收

- 每个文档有目标、边界、成功标准或自审计。
- 文档明确当前 v0.1 状态和 v0.2/v0.3 方向。
- 不把 raw token/cookie/secret 写入文档。

## 4. M1：Dispatcher v0.1 稳定

### 已有基础

- `src/server/dispatcher-projects.ts`
- `src/routes/api/dispatcher-projects.ts`
- `src/routes/dispatcher.tsx`
- `src/screens/dispatcher/dispatcher-screen.tsx`
- `src/routeTree.gen.ts`
- 桌面/移动导航接入

### 待完成

- [ ] 给 `src/server/dispatcher-projects.ts` 增加单元测试。
- [ ] 给 `/api/dispatcher-projects` 增加 route test。
- [ ] 给 `/dispatcher` 增加 smoke 或 component-level 渲染测试。
- [ ] 修复或隔离既有 `playground-hud.tsx` JSX 语法错误，恢复全量 `tsc --noEmit`。
- [ ] 用户确认后再 build/restart，让 3000 端口 production server 暴露新 route。

### 验收命令

```bash
pnpm exec eslint --quiet \
  src/server/dispatcher-projects.ts \
  src/routes/api/dispatcher-projects.ts \
  src/routes/dispatcher.tsx \
  src/screens/dispatcher/dispatcher-screen.tsx

pnpm test:workbench
pnpm exec vitest run src/router-route-resolution.test.ts src/routes/-root-layout-state.test.ts
python3 scripts/hermes_plan_artifact_guard.py
```

> 注意：当前不默认运行 `pnpm build`。只有用户明确同意 build/restart 后才执行。

## 5. M2：项目列表可用

### 问题

v0.1 会扫描常见目录，可能把普通目录识别为项目。需要让用户能控制项目列表。

### 任务

- [x] 增加项目评分：active/pinned/saved/git/package/strong workspace markers。
- [x] 增加 hidden/pinned/group/preferences 的 profile scoped 存储。
- [x] 增加隐藏项目显示/隐藏切换，默认隐藏误报。
- [x] UI 上显示检测来源、score 和识别原因。
- [x] 添加兼容 API：`PATCH /api/dispatcher-projects`，body 使用 `projectId`，后续可迁移到 `/api/dispatcher/projects/:projectId/preferences`。

### 验收

- 用户能隐藏误报目录。✅ v0.2 M2
- 用户能固定高频项目。✅ v0.2 M2
- 页面刷新后项目偏好不丢失。✅ v0.2 M2，存储于 Hermes profile `webui_state/dispatcher/project-preferences.json`。

## 6. M3：Mission 持久化

### 任务

- [x] 定义 profile-scoped `MissionStore`。
- [x] 使用 Hermes active profile state 写入 `webui_state/dispatcher/missions/`。
- [x] 保存 Mission summary、events JSONL、runs、evidence refs。
- [x] 新增 `GET/POST /api/dispatcher-missions` 与 `GET /api/dispatcher-missions/$missionId`。
- [x] `/dispatcher` 初始加载最近 Missions，并支持点击恢复。
- [ ] 继续/暂停/停止/归档进入 M5/M7 的 adapter control/risk gate，不在 M3 扩范围。

### 验收

- 刷新页面不丢当前 Mission。✅ M3：`localStorage` 保存选中 mission id，服务端 profile state 保存 snapshot。
- 断开后可恢复最后状态。✅ M3：最近 Missions 面板可读取 detail 并恢复 UI 状态。
- Evidence 不包含 secret/token/cookie。✅ M3：只保存结构化摘要/uri/metadata，不保存 auth secret。

### M3 当前实现记录

新增/更新代码：

- `src/server/dispatcher-state.ts`：统一 Dispatcher profile-scoped state path helper。
- `src/server/dispatcher-missions.ts`：Mission summary/events/runs/evidence 持久化。
- `src/routes/api/dispatcher-missions.ts`：Mission list/persist API。
- `src/routes/api/dispatcher-missions.$missionId.ts`：Mission detail API。
- `src/screens/dispatcher/dispatcher-screen.tsx`：最近 Missions、选中恢复、dispatch/poll snapshot 保存。
- `src/server/dispatcher-missions.test.ts`：存储层测试。
- `src/routes/api/-dispatcher-missions.test.ts`：API 测试。

验证：

```bash
pnpm exec eslint --quiet src/screens/dispatcher/dispatcher-screen.tsx src/server/dispatcher-missions.ts src/server/dispatcher-projects.ts src/routes/api/dispatcher-missions.ts 'src/routes/api/dispatcher-missions.$missionId.ts' src/server/dispatcher-missions.test.ts src/routes/api/-dispatcher-missions.test.ts
pnpm exec vitest run src/server/dispatcher-missions.test.ts src/routes/api/-dispatcher-missions.test.ts src/server/dispatcher-projects.test.ts src/routes/api/-dispatcher-projects.test.ts src/components/workspace-shell.test.ts src/lib/i18n.test.ts
```

全量 `pnpm exec tsc --noEmit --pretty false` 仍被既有无关 `src/screens/playground/components/playground-hud.tsx` JSX 语法错误阻断。

## 7. M4：Adapter Registry

### 任务

- [x] 创建 `src/server/dispatcher/adapters/types.ts`。
- [x] 创建 `src/server/dispatcher/adapters/registry.ts`。
- [x] Adapter manifest 支持 health/capabilities/riskPolicy。
- [x] 新增 `GET /api/dispatcher/adapters`。
- [x] UI 右侧 Deep tools 显示 adapter health。

### 验收

- adapters 可枚举。✅ M4：Swarm/Codex/Terminal/Browser/Finder/Memory/Trae CN/Cloud Code。
- adapter health 可显示 degraded/unavailable。✅ M4：API 与 UI 均返回/展示 health。
- risk policy 可被 planner 和 UI 读取。✅ M4：manifest 包含 defaultRisk/requiresApprovalFor/secretRedaction。

### M4 当前实现记录

新增/更新代码：

- `src/server/dispatcher/adapters/types.ts`：Adapter Manifest/Capability/Risk/Health 类型。
- `src/server/dispatcher/adapters/registry.ts`：首批 8 个 adapter manifest 与轻量 health check。
- `src/routes/api/dispatcher/adapters.ts`：Adapter Registry API。
- `src/screens/dispatcher/dispatcher-screen.tsx`：Deep tools 展示 adapter health/risk。
- `src/server/dispatcher/adapters/registry.test.ts`：registry 单元测试。
- `src/routes/api/dispatcher/-adapters.test.ts`：API 测试。

验证：

```bash
pnpm exec eslint --quiet src/server/dispatcher/adapters/types.ts src/server/dispatcher/adapters/registry.ts src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/adapters.ts src/routes/api/dispatcher/-adapters.test.ts src/screens/dispatcher/dispatcher-screen.tsx
pnpm exec vitest run src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/-adapters.test.ts
curl -fsS http://127.0.0.1:3344/api/dispatcher/adapters
```

## 8. M5：Swarm/Codex/Terminal MVP

### 8.1 Swarm Adapter

- [x] 包装现有 `/api/conductor-spawn` 与 swarm mission polling。
- [x] 输出结构化 Assignment / Run / Evidence 到 Mission Store。

### 8.2 Codex Adapter

- [x] 初期只生成安全的 handoff/goal draft。
- 后续在用户明确授权时调用 Codex CLI goal runner。
- [x] 不修改 `~/.codex/config.toml`，保持 Codex LinkAI 代理边界。

### 8.3 Terminal Adapter

- [x] 初期只运行白名单验证命令。
- [x] 捕获 command、stdout/stderr 摘要、artifact path。

### 验收

- 一个 Mission 可以产生至少两个 adapter run。✅ M5：Codex draft + Terminal check，Swarm 继续由 conductor bridge 生成。
- UI 能看到 adapter 接收、运行、完成、证据。✅ M5：Agent Activity 合并 Swarm/Codex/Terminal runs。
- 高风险命令不会绕过 approval。✅ M5：Codex 只生成 draft，Terminal 只跑只读白名单检查。

### M5 当前实现记录

新增/更新代码：

- `src/server/dispatcher/adapters/mvp-runs.ts`：Codex draft 与 Terminal 只读检查 MVP runs/evidence。
- `src/routes/api/dispatcher/mvp-runs.ts`：MVP runs API。
- `src/screens/dispatcher/dispatcher-screen.tsx`：dispatch 成功后合并 Swarm + Codex + Terminal adapter runs 并持久化。
- `src/server/dispatcher/adapters/mvp-runs.test.ts`：MVP runs 单元测试。
- `src/routes/api/dispatcher/-mvp-runs.test.ts`：API 测试。

验证：

```bash
pnpm exec eslint --quiet src/server/dispatcher/adapters/mvp-runs.ts src/server/dispatcher/adapters/mvp-runs.test.ts src/routes/api/dispatcher/mvp-runs.ts src/routes/api/dispatcher/-mvp-runs.test.ts src/screens/dispatcher/dispatcher-screen.tsx
pnpm exec vitest run src/server/dispatcher/adapters/mvp-runs.test.ts src/routes/api/dispatcher/-mvp-runs.test.ts
curl -fsS -X POST http://127.0.0.1:3344/api/dispatcher/mvp-runs -H 'content-type: application/json' --data '{...}'
```

## 9. M6：Browser/Finder/Memory/Trae CN

### Browser Adapter

- [x] 使用授权登录态复用边界。
- [x] M6 MVP 生成 Browser boundary run/evidence；实际导航/截图留给授权浏览器上下文。
- [x] 提交/删除/购买/权限动作需要确认。

### Finder Adapter

- [x] 能定位项目目录。
- [x] 文件移动/删除必须确认；M6 MVP 不执行破坏性文件动作。

### Memory Adapter

- [x] M6 MVP 生成 Engram/Research KB 检索摘要 draft。
- [x] durable lesson 仍由 Engram 协议保存。

### Trae CN Adapter

- [x] 先生成 secret-safe Trae CN handoff draft。
- [ ] 后续接入结果回收和状态同步。

### M6 当前实现记录

新增/更新代码：

- `src/server/dispatcher/adapters/extended-runs.ts`：Browser/Finder/Memory/Trae CN boundary runs/evidence。
- `src/routes/api/dispatcher/extended-runs.ts`：扩展 adapter runs API。
- `src/screens/dispatcher/dispatcher-screen.tsx`：dispatch 成功后合并扩展 adapter runs 并持久化。
- `src/server/dispatcher/adapters/extended-runs.test.ts`：扩展 adapter 单元测试。
- `src/routes/api/dispatcher/-extended-runs.test.ts`：API 测试。

验证：

```bash
pnpm exec eslint --quiet src/server/dispatcher/adapters/extended-runs.ts src/server/dispatcher/adapters/extended-runs.test.ts src/routes/api/dispatcher/extended-runs.ts src/routes/api/dispatcher/-extended-runs.test.ts src/screens/dispatcher/dispatcher-screen.tsx
pnpm exec vitest run src/server/dispatcher/adapters/extended-runs.test.ts src/routes/api/dispatcher/-extended-runs.test.ts
curl -fsS -X POST http://127.0.0.1:3344/api/dispatcher/extended-runs -H 'content-type: application/json' --data '{...}'
```

## 10. M7：默认入口收敛

### 前置条件

- M3/M4/M5 通过。
- 用户确认 Dispatcher 已能覆盖日常入口。
- mobile/desktop shell parity 通过。

### 任务

- [x] 决定 `/` 是否重定向到 `/dispatcher`：M7 设为默认入口。
- [x] Dashboard/Chat/Conductor/Swarm/Settings 保留为二级/高级入口。
- [x] Conductor/Swarm/Operations 通过 Adapter Registry 与 Mission evidence 投影到 Dispatcher。
- [x] 更新用户使用说明：`04-user-guide.md`。

### M7 当前实现记录

新增/更新代码：

- `src/routes/index.tsx`：根路径默认重定向到 `/dispatcher`。
- `docs/development/dispatcher/04-user-guide.md`：精简使用说明。
- `docs/development/dispatcher/README.md`：更新 M7 状态与下一步。

验证：

```bash
pnpm exec eslint --quiet src/routes/index.tsx
curl -fsS http://127.0.0.1:3344/
curl -fsS http://127.0.0.1:3344/dispatcher
```

## 11. 每轮自审计模板

每一轮开发结束时，必须填写：

```md
## Round N Self Audit

- 目标是否完成：是/否
- 修改文件：...
- 验证命令与结果：...
- 未验证项：...
- 风险/回滚点：...
- 是否进入下一轮：是/否，理由...
```

## 12. M2 当前实现记录

已完成代码：

- `src/server/dispatcher-projects.ts`：项目 marker 识别、评分、hidden/pinned/group 偏好、profile scoped 存储。
- `src/routes/api/dispatcher-projects.ts`：新增 `PATCH` 偏好更新。
- `src/screens/dispatcher/dispatcher-screen.tsx`：显示 score/识别原因/隐藏数量，并支持固定、隐藏、恢复。
- `src/server/dispatcher-projects.test.ts`：项目发现、评分、偏好持久化测试。
- `src/routes/api/-dispatcher-projects.test.ts`：GET/PATCH API 测试。

验证：

```bash
pnpm exec eslint --quiet src/server/dispatcher-projects.ts src/server/dispatcher-projects.test.ts src/routes/api/dispatcher-projects.ts src/routes/api/-dispatcher-projects.test.ts src/screens/dispatcher/dispatcher-screen.tsx
pnpm exec vitest run src/server/dispatcher-projects.test.ts src/routes/api/-dispatcher-projects.test.ts
```

## 13. 本轮自审计

- [x] 覆盖 M0-M7 路线。
- [x] 每个里程碑都有任务和验收。
- [x] 保留不 build 的约束。
- [x] 明确 Codex LinkAI 边界。
- [x] 给出每轮自审计模板。

## 14. M3-M7 最终收口验证

完成时间：2026-05-18

### 已完成范围

- [x] M3 Mission 持久化与恢复。
- [x] M4 Adapter Registry。
- [x] M5 Swarm/Codex/Terminal MVP runs/evidence。
- [x] M6 Browser/Finder/Memory/Trae CN boundary runs/evidence。
- [x] M7 默认入口收敛与用户说明。

### 最终验证命令与结果

```bash
pnpm exec eslint --quiet [M3-M7 touched source files]
pnpm exec vitest run [dispatcher/project/mission/adapter/workbench tests]
pnpm test:workbench
python3 scripts/hermes_plan_artifact_guard.py
```

结果：通过。

真实 dev server smoke：

```bash
curl http://127.0.0.1:3344/dispatcher
curl http://127.0.0.1:3344/api/dispatcher-projects
curl http://127.0.0.1:3344/api/dispatcher/adapters
curl -X POST http://127.0.0.1:3344/api/dispatcher-missions
curl http://127.0.0.1:3344/api/dispatcher-missions/final-real-smoke
curl -X POST http://127.0.0.1:3344/api/dispatcher/mvp-runs
curl -X POST http://127.0.0.1:3344/api/dispatcher/extended-runs
```

结果：全部返回 ok/HTML；Playwright 打开 `/` 后 URL 为 `/dispatcher`，页面包含 Hermes 调度台、任务输入和 Adapter Registry，console error 为空。截图：`verification/dispatcher/final-dispatcher.png`。

### 已知未收敛项

- 未运行 build，遵守“不明确要求不 build”。
- 全量 `pnpm exec tsc --noEmit --pretty false` 仍被既有无关 `src/screens/playground/components/playground-hud.tsx` JSX 语法错误阻断。
- Trae CN 结果回收/状态同步仍是后续增强，不属于本轮 M6 boundary MVP。

## 15. 后续主线优先级与 Slate 参考边界

用户已确认：继续 Hermes Workspace Dispatcher 主线，Hermes-Slate-Desk 暂只作为 UI / 产品素材库保留，等主线完成后再借鉴优化。

### 下一阶段优先级（结合 Slate 参考后的 P1-P5）

1. **P1 — 真实项目 E2E smoke 与收口**：先用 Hermes Workspace 自身作为真实项目，覆盖 `/dispatcher` 项目列表、Mission 创建/恢复、adapter runs/evidence、dev server UI/API smoke；必要时再跑 production/browser smoke。目标是证明当前控制面真实可用，而不是继续堆 UI 概念。
2. **P2 — Risk Gate / Approval 闭环**：把现有 `riskPolicy`、`blocked`、`requiresApprovalFor` 从展示信息推进为可点击审批动作链，保存 approval evidence；高风险 Browser/Finder/Terminal/Codex goal 动作必须先确认、后执行、可回放。
3. **P3 — Dispatcher UI 拆分与稳定化**：`dispatcher-screen.tsx` 后续拆成 `ProjectRail`、`MissionInput`、`ExecutionTrace`、`AgentActivity`、`MissionInspector`、`AdapterHealthPanel`，降低 1500 行级别页面组件继续膨胀的风险，并保持 typecheck、artifact guard、真实浏览器 smoke。
4. **P4 — Adapter in-product action buttons**：把 draft/evidence/blocked 文本推进到安全的一层按钮，例如运行只读检查、打开浏览器 smoke、定位 Finder 路径、生成 Codex goal draft/approval request；主路径不要求用户复制命令。
5. **P5 — Slate 产品形态吸收**：只吸收 Slate 的 UI/UX 和操作逻辑，不迁移后端。已加入 Automation/Cron adapter 摘要，并把 Jobs/Memory/Skills/Model Config 作为右侧高级工具入口下沉展示；Cron builder 真实创建仍复用现有 `/jobs` 对话框。

### Slate 参考的当前判断更新

- **保留/吸收**：简洁界面、第一入口信息筛选逻辑、状态 + 操作按钮、Cron builder 的调度体验、工具页信息密度、三栏桌面感。当前已落地 Automation/Cron adapter 摘要和高级工具入口；第一入口仍只保留项目、目标、Agent、审批、证据。
- **降级**：`AgentCollaborationPage`、`TaskStepTrackerUI`、`ToolActivityPanel` 只作为后续视觉/信息架构素材，不再放在 P1 抢占真实 E2E 与审批闭环。
- **替换/不采用**：Slate 后端执行总线、Tauri command 单体、dashboard token scraping/env reveal/write 不进入 Workspace 主线。
- **继续强化**：Workspace Dispatcher 的 Mission / Run / Evidence / Adapter Registry / Risk Gate 控制面模型。

### 禁止迁移项

- 不迁移 Hermes-Slate-Desk 的 Tauri `legacy.rs` 后端单体。
- 不迁移 Dashboard token scraping、env reveal/write、渠道凭证写入逻辑。
- 不把 Slate 的多工具页重新提升为 Workspace 的日常第一入口。

## 16. P3-P5 收口记录

完成时间：2026-05-18

### 已完成范围

- [x] **P3 — Dispatcher UI 拆分与稳定化**：`dispatcher-screen.tsx` 拆分为 `dispatcher-types.ts`、`dispatcher-utils.ts`、`dispatcher-components.tsx`，保留原有主流程。
- [x] **P4 — Adapter in-product action buttons**：在 Agent Activity 中提供 Codex goal draft、Terminal 只读检查、Browser smoke、Finder 定位等安全按钮，结果写回 Mission runs/evidence。
- [x] **P5 — Slate 产品形态吸收**：新增 Automation/Cron adapter 摘要；右侧 inspector 增加“高级工具入口”，把 Automation、Notebook/Memory、Skills、Model Config 下沉到高级入口。
- [x] 修复 production smoke 卡住根因：`/api/update/status` 不再在 status read path 执行 blocking `git fetch`。

### 验证

```bash
pnpm exec eslint --quiet src/server/update-system.ts src/screens/dispatcher/dispatcher-screen.test.ts src/screens/dispatcher/dispatcher-screen.tsx src/screens/dispatcher/dispatcher-components.tsx src/screens/dispatcher/dispatcher-utils.ts src/screens/dispatcher/dispatcher-types.ts src/server/dispatcher/adapters/types.ts src/server/dispatcher/adapters/registry.ts src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/-adapters.test.ts
pnpm exec tsc --noEmit --pretty false
pnpm exec vitest run src/screens/dispatcher/dispatcher-screen.test.ts src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/-adapters.test.ts
python3 scripts/hermes_plan_artifact_guard.py
pnpm build
launchctl kickstart -k gui/$(id -u)/com.songsong.hermes-workspace-3101
curl -m 5 -fsS http://127.0.0.1:3101/api/update/status
node scripts/dispatcher-ui-smoke.mjs --base-url http://127.0.0.1:3101 --dispatch --json
```

### 自审计

- P3 没改变用户主路径，只降低组件膨胀风险。
- P4 没绕过风险门禁，按钮只触发安全 draft/check/smoke/reveal evidence。
- P5 没迁移 Slate 后端；Automation/Cron 只作为 adapter 和高级入口摘要，不把 cron 管理后台提升为第一入口。
- Production 入口已 build/restart/smoke，`/api/update/status` 返回不再悬挂。

## 17. Agent Team Room R1-R4 收口记录

完成时间：2026-05-18

### 已完成范围

- [x] **R1 — Room projection/API/UI**：Mission detail API 返回 `room` projection，右侧 Inspector 显示 roster、transcript、floor、open questions、decisions。
- [x] **R2 — Human note / decision**：Room 中可添加 note / decision，写回 Mission events/evidence，刷新后可恢复。
- [x] **R3 — Review / QA objection loop**：Reviewer/QA objection 结构化为 blocked run；未解决 objection 时 Mission 不允许标记 done；Human resolution 写回 decision evidence。
- [x] **R4 — Kanban / Cron references**：Room message 可引用 Kanban task id；Cron schedule draft 作为 Automation blocked run + schedule evidence 写回 Mission。
- [x] **Trae CN result sync**：`/api/dispatcher/trae-results` 可把外部慢代理结果回收到 Mission run/evidence。

### 验证

```bash
pnpm exec eslint --quiet src/server/dispatcher-missions.ts src/server/dispatcher-room.ts src/server/dispatcher-room-actions.ts src/server/dispatcher-room.test.ts src/server/dispatcher-room-actions.test.ts 'src/routes/api/dispatcher-missions.$missionId.ts' src/routes/api/-dispatcher-missions.test.ts src/screens/dispatcher/dispatcher-types.ts src/screens/dispatcher/dispatcher-screen.tsx src/screens/dispatcher/dispatcher-components.tsx
pnpm exec vitest run src/server/dispatcher-room-actions.test.ts src/server/dispatcher-room.test.ts src/server/dispatcher-missions.test.ts src/routes/api/-dispatcher-missions.test.ts src/server/dispatcher/adapters/trae-results.test.ts src/routes/api/dispatcher/-trae-results.test.ts src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/-adapters.test.ts
python3 scripts/hermes_plan_artifact_guard.py
```

### 自审计

- 没有新增独立 Room 存储或平行 agent brain；所有 Room 写动作仍落在 Mission event/run/evidence。
- Cron 当前只生成 draft 和 evidence，不直接创建/删除计划任务。
- Objection gate 只阻止 unresolved Reviewer/QA objection 被标记 done，不扩大到普通 blocked run。
- UI 保持 Dispatcher 唯一入口；技术细节仍下沉到 Inspector/evidence。
