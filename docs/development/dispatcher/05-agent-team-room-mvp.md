# Agent Team Room MVP 设计

更新时间：2026-05-18  
状态：R1-R4 MVP 已接入：Room 可见、Human note/decision、Reviewer/QA objection gate、Kanban/Cron 引用均写回 Mission record

## 1. 背景判断

当前 Dispatcher / Kanban 已经覆盖“执行控制面”：Mission、Run、Evidence、Adapter Registry、Risk Gate、Approval。它适合让任务被创建、派发、执行、记录、审批和恢复。

但它还不是“协作房间”。真正的 Agent Team Room 需要让用户看到：不同角色如何围绕同一任务发言、质疑、补证据、收敛，并在风险动作前交给人类拍板。

因此下一阶段不要先增加更多 worker，也不要把 CUA/GUI 点击变成核心，而是在现有 Mission/Run/Evidence 之上增加一个轻量 room projection。

## 2. 一句话目标

把一个 Dispatcher Mission 投影成一个可审计的 Agent Team Room：

```text
Mission = 可执行任务账本
Room = 围绕该 Mission 的协作过程视图
Kanban = 跨 worker 的持久化执行队列
```

Room 不替代 Mission/Kanban；Room 让 Mission 的协作过程变得可见、可追问、可收敛。

## 3. MVP 范围

### 做

- 在 Mission detail 中增加 Room 视图。
- 展示角色 roster：Coordinator / Researcher / Builder / Reviewer / QA / Human。
- 展示 room transcript：谁在什么时候说了什么、引用了哪些 evidence/run/task。
- 展示 floor control：当前谁应该发言、谁被等待、谁负责收敛。
- 展示 disagreement / review notes：Reviewer/QA 的质疑必须可见。
- 将 approval gate 映射成人类发言/决策事件。
- 将最终结论压缩为 decision summary，写回 Mission evidence。

### 不做

- 不新建 10 个常驻 worker。
- 不把 HiClaw/Matrix/AutoGen 直接引入 runtime。
- 不改变当前 Mission/Run/Evidence 存储主干。
- 不让 Agent 自动执行高风险动作。
- 不把 GUI/CUA 点击作为协作核心。

## 4. 现有模型映射

| Room 概念 | 当前基础 | MVP 做法 |
| --- | --- | --- |
| Room | Dispatcher Mission | 一个 Mission 对应一个 Room projection |
| Message | Mission Event / Run summary | 先从 event/run/evidence 生成 transcript item |
| Speaker | Adapter / Worker / Human | 由 run.adapter、event.source、approval decision 推断 |
| Evidence reference | DispatcherMissionEvidence | message 可引用 evidence id / uri |
| Floor control | Mission status + active run | 新增轻量 projection 字段，不先改 worker runtime |
| Human gate | ApprovalRequest / approval evidence | 显示为 Human decision message |
| Final decision | Evidence kind `decision` | 生成/保存 room decision summary |

## 5. 最小数据投影

MVP 可以先不新增持久化表，只增加 projection 层：

```ts
type AgentRoomProjection = {
  missionId: string
  title: string
  status: DispatcherMissionStatus
  roster: Array<RoomParticipant>
  floor: RoomFloorState
  transcript: Array<RoomMessage>
  openQuestions: Array<RoomOpenQuestion>
  decisions: Array<RoomDecision>
}

type RoomParticipant = {
  id: 'coordinator' | 'researcher' | 'builder' | 'reviewer' | 'qa' | 'human' | string
  label: string
  role: string
  source: 'worker' | 'adapter' | 'human' | 'system'
  status: 'idle' | 'speaking' | 'waiting' | 'blocked' | 'done'
}

type RoomMessage = {
  id: string
  at: string
  speakerId: string
  kind: 'proposal' | 'evidence' | 'question' | 'objection' | 'approval' | 'decision' | 'status'
  text: string
  refs: Array<{ kind: 'run' | 'evidence' | 'task' | 'file'; id?: string; uri?: string }>
}

type RoomFloorState = {
  currentSpeakerId?: string
  waitingFor?: 'human' | 'adapter' | 'worker' | 'review' | 'qa'
  nextSuggestedAction: string
}
```

持久化策略：

1. 第一阶段只读投影：从 Mission record 生成 Room projection。✅
2. 第二阶段允许用户添加 Human note / decision，这些仍写回 Mission event/evidence。✅
3. 第三阶段再考虑独立 room transcript 存储，前提是 projection 不够用。

## 6. UI 布局建议

保持 Dispatcher 作为唯一入口，不新增顶层页面。

```text
/dispatcher
├─ 左侧：Project / Mission 列表
├─ 中间：Mission input + Agent Team Room transcript
└─ 右侧：Evidence board + Approval / Adapter health / Next action
```

Room 视图默认展示：

1. 当前任务目标。
2. 当前角色状态。
3. 最新 5-10 条 transcript。
4. 当前等待项 / 人类闸门。
5. 证据引用和最终决策。

低频调试细节仍下沉到 Mission Inspector / Adapter Health。

## 7. 角色协议

| 角色 | 职责 | 不做 |
| --- | --- | --- |
| Coordinator | 拆任务、控节奏、收敛结论、决定下一发言者 | 不直接写代码 |
| Researcher | 外部资料、链接、源码、证据 trail | 不替代沉淀层 |
| Builder | 最小实现、草稿、文件/代码改动 | 不扩大范围 |
| Reviewer | 质疑方案、检查风险、要求补证据 | 不做最终验收 |
| QA | 真实行为验证、API/浏览器/命令证据 | 不凭日志宣称完成 |
| Human | 批准、否决、改方向、接管 | 不需要看所有底层日志 |

## 8. Floor control MVP

第一版不做复杂自动发言调度，只做可解释的规则：

1. Mission 新建后，Coordinator 先发言，给出计划和所需角色。
2. 需要外部资料时，Researcher 进入 speaking/waiting。
3. 需要实现时，Builder speaking。
4. Builder 完成后，Reviewer speaking。
5. Reviewer 通过后，QA speaking。
6. 高风险动作或分歧未解决时，Human waiting。
7. Human 批准/否决后，Coordinator 负责收敛下一步。

这比“模型随机选择下一个发言者”更可控，也更符合当前 Hermes control-plane doctrine。

## 9. 与 Kanban 的关系

Kanban 仍负责任务生命周期：triage / ready / todo / running / blocked / done。

Room 只显示和解释：

- 为什么创建这些 child tasks；
- 哪个角色正在处理；
- 哪些 evidence 支撑当前状态；
- 哪个 blocker 需要人类或 reviewer 解决；
- 最终为什么认为任务完成。

如果后续接入 Hermes Kanban worker lanes，Room message 应引用 Kanban task id，而不是复制完整日志。

## 10. 验收标准

MVP 完成前不能宣称“Agent Team Room 已实现”，除非满足：

- 一个真实 Mission 能生成 Room projection。
- 至少 4 类 speaker 可区分：Coordinator / Builder or Adapter / Reviewer or QA / Human。
- Transcript 每条 message 至少能追溯到 event/run/evidence 或 human note。
- Approval decision 能作为 Human message 出现。
- Evidence board 能从 message 反查 evidence id / uri。
- 没有新增高风险自动执行路径。
- 刷新页面后 Room 可从 Mission record 恢复。

建议验证：

```bash
pnpm exec vitest run src/server/dispatcher-missions.test.ts src/routes/api/-dispatcher-missions.test.ts
pnpm exec vitest run src/server/dispatcher/adapters/mvp-runs.test.ts src/server/dispatcher/adapters/extended-runs.test.ts
python3 scripts/hermes_plan_artifact_guard.py
```

涉及 UI 后再追加 Dispatcher browser smoke；本 proposal-only 文档不要求 build。

## 11. 分阶段落地

### R0：设计锚点（本文档）

- 明确 Room 是 Mission projection，不是新控制面。
- 明确 GUI/CUA 是边缘能力，不是核心。

### R1：只读 Room projection

- [x] 新增 projection helper：`src/server/dispatcher-room.ts`，将 Mission record 投影为 `AgentRoomProjection`。
- [x] 新增单元测试：`src/server/dispatcher-room.test.ts`，覆盖 roster / transcript / floor / openQuestions / decisions。
- [x] Mission detail API 返回 `room` projection：`/api/dispatcher-missions/$missionId` 可从同一 Mission record 恢复 Room。
- [x] 前端 response 类型允许读取 `room`。
- [x] 右侧 Inspector 接入 Team Room 面板：显示 roster、transcript、floor、open questions、decisions 摘要。
- [x] 不新增独立 Room 存储；Room 写动作仍落在 Mission event/evidence/run 主干。

### R2：Human note / decision

- [x] 允许用户在 Room 中添加 note、approval rationale、decision。
- [x] 写回 Mission events/evidence。
- [x] 刷新后从 Mission record 重新投影 Room。

### R3：Review / QA objection loop

- [x] Reviewer/QA 的 objection、requested evidence、resolution 结构化为 blocked run + evidence。
- [x] 未解决 objection 时，Mission 不允许标记 done。
- [x] Human resolution 可把 objection run 标记 done 并写入 decision evidence。

### R4：Kanban task 引用

- [x] Room message 引用 Hermes Kanban task id / run id。
- 仍由 Kanban 管生命周期，Room 管协作可见性。
- [x] Cron schedule draft 作为 Automation adapter blocked run + schedule evidence 写回 Mission，真正创建仍需审批/高级自动化流。

## 12. Keep / Absorb / Downgrade / Reject

- **Keep**：Dispatcher Mission/Run/Evidence、Risk Gate、Kanban lifecycle。
- **Absorb**：共享房间、角色边界、floor control、visible disagreement、human gate。
- **Downgrade**：CUA/GUI 点击、纯队列式“多 Agent = 并发执行”。
- **Reject**：新增一套独立于 Dispatcher/Kanban 的平行 agent brain/control plane。
