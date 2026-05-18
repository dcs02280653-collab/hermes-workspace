# Hermes Dispatcher 架构与 Adapter 设计

更新时间：2026-05-18
状态：开发文档 v0.1

## 1. 架构目标

Dispatcher 是 Hermes Workspace 的上层控制平面。它不直接取代 Codex、Trae CN、Cloud Code、Chrome、Finder、Terminal、Memory 或 Swarm，而是用统一 Mission 协议把这些能力组织起来。

核心架构目标：

1. **单一入口**：用户从 `/dispatcher` 发起项目级任务。
2. **统一任务模型**：所有任务都归入 Mission / Run / Step / Artifact / Evidence。
3. **可插拔执行目标**：每个 Agent 或本地能力都通过 Adapter 暴露能力、风险、状态和证据。
4. **可审计过程**：UI 展示结构化执行轨迹，不展示原始模型思维链。
5. **安全门禁**：高风险动作进入 approval/risk gate。
6. **可恢复长任务**：长任务可暂停、继续、重试、自审计和跨轮推进。

## 2. 当前 v0.1 现状

| 层 | 当前文件/能力 | 状态 |
| --- | --- | --- |
| 页面入口 | `src/routes/dispatcher.tsx` | 已新增 |
| UI | `src/screens/dispatcher/dispatcher-screen.tsx` | 已新增 v0.1 |
| 项目发现 | `src/server/dispatcher-projects.ts` | 已新增 v0.1 |
| 项目 API | `src/routes/api/dispatcher-projects.ts` | 已新增 |
| 路由树 | `src/routeTree.gen.ts` | 已更新 |
| 派发 | `/api/conductor-spawn` | 复用现有 Conductor fallback |
| 状态持久化 | 无专属模型，主要靠 mission polling/local state | 待补 |
| Adapter Registry | 无 | 待补 |
| Evidence Ledger | 无统一模型 | 待补 |

v0.1 是入口与可见性骨架，不是完整调度内核。

## 3. 目标组件

```mermaid
flowchart LR
  U["用户 / Dispatcher UI"] --> PC["Project Catalog"]
  U --> MI["Mission Intake"]
  MI --> DP["Dispatch Planner"]
  DP --> RG["Risk Gate"]
  RG --> AR["Adapter Registry"]
  AR --> COD["Codex Adapter"]
  AR --> TRAE["Trae CN Adapter"]
  AR --> CLOUD["Cloud Code Adapter"]
  AR --> BROWSER["Chrome / Browser Adapter"]
  AR --> FINDER["Finder / Files Adapter"]
  AR --> TERM["Terminal Adapter"]
  AR --> MEM["Memory Adapter"]
  AR --> SWARM["Swarm Worker Adapter"]
  COD --> EL["Evidence Ledger"]
  TRAE --> EL
  BROWSER --> EL
  FINDER --> EL
  TERM --> EL
  MEM --> EL
  SWARM --> EL
  EL --> UI["Trace / Activity Projection"]
  UI --> U
```

## 4. 领域模型

### 4.1 Project

```ts
type DispatcherProject = {
  id: string
  name: string
  path: string
  source: 'workspace-state' | 'workspace-saved' | 'documents-projects' | string
  status: 'active' | 'recent' | 'saved' | 'detected' | 'unknown'
  hasGit: boolean
  hasPackageJson: boolean
  isPrimary?: boolean
  notes?: string
}
```

v0.2 扩展：

```ts
type DispatcherProjectPreferences = {
  projectId: string
  pinned?: boolean
  hidden?: boolean
  group?: string
  lastMissionAt?: string
  aliases?: Array<string>
}
```

### 4.2 Mission

```ts
type Mission = {
  id: string
  projectId: string
  projectPath: string
  title: string
  objective: string
  status: 'draft' | 'planning' | 'waiting-approval' | 'running' | 'blocked' | 'done' | 'failed' | 'cancelled'
  riskLevel: 'low' | 'medium' | 'high'
  createdAt: string
  updatedAt: string
  createdBy: 'user' | 'system'
  currentRound: number
  summary?: string
}
```

### 4.3 Dispatch Plan

```ts
type DispatchPlan = {
  missionId: string
  projectId: string
  intent: string
  assumptions: Array<string>
  steps: Array<DispatchStep>
  requiredApprovals: Array<ApprovalRequest>
}

type DispatchStep = {
  id: string
  title: string
  adapterId: string
  capability: string
  reason: string
  inputs: Record<string, unknown>
  status: 'queued' | 'assigned' | 'accepted' | 'running' | 'blocked' | 'done' | 'failed' | 'skipped'
  dependencies?: Array<string>
}
```

### 4.4 Run

```ts
type AdapterRun = {
  id: string
  missionId: string
  stepId: string
  adapterId: string
  status: 'queued' | 'starting' | 'running' | 'blocked' | 'done' | 'failed' | 'cancelled'
  startedAt?: string
  finishedAt?: string
  pid?: number
  externalRunId?: string
  summary?: string
  error?: string
}
```

### 4.5 Evidence

```ts
type EvidenceRecord = {
  id: string
  missionId: string
  runId?: string
  stepId?: string
  kind: 'file' | 'command' | 'http' | 'browser' | 'screenshot' | 'log' | 'test' | 'memory' | 'decision' | 'approval'
  title: string
  summary: string
  uri?: string
  metadata?: Record<string, unknown>
  secretSafe: boolean
  createdAt: string
}
```

## 5. Adapter 协议

### 5.1 Adapter Manifest

每个 Adapter 必须声明能力、风险、权限和可观测性。

```ts
type DispatcherAdapter = {
  id: string
  label: string
  kind: 'agent' | 'browser' | 'filesystem' | 'terminal' | 'memory' | 'swarm' | 'external'
  capabilities: Array<AdapterCapability>
  riskPolicy: AdapterRiskPolicy
  healthCheck: () => Promise<AdapterHealth>
  plan?: (input: AdapterPlanInput) => Promise<AdapterPlanResult>
  start: (input: AdapterStartInput) => Promise<AdapterRunStarted>
  poll: (runId: string) => Promise<AdapterRunSnapshot>
  stop?: (runId: string) => Promise<AdapterStopResult>
}
```

### 5.2 Capability

```ts
type AdapterCapability = {
  id: string
  label: string
  inputSchema: Record<string, unknown>
  outputKinds: Array<EvidenceRecord['kind']>
  canRunInBackground: boolean
  requiresProjectPath: boolean
}
```

### 5.3 Risk Policy

```ts
type AdapterRiskPolicy = {
  defaultRisk: 'low' | 'medium' | 'high'
  requiresApprovalFor: Array<
    | 'external-send'
    | 'browser-submit'
    | 'file-delete'
    | 'git-push'
    | 'publish'
    | 'payment'
    | 'credential-access'
    | 'permission-change'
  >
  secretRedaction: 'required'
}
```

## 6. 首批 Adapter 范围

| Adapter | v0.2 最小能力 | v0.3 目标能力 | 风险 |
| --- | --- | --- | --- |
| `swarm` | 复用现有 worker/mission | worker 状态、kanban、checkpoint | 中 |
| `codex` | 生成 Codex task stub / 本地命令草案 | 半自动/全自动 goal run、证据回传 | 高 |
| `terminal` | 运行白名单检查命令 | 长任务、日志、退出码、artifact | 中/高 |
| `memory` | Engram/Research KB 检索摘要 | 自动记录决策/经验 | 中 |
| `browser` | 打开/验证 URL，截图 | 登录态复用、表单、DevTools 诊断 | 高 |
| `finder` | 定位/打开目录 | 文件移动/整理，需确认 | 中/高 |
| `trae-cn` | 生成 handoff packet | 回收结果、状态同步 | 中 |
| `cloud-code` | 预留 manifest | 后续接入 | 待定 |

## 7. API 设计

### 7.1 已有

- `GET /api/dispatcher-projects`
  - 返回动态项目列表。
- `POST /api/conductor-spawn`
  - 当前 v0.1 用于创建 mission。
- `GET /api/conductor-spawn?missionId=...`
  - 当前 v0.1 用于轮询 mission。

### 7.2 v0.2 新增建议

- `GET /api/dispatcher/projects`
- `PATCH /api/dispatcher/projects/:projectId/preferences`
- `POST /api/dispatcher/missions`
- `GET /api/dispatcher/missions/:missionId`
- `POST /api/dispatcher/missions/:missionId/plan`
- `POST /api/dispatcher/missions/:missionId/start`
- `POST /api/dispatcher/runs/:runId/stop`
- `GET /api/dispatcher/runs/:runId/events`
- `POST /api/dispatcher/approvals/:approvalId/decide`
- `GET /api/dispatcher/adapters`

命名上后续可把 v0.1 `/api/dispatcher-projects` 保持兼容，主线迁移到 `/api/dispatcher/projects`。

## 8. UI Projection

UI 不直接读取 raw adapter internals，而读取投影后的状态：

```ts
type DispatcherProjection = {
  mission: Mission
  visibleTrace: Array<{
    time: string
    title: string
    detail: string
    evidenceIds: Array<string>
  }>
  agentActivity: Array<{
    adapterId: string
    label: string
    status: AdapterRun['status']
    currentTask: string
    reason?: string
    lastEvidence?: string
  }>
  approvals: Array<ApprovalRequest>
  artifacts: Array<EvidenceRecord>
}
```

这样可以保证：

- UI 有足够透明度。
- 不泄露 secret/token/cookie。
- 不展示原始 chain-of-thought。
- raw logs 仍可在高级详情中检索。

## 9. 持久化策略

v0.2 可以先用项目现有轻量存储方式，避免过早引入大型 DB 迁移：

- Mission/Run/Evidence 存入 Hermes profile scoped state，例如 `webui_state/dispatcher/`。
- 每个 Mission 独立 JSONL events + JSON summary。
- Evidence 只存 secret-safe 摘要和路径引用，不存 token/cookie。
- 后续如果 Workspace Daemon 已稳定，可迁移到 daemon DB。

## 10. 与现有 Conductor/Swarm 的关系

- Dispatcher 是用户入口和状态投影。
- Conductor 是规划/派发内核之一。
- Swarm 是长期 worker runtime，不是用户必须先理解的入口。
- `/api/conductor-spawn` 在 v0.1 继续作为桥接。
- v0.2 后，Conductor 应被 Adapter Registry 调用或成为 Planner，而不是 UI 直接硬编码唯一派发路径。

## 11. 本轮自审计

- [x] 定义了目标组件和数据模型。
- [x] 定义了 Adapter Manifest / Capability / Risk Policy。
- [x] 覆盖 Codex、Trae CN、Cloud Code、Chrome、Finder、Terminal、Memory、Swarm。
- [x] 明确 v0.1 当前桥接状态和 v0.2 迁移方向。
- [x] 明确 Evidence Ledger 与 secret-safe 边界。
- [x] 明确 UI Projection 不展示原始模型思维链。
