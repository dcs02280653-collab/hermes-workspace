# Hermes Dispatcher 产品需求与边界

更新时间：2026-05-18
状态：开发文档 v0.1，配套当前 `/dispatcher` v0.1 入口骨架

## 1. 目标

Hermes Workspace 要从“多个复杂入口的 Space”收敛为一个**项目级唯一调度台**：

- 用户先选择一个真实开发项目。
- 用户只在一个主输入框描述任务。
- Hermes 负责理解目标、拆分任务、选择执行能力、派发给 Agent/工具、跟踪进度、收敛结果。
- 用户能看到 Agent 的派发、接收、运行、阻塞、完成过程，但不需要面对 raw tmux、provider 诊断、MCP 配置等低频技术细节。

这个入口不是为了取代 Codex 的简洁聊天体验，而是为了成为上层控制平面：当任务需要跨项目、跨 Agent、跨浏览器/文件系统/终端/记忆/外部工具协作时，Hermes 才体现价值。

## 2. 用户画像与核心场景

### 2.1 用户画像

- 同时维护多个本地项目，例如 Hermes Workspace、Hermes Agent、LinkAI、CRM、Research KB 等。
- 希望用自然语言发起任务，而不是手动决定每一步交给哪个工具。
- 不接受黑箱自动化：需要看到“谁在做什么、为什么派给它、卡在哪里、下一步是什么”。
- 希望未来接入 Codex、Trae CN、Cloud Code、Chrome、Finder、Terminal、Memory、Swarm workers 等能力。

### 2.2 高频场景

1. **项目级问题排查**
   - 例：Hermes Workspace 又卡住了，找根因并修复。
   - Hermes 应自动扫描影响面、查日志、派 Codex 修代码、派 Reviewer/QA 验证。

2. **跨工具协作任务**
   - 例：查 GitHub 上游更新，比较本地改动，决定吸收/保留/回滚。
   - Hermes 可调 researcher、browser、Codex、memory、docs writer。

3. **长任务托管**
   - 例：采用多轮长任务，每轮结束自审计，再进入下一轮，直到文档完成。
   - Hermes 应提供轮次状态、自审计结果、剩余任务和下一轮入口。

4. **本地自动化任务**
   - 例：打开 Chrome 验证页面、用 Finder 定位文件、用 Terminal 执行检查。
   - 所有权限敏感动作必须有风险分级和确认策略。

## 3. 产品边界

### 3.1 保留

- WorkspaceShell、现有认证/Provider/Gateway 基础设施。
- Conductor/Swarm 的既有任务与 worker 概念。
- Memory/Knowledge/Skills/MCP/Terminal 等既有能力。
- 当前 `/dispatcher` v0.1 作为新入口的最小切片。

### 3.2 扩展

- 将 Conductor 从“一个页面功能”上升为 Dispatcher 背后的调度内核。
- 增加一等 Adapter Registry，用统一协议封装 Codex、Trae CN、Cloud Code、Chrome、Finder、Terminal、Memory、Swarm worker。
- 增加 Mission/Run/Artifact/Evidence 的持久化模型。
- 增加风险门禁、确认流、可见执行轨迹。

### 3.3 降级

- Swarm、Operations、Memory、MCP、Provider diagnostics 不作为日常第一入口。
- raw tmux、raw logs、provider token 状态、MCP server 配置只放到高级详情或诊断入口。
- “多 Agent 团队”不直接暴露为用户必须理解的概念；用户只看到任务执行角色和状态。

### 3.4 替换

- 不再把 Conductor、Swarm、Chat、Jobs、Operations 当成并列主入口让用户自行选择。
- 不再要求用户手动复制命令给 Codex/Terminal 作为主路径；主路径应是 in-product action。

### 3.5 暂不做

- 不展示模型原始 chain-of-thought。
- 不直接接管用户日常浏览器或 Finder 的破坏性动作。
- 不默认更改 Codex 的 LinkAI 代理配置。
- 不在没有确认时执行付款、发布、权限变更、批量发送、删除等高风险动作。

## 4. 信息架构

### 4.1 第一层：唯一调度入口

- 左侧：动态项目列表。
- 中间：任务输入、当前 Mission、执行轨迹。
- 右侧：Agent Activity / 审阅面板 / 详情入口。

### 4.2 第二层：任务执行详情

- 每个 Mission 可以展开：
  - 任务理解摘要
  - 子任务列表
  - 派发理由
  - Agent 状态
  - 工具调用摘要
  - 文件/网页/终端证据
  - 阻塞与下一步

### 4.3 第三层：高级诊断

- raw logs
- tmux/session details
- provider/gateway diagnostics
- MCP/skills config
- memory raw records
- adapter runtime traces

## 5. UX 原则

1. **主任务优先**：用户打开调度台后，第一眼看到“项目 + 输入任务 + 开始调度”。
2. **高频动作可见**：选项目、输入任务、开始/暂停/继续/停止、查看当前 Agent 状态必须在第一层。
3. **低频细节下沉**：raw logs、配置、凭据状态、MCP、tmux 只在详情或诊断页。
4. **过程透明，不暴露思维链**：展示可审计执行轨迹，不展示原始 CoT。
5. **项目动态发现**：项目列表来自工作区状态、本地项目根目录、显式注册，不写死 Hermes/LinkAI/CRM。
6. **桌面工作台优先**：桌面使用 split-pane / inspector / section tabs；移动端后续再做分步任务流。
7. **权限安全**：所有外部账号、浏览器、文件、发布、删除动作必须经过风险策略。

### 5.1 第一入口展示契约

第一入口只回答 5 个问题，避免回到复杂 Space：

1. **我在哪个项目上工作？** 左侧显示动态项目列表、搜索/固定/隐藏、最近活动状态。
2. **我要让 Hermes 做什么？** 中间顶部保留唯一任务输入框、当前项目上下文、开始/继续按钮。
3. **现在谁在工作？** 中间或右侧显示 Agent Activity 的紧凑状态：queued/running/blocked/done、负责人、当前动作。
4. **哪里需要我介入？** 右侧优先显示 Risk Gate / Approval、阻塞原因、可点击的安全动作。
5. **有什么结果和证据？** Execution Trace 显示阶段、产物、测试/浏览器/文件证据摘要；详细日志下沉。

第一入口默认不展示：provider/env/token 原始状态、raw logs、MCP server 配置、skills 全量列表、channels 全量列表、cron 管理后台、dashboard 诊断、模型底层参数。它们只进入 Advanced / Inspector / Settings。

### 5.2 Slate UI/UX 可吸收方式

Slate 的价值是产品形态与操作逻辑，不是后端执行层。吸收规则：

- **简洁界面**：借鉴 Slate 的低噪声卡片、三栏桌面密度、紧凑状态条，但保留 Dispatcher 的唯一输入与项目主线。
- **操作逻辑**：借鉴 Slate “列表项 + 状态 + 操作按钮”的直觉，例如 pause/resume/trigger/review；在 Dispatcher 中转化为 start / approve / resume / stop / view evidence。
- **信息密度**：Notebook / Skills / Channels / Model Config 的组织方式只作为高级工具页参考；第一入口只显示摘要和入口，不显示配置细节。
- **调度体验**：Cron 的每天/工作日/每周/自定义 cron 已作为 Automation adapter 摘要进入 Dispatcher；第一入口只出现计划摘要/高级入口，真实创建仍进入 `/jobs` 对话框。
- **过程可见**：可参考任务步骤计数、工具活动面板、协作流视觉，但必须展示可审计状态和证据，不展示原始思维链。

## 6. 成功标准

### v0.1 已达成

- `/dispatcher` 页面存在。
- `/api/dispatcher-projects` 能返回动态项目列表。
- 可输入任务并调用 `/api/conductor-spawn` 创建 mission。
- 页面可显示 Execution Trace 和 Agent Activity 骨架。
- 已接入桌面/移动导航。

### v0.2 应达成

- 项目发现误报明显减少，并支持收藏/隐藏/分组。
- Mission 状态可持久化，刷新页面后不丢失。
- Adapter Registry 有最小协议和至少 Codex/Swarm/Terminal 三类 adapter stub。
- 任务派发不再只依赖 Conductor fallback，而是输出结构化 dispatch plan。

### v0.3 应达成

- Codex、Trae CN、Chrome、Finder、Memory 至少有可审计 adapter。
- 用户可在调度台看到完整任务生命周期。
- 高风险动作有确认流。
- 验收面板能显示测试、浏览器验证、文件变更和证据。

## 7. 非目标与风险

| 风险          | 说明                                       | 约束                                         |
| ------------- | ------------------------------------------ | -------------------------------------------- |
| 黑箱自动化    | 用户不知道 Agent 在做什么                  | 必须有 visible trace 和 evidence             |
| UI 复杂度回潮 | 又变成多个入口并列                         | Dispatcher 是主入口，其他页面降级为详情/高级 |
| 误动本地环境  | Chrome/Finder/Terminal 有风险              | 需要 Adapter risk policy                     |
| Provider 混淆 | Hermes 官方 OAuth 与 Codex LinkAI 边界混淆 | 文档和配置必须区分 Hermes 与 Codex           |
| 项目误报      | 动态扫描把普通目录当项目                   | v0.2 增加评分、隐藏、收藏                    |

## 8. 本轮自审计

- [x] 覆盖用户的核心需求：唯一入口、动态项目、任务派发、过程可见。
- [x] 明确 keep / extend / downgrade / replace / discard。
- [x] 明确不展示原始 chain-of-thought。
- [x] 明确 Codex 仍可保持 LinkAI 代理，不与 Hermes Provider 混淆。
- [x] 明确 v0.1/v0.2/v0.3 成功标准。
