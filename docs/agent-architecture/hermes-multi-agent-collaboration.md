# Hermes 多 Agent 协作实施方案

## 目标

Hermes 继续作为唯一自然语言入口；真正独立协作单元使用 Hermes profile / worker，任务流通过 Kanban 持久化，六个精选 Agent 作为能力契约注入现有 worker，而不是新增六个平行常驻入口。

```mermaid
flowchart LR
  U["用户自然语言"] --> H["Hermes Workspace / RouterChat"]
  H --> O["orchestrator profile"]
  O --> K["Hermes Kanban board"]
  K --> B["builder profile"]
  K --> R["reviewer profile"]
  K --> Q["qa profile"]
  K --> S["researcher / strategist / km-agent 按需"]
  Q --> O
  R --> O
  O --> U
```

## 关键判断

| 判断 | 结论 |
|---|---|
| 是否需要独立 Agent | 需要，但独立对象应是 Hermes profile / worker。 |
| 六个精选 Agent 是否全做常驻 | 不做；它们是能力补丁和行为契约。 |
| 多 Agent 协作靠什么保持上下文 | Hermes Kanban 的 task / handoff / comment / run evidence。 |
| WeChatX 是什么 | 外部入口和能力源，不是 Hermes 内部 worker 的替代品。 |
| SDD agents 是什么 | orchestrator 可调用的阶段工具，不是日常顶层入口。 |

## 外部依据

- Hermes 官方 profile 文档：profile 是独立 Hermes home，拥有自己的 config、memory、sessions、skills 和 gateway state。适合做真正独立 worker。来源：[Hermes Profiles](https://hermes-agent.nousresearch.com/docs/user-guide/profiles/)
- Hermes Kanban 文档：Kanban 是跨 profiles 共享的 durable task board，支持任务 claim、assign、handoff、runs 和 worker 隔离。来源：[Hermes Kanban](https://hermes-agent.nousresearch.com/docs/user-guide/features/kanban/)
- Hermes Workspace README：Swarm Mode 定位为 live control plane，包含 orchestrator、persistent workers、role-based dispatch 和 proof-bearing checkpoints。来源：[outsourc-e/hermes-workspace](https://github.com/outsourc-e/hermes-workspace)
- 视频/社媒检索：YouTube 可见的 Hermes 使用经验偏向 profile 分离和不同职责 worker；小红书/抖音未找到足够可靠且明确指向本开源 Hermes Workspace 的资料，暂不作为决策依据。

## 核心 worker 落地顺序

| Worker | 物化优先级 | 吸收的精选 Agent 能力 | 协作职责 | 不做事项 |
|---|---:|---|---|---|
| `orchestrator`（协作编排） | P0 | 工作流架构师 | 影响面扫描、任务拆分、Kanban 派发、最终汇总 | 不直接写代码；不替代 review/qa |
| `builder`（切片实现） | P0 | 最小变更工程师 | 小切片实现、最小 diff、局部验证 | 不做范围外重构；不跳过门禁 |
| `reviewer`（代码评审） | P0 | 代码审查员 | 正确性、安全性、回归风险、PR 门禁 | 不做浏览器验收；不直接扩大改动 |
| `qa`（验收验证） | P0 | 现实检验者 | HTTP/API/浏览器/截图证据验收 | 不凭日志或 HTTP 200 宣称完成 |
| `strategist`（架构研判） | P1 已物化 | 软件架构师 | 架构取舍、保留/替换/扩展/废弃判断 | 不参与日常实现循环 |
| `km-agent`（知识归档） | P1 已物化 | 知识沉淀契约 | Engram / Research KB / GBrain 归档与漂移审计 | 不执行开发 |
| `researcher`（外部研判） | 已物化 | 外部验证 | source trail、对比研究、方案证据 | 不替代 km-agent |
| `ops-watch`（运行巡检） | P2 已物化 | 稳定性运行检查 | 本地服务、MCP、gateway、cron 健康 | 不擅自重启高风险服务 |
| `maintainer`（仓库维护） | P2 已物化 | patch hygiene | upstream/fork/依赖/PR 流程 | 不自动发 upstream PR |
| `inbox-triage`（入口分流） | P2 已物化 | 输入分流 | capture/discard/route/task triage | 不沉淀垃圾上下文 |

## 六个精选 Agent 的降级/合并规则

| 精选 Agent | 最终形态 | 所属 worker | 触发条件 |
|---|---|---|---|
| 工作流架构师 | Impact Scan 2.0 契约 | 协作编排 `orchestrator` | 任务开始、重构、跨系统变更、故障复盘 |
| 最小变更工程师 | 默认执行纪律 | 切片实现 `builder` | 所有代码实现 |
| 软件架构师 | 架构判断能力 | `strategist` / 协作编排 `orchestrator` | 架构取舍、系统边界变化 |
| UX 架构师 | UI/UX 专项能力 | `builder` + `frontend-design` + 验收验证 `qa` | 页面/工作台/用户流改动 |
| 现实检验者 | Evidence Gate | 验收验证 `qa` | 完成前、发布前、PR-ready 前 |
| 代码审查员 | Review Gate | 代码评审 `reviewer` | PR 前、merge 前、复杂变更后 |

## 标准协作流

```mermaid
sequenceDiagram
  participant User as 用户
  participant Hermes as Hermes Workspace
  participant O as orchestrator
  participant K as Kanban
  participant B as builder
  participant R as reviewer
  participant Q as qa

  User->>Hermes: 托管任务
  Hermes->>O: 进入唯一入口
  O->>K: 创建 parent task + child tasks
  K->>B: assign 实现任务
  B->>K: changed_files + verification + risks
  K->>R: assign review gate
  R->>K: APPROVED / CHANGES_REQUESTED / BLOCKED
  K->>Q: assign evidence gate
  Q->>K: browser/API/command evidence
  O->>Hermes: 汇总证据和下一步
  Hermes->>User: 最终答复
```

## Kanban task metadata 合约

每个 child task 至少包含：

```yaml
role: builder | reviewer | qa | researcher | km-agent | strategist
objective: 单句目标
scope: 允许触碰的路径/系统
inputs: 父任务、设计、文件、证据链接
expected_output: changed_files / verdict / screenshots / report
verification: 实际运行的命令、页面、API 或截图
residual_risk: 未解决风险
next_action: 下一步建议或阻塞点
```

## 路由表

| 用户意图 | Hermes 路由 |
|---|---|
| “托管完成” | 协作编排 `orchestrator` → Kanban 拆分 → 切片实现/代码评审/验收验证 `builder/reviewer/qa` |
| “影响面扫描” | 协作编排 `orchestrator` |
| “写最小切片” | 切片实现 `builder` |
| “代码审查” | 代码评审 `reviewer` |
| “真实验收/截图/API” | 验收验证 `qa` |
| “架构取舍” | 架构研判 `strategist` + 协作编排 `orchestrator` |
| “UI/UX 工作台” | 切片实现 `builder` + `frontend-design` + 验收验证 `qa` |
| “沉淀知识/经验” | 知识归档 `km-agent` + Engram / Research KB |
| “WeChatX 来源任务” | WeChatX channel → 协作编排 `orchestrator` / `knowledge` / `project-codex` |
| “复杂 SDD 流程” | 协作编排 `orchestrator` → `sdd-*` phase agents |

## 验收标准

- `hermes profile list` 能看到核心四个 profile。
- `hermes kanban stats --json` 能返回 board 状态。
- `/swarm` 显示 Multi-Agent Runtime、协作流和能力吸收关系。
- RouterChat 仍是唯一自然语言入口。
- WeChatX 薄协调器区块不被拆散。

## 可操作化进展

`/swarm` 的“启动协作流”现在会调用 `/api/swarm-kanban` 写入 Hermes Kanban `hermes-workspace` board。为避免无人值守 worker 自动运行，创建的 parent / child tasks 默认进入 triage，由 orchestrator 在 RouterChat 中确认后再推进。


## 绿灯门禁

`/swarm` 在写入协作流后会显示“等待绿灯”。只有先点“预览绿灯”、再点“确认绿灯推进”后，parent task 才从 `triage` 进入 `ready`，child tasks 从 `triage` 进入 `todo`；这避免创建任务后被无人值守 dispatcher 自动执行。


## Kanban 状态 Inspector

`/swarm` 在协作流创建后提供只读“刷新状态”，读取 parent/children 当前 Kanban 状态并展示在页面内。这个刷新动作只调用状态查询，不推进 `triage`、不触发 `ready`、不启动 worker。

Inspector 同时展示每个 task 的只读证据摘要：event / run / comment 数量、最新 event 或 run、以及 `latest_summary`。这些信息用于判断多 Agent 协作是否真正留下证据，但仍然只是读取 `hermes kanban show --json` 的结果，不执行派发或状态推进。
