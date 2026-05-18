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

## 3. 当前代码对应关系

| 文档概念             | 当前文件                                                                                                                         | 状态                    |
| -------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| Dispatcher 页面      | `src/routes/dispatcher.tsx`                                                                                                      | v0.1 已有               |
| Dispatcher UI        | `src/screens/dispatcher/dispatcher-screen.tsx`                                                                                   | v0.1 已有               |
| 动态项目发现         | `src/server/dispatcher-projects.ts`                                                                                              | v0.1 已有               |
| 项目发现 API         | `src/routes/api/dispatcher-projects.ts`                                                                                          | v0.1 已有               |
| Mission/Run/Evidence | `src/server/dispatcher-missions.ts`, `src/routes/api/dispatcher-missions.ts`, `src/routes/api/dispatcher-missions.$missionId.ts` | M3 已有                 |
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

### 未完成 / 下一阶段主线

- [x] 项目发现偏好：固定、隐藏、分组字段、评分。
- [x] 默认入口切换：`/` 默认进入 `/dispatcher`。
- [x] 全量 typecheck 恢复：历史 JSX/类型债已清理，app 与 worker typecheck 已通过。
- [ ] Trae CN 结果回收与状态同步。
- [ ] Risk Gate / Approval 审批闭环。
- [ ] Adapter in-product action buttons。
- [ ] `dispatcher-screen.tsx` 组件拆分与稳定化。

## 5. 下一轮建议

M7 默认入口收敛已完成第一版。结合 Slate 源码级参考后的新判断：**保持当前 Workspace Dispatcher 主线，不转向 Slate；先补控制面短板，后吸收产品形态**。

优先级：

1. **真实项目 E2E smoke 与收口**：用 Hermes Workspace 自身覆盖 `/dispatcher` 项目列表、Mission 创建/恢复、adapter runs/evidence、API/UI smoke。
2. **Risk Gate / Approval 闭环**：把 `riskPolicy` 与 blocked 状态变成可点击、可审计、可回放的审批动作链。
3. **拆分 `dispatcher-screen.tsx`**：拆成 ProjectRail、MissionInput、ExecutionTrace、AgentActivity、MissionInspector、AdapterHealthPanel。
4. **Adapter in-product action buttons**：提供只读检查、浏览器 smoke、Finder 定位、Codex goal draft/approval request 等安全按钮，避免让用户复制命令作为主路径。
5. **后续吸收 Slate 产品形态**：简洁界面、第一入口信息筛选逻辑、状态 + 操作按钮、Cron builder、Notebook/Skills/Channels/Model Config 的高级工具信息架构、三栏桌面视觉密度。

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
```

未验证/阻塞：

- 未 build，遵守“不明确要求不 build”。
- 当前 3000 端口 `node server-entry.js` 需要 build/restart 后才能看到新 source route。
- 全量 `tsc --noEmit` 被既有 `src/screens/playground/components/playground-hud.tsx` JSX 语法错误阻断。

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
- 可参考：简洁界面、第一入口展示哪些内容的筛选逻辑、状态 + 操作按钮的操作使用逻辑、Cron 可视化创建器（每天/工作日/每周/自定义 cron，未来作为 Automation adapter）、Notebook / Skills / Channels / Model Config 的高级工具信息架构、三栏桌面密度。
- 降级参考：`AgentCollaborationPage`、`TaskStepTrackerUI`、`ToolActivityPanel` 只作为后续视觉/信息架构素材，不抢占真实 E2E、Risk Gate、组件拆分这些控制面短板。
- 不吸收：Tauri 后端命令层、`src-tauri/src/commands/legacy.rs` 单体结构、Dashboard token scraping、env reveal/write、渠道凭证写入、把多工具页重新提升为日常第一入口。
- 当前 Workspace Dispatcher 继续作为主线：Mission / Run / Evidence / Adapter Registry / Risk Gate 优先。
