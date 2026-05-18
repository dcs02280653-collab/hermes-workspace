# Hermes Dispatcher 开发文档索引

更新时间：2026-05-18
状态：M0-M7 已完成，下一阶段计划已按 Slate 参考重新校准

## 1. 文档包目的

本目录描述 Hermes Workspace 从复杂 Space 收敛为“项目级唯一调度台”的产品、架构、实施和验收方案。

目标不是把 Hermes 做成另一个普通聊天 UI，而是把它定位为用户本地工作流的**上层调度控制平面**：

- 左侧动态项目列表。
- 中间唯一任务输入。
- Hermes 自动理解、拆分、派发、跟踪和收敛。
- 右侧展示 Agent/工具工作过程和证据。
- 高级细节下沉，风险动作有门禁。

## 2. 阅读顺序

1. [`00-product-requirements.md`](./00-product-requirements.md)
   - 说明用户需求、产品边界、UX 原则、v0.1/v0.2/v0.3 成功标准。
2. [`01-architecture-and-adapters.md`](./01-architecture-and-adapters.md)
   - 说明 Mission/Run/Evidence 模型、Adapter Registry、风险策略和 API 方向。
3. [`02-implementation-roadmap.md`](./02-implementation-roadmap.md)
   - 说明 M0-M7 实施里程碑、任务拆分、验收命令和每轮自审计模板。
4. [`03-validation-and-risk.md`](./03-validation-and-risk.md)
   - 说明验证分层、当前基线、风险等级、secret-safe 规范、release gate 和回滚。
5. [`04-user-guide.md`](./04-user-guide.md)
   - 说明 M7 后的精简使用方式、adapter 边界和日常流程。
6. [`05-agent-team-room-mvp.md`](./05-agent-team-room-mvp.md)
   - 说明下一阶段 Agent Team Room MVP：把 Mission 投影成可审计协作房间，而不是新增平行控制面。

## 3. 当前代码对应关系

| 文档概念             | 当前文件                                                                                                                         | 状态                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Dispatcher 页面      | `src/routes/dispatcher.tsx`                                                                                                      | v0.1 已有               |
| Dispatcher UI        | `src/screens/dispatcher/dispatcher-screen.tsx`                                                                                   | v0.1 已有               |
| 动态项目发现         | `src/server/dispatcher-projects.ts`                                                                                              | v0.1 已有               |
| 项目发现 API         | `src/routes/api/dispatcher-projects.ts`                                                                                          | v0.1 已有               |
| Mission/Run/Evidence | `src/server/dispatcher-missions.ts`, `src/routes/api/dispatcher-missions.ts`, `src/routes/api/dispatcher-missions.$missionId.ts` | M3 已有                 |
| Agent Team Room | `src/server/dispatcher-room.ts`, `src/server/dispatcher-room-actions.ts`, `src/routes/api/dispatcher-missions.$missionId.ts`, `src/screens/dispatcher/dispatcher-components.tsx` | R1-R4 MVP 已接入 |
| Adapter Registry     | `src/server/dispatcher/adapters/registry.ts`, `src/routes/api/dispatcher/adapters.ts`                                            | M4 已有                 |
| 路由树               | `src/routeTree.gen.ts`                                                                                                           | 已包含 `/dispatcher`    |
| 桌面导航             | `src/screens/chat/components/chat-sidebar.tsx`                                                                                   | 已接入                  |
| 移动导航             | `src/components/mobile-tab-bar.tsx`, `src/components/mobile-hamburger-menu.tsx`                                                  | 已接入                  |
| Shell 标题/Tab index | `src/components/workspace-shell.tsx`                                                                                             | 已接入                  |
| i18n                 | `src/lib/i18n.ts`                                                                                                                | 已加入 `nav.dispatcher` |

## 4. 当前完成度

### 已完成

- [x] M0 文档包。
- [x] `/dispatcher` v0.1 入口骨架。
- [x] `/api/dispatcher-projects` 动态项目 API。
- [x] Execution Trace / Agent Activity UI 骨架。
- [x] 桌面/移动导航接入。
- [x] 不 build 的验证记录。
- [x] Mission/Run/Evidence 持久化。
- [x] Adapter Registry。
- [x] Swarm/Codex/Terminal MVP runs/evidence。
- [x] Browser/Finder/Memory/Trae CN boundary runs/evidence。
- [x] 默认入口收敛：`/` 默认进入 `/dispatcher`。

### 当前状态 / 后续增强

- [x] 项目发现偏好：固定、隐藏、分组字段、评分。
- [x] 默认入口切换：`/` 默认进入 `/dispatcher`。
- [x] 全量 typecheck 恢复：历史 JSX/类型债已清理，app 与 worker typecheck 已通过。
- [x] Trae CN 结果回收与状态同步：`/api/dispatcher/trae-results` 写回 Mission evidence/run。
- [x] Risk Gate / Approval 审批闭环。
- [x] Adapter in-product action buttons。
- [x] `dispatcher-screen.tsx` 组件拆分与稳定化。
- [x] Slate 产品形态最小吸收：Automation/Cron adapter 摘要 + 高级工具入口。
- [x] Agent Team Room MVP proposal-only 设计锚点：Mission projection + room transcript + human gate。
- [x] Agent Team Room R1 只读投影 helper：Mission record → roster/transcript/floor/questions/decisions。
- [x] Agent Team Room R1 API/UI：`/api/dispatcher-missions/$missionId` 返回 `room` projection，右侧 Inspector 显示只读 Team Room 面板。
- [x] Agent Team Room R2-R4：Human note/decision、Reviewer/QA objection gate、Kanban task refs、Cron schedule draft 均写回 Mission record。

## 5. 后续建议

P1-P5 已完成当前最小闭环。后续不再继续堆第一入口，而是只做能提高真实使用稳定性和调度能力的增强：

1. **Room evidence 体验精修**：把当前右侧 Room panel 继续压缩成更清晰的 transcript / evidence 反查体验；保持不新增平行控制面。
2. **Cron 真创建闭环**：当前 Dispatcher 生成 schedule draft；真正创建仍进入审批和 `/jobs` 高级自动化流。
3. **Adapter action 执行深度**：继续把更多 draft/evidence 能力推进到安全、可审批、可回放的 in-product action。
4. **真实项目回归套件**：保持 production smoke、artifact guard、typecheck/build 作为主线验证。

## 6. 当前验证摘要

已验证：

```bash
pnpm exec eslint --quiet [dispatcher/navigation touched files]
pnpm test:workbench
pnpm exec vitest run src/router-route-resolution.test.ts src/routes/-root-layout-state.test.ts
python3 scripts/hermes_plan_artifact_guard.py
PORT=3101 pnpm dev -- --host 127.0.0.1 --port 3101
curl http://127.0.0.1:3101/dispatcher
curl http://127.0.0.1:3101/api/dispatcher-projects
pnpm exec vitest run src/server/dispatcher-projects.test.ts src/routes/api/-dispatcher-projects.test.ts
pnpm exec vitest run src/server/dispatcher-missions.test.ts src/routes/api/-dispatcher-missions.test.ts
pnpm exec vitest run src/server/dispatcher/adapters/registry.test.ts src/routes/api/dispatcher/-adapters.test.ts
pnpm exec vitest run src/server/dispatcher/adapters/mvp-runs.test.ts src/routes/api/dispatcher/-mvp-runs.test.ts
pnpm exec vitest run src/server/dispatcher/adapters/extended-runs.test.ts src/routes/api/dispatcher/-extended-runs.test.ts
pnpm exec vitest run src/server/dispatcher-room-actions.test.ts src/server/dispatcher-room.test.ts src/routes/api/-dispatcher-missions.test.ts
pnpm exec tsc --noEmit --pretty false
pnpm build
node scripts/dispatcher-ui-smoke.mjs --base-url http://127.0.0.1:3345 --json
```

未验证/阻塞：

- 本轮未重启 production server；使用临时 dev server `127.0.0.1:3345` 做 Dispatcher browser smoke。
- Build 有既有 chunk/dynamic-import warning，但 exit code 为 0。

## 7. 文档包自审计

- [x] 覆盖产品需求。
- [x] 覆盖架构设计。
- [x] 覆盖实施路线。
- [x] 覆盖验收与风险。
- [x] 覆盖多轮长任务机制。
- [x] 覆盖 secret-safe 边界。
- [x] 覆盖 Codex LinkAI 与 Hermes Provider 边界。
- [x] 明确下一轮最小有价值任务。

## 8. 外部参考边界：Hermes-Slate-Desk

2026-05-18 对 `https://gitee.com/8187735/Hermes-Slate-Desk` 做过源码级只读分析。结论：

- 保留为**后续产品形态参考**，不是当前 P1/P2 主线。
- 已吸收：简洁界面、第一入口展示筛选逻辑、状态 + 操作按钮、Automation/Cron adapter 摘要、Notebook / Skills / Model Config 高级入口、三栏桌面密度。
- 降级参考：`AgentCollaborationPage`、`TaskStepTrackerUI`、`ToolActivityPanel` 只作为后续视觉/信息架构素材，不抢占真实 E2E、Risk Gate、组件拆分这些控制面短板。
- 不吸收：Tauri 后端命令层、`src-tauri/src/commands/legacy.rs` 单体结构、Dashboard token scraping、env reveal/write、渠道凭证写入、把多工具页重新提升为日常第一入口。
- 当前 Workspace Dispatcher 继续作为主线：Mission / Run / Evidence / Adapter Registry / Risk Gate 优先。
