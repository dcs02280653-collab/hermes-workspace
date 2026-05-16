# Hermes Agent 整合矩阵

## 一句话结论

Hermes 的多 Agent 不应靠新增六个常驻人格堆出来，而应把现有 10 个 semantic worker 补实为独立 profile，并把六个精选 Agent 降级/合并为这些 worker 的能力契约。

## Worker 状态矩阵

| Worker | 当前定位 | 物化状态目标 | 保留/扩展/降级判断 | 主要风险 |
|---|---|---|---|---|
| `orchestrator`（协作编排） | 控制平面 / 绿灯门禁 | P0 已物化 | 扩展：吸收工作流架构师 | 和 strategist 重叠 |
| `builder`（切片实现） | 最小实现 | P0 已物化 | 扩展：吸收最小变更工程师 | 范围蔓延 |
| `reviewer`（代码评审） | 代码门禁 | P0 已物化 | 扩展：吸收代码审查员 | 和 QA 边界不清 |
| `qa`（验收验证） | 现实验收 | P0 已物化 | 扩展：吸收现实检验者 | 只做表面检查 |
| `researcher`（外部研判） | 外部研究 | 已物化 | 保留：source trail / research | 不能替代沉淀层 |
| `strategist`（架构研判） | 架构/策略 | 已物化（P1，不自动启动） | 扩展：吸收软件架构师部分能力 | 过度规划 |
| `km-agent`（知识归档） | 知识 steward | 已物化（P1，不自动启动） | 保留：沉淀/漂移审计 | 和 researcher 混淆 |
| `ops-watch`（运行巡检） | 本地运行健康 | 已物化（P2，不自动启动） | 保留：运行可靠性 | 误把端口 200 当监督 |
| `maintainer`（仓库维护） | upstream / patch hygiene | 已物化（P2，不自动启动） | 保留：依赖和 PR 流 | 自动上游 PR 风险 |
| `inbox-triage`（入口分流） | 输入分流 | 已物化（P2，不自动启动） | 保留：capture/discard/route | 垃圾上下文积累 |

## 精选 Agent 吸收矩阵

| 精选 Agent | 处理 | Hermes 归属 | UI 展示方式 |
|---|---|---|---|
| 工作流架构师 | 合并 | 协作编排 `orchestrator` | Impact Scan 2.0 |
| 最小变更工程师 | 降级为纪律 | 切片实现 `builder` | Minimal Change Guardrail |
| 软件架构师 | 按需能力 | `strategist` / 协作编排 `orchestrator` | Architecture Judgment |
| UX 架构师 | 按需能力 | 切片实现 `builder` + `frontend-design` | UX Workbench Gate |
| 现实检验者 | 合并 | 验收验证 `qa` | Evidence Gate |
| 代码审查员 | 合并 | 代码评审 `reviewer` | Review Gate |

## 工具层边界

| 工具/能力 | 层级 | 使用方式 |
|---|---|---|
| `sdd-*` agents | 阶段工具 | orchestrator 在复杂变更时调用 |
| WeChatX `knowledge` | 外部能力源 | 内容/链接/知识任务流入 Hermes |
| WeChatX `project-codex` | 外部执行通道 | 项目任务交接给 Hermes worker |
| `frontend-design` | UI 技能 | UI/UX 任务由 builder/qa 触发 |
| `playwright-cli` | 验收工具 | QA 负责截图/交互/console evidence |
| Engram / Research KB | 记忆层 | km-agent/researcher 分工沉淀 |

## 明确不做

- 不新增六个常驻顶层 Agent。
- 不拆散 WeChatX shared policy layer。
- 不把 SDD phase agents 暴露成日常聊天入口。
- 不一次性启动 10 个 worker。
- 不把 UI 展示当作真实物化证据。

## 本轮推进

- `/swarm` 的“启动协作流”已从纯预填升级为写入 Hermes Kanban `hermes-workspace` board：创建 parent task 和 协作编排/切片实现/代码评审/验收验证 child tasks。
- 第二批支撑 worker 已物化 profile 与 wrapper，但不自动启动 gateway。


## 绿灯门禁

协作流默认只写入 `triage`。`/swarm` 的“预览绿灯”先 dry-run 展示变化，“确认绿灯推进”才是真正写入动作：parent 进入 `ready`，child tasks 进入 `todo` 等待 parent 完成后再被 Hermes 依赖机制推进。


## Kanban 状态 Inspector

`/swarm` 在协作流创建后提供只读“刷新状态”，读取 parent/children 当前 Kanban 状态并展示在页面内。这个刷新动作只调用状态查询，不推进 `triage`、不触发 `ready`、不启动 worker。
