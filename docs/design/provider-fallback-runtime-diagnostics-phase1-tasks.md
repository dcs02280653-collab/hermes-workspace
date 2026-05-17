# Provider / Fallback / Runtime 诊断页 — Phase 1 任务清单

**上游输入**: `/Users/songsong/Documents/Projects/hermes-workspace/docs/design/provider-fallback-runtime-diagnostics-min-spec.md`  
**目标**: 只实现最小可用诊断层，不重构现有 provider 架构，不复制 Hermes doctor。  
**状态**: Implemented / Phase 1 已完成  
**实现提交**: `a87c73e9 feat(settings): add provider runtime diagnostics`  
**远端分支**: `origin/codex/hermes-workspace-cn-stable`

## 完成证据（2026-05-17）

- 后端聚合接口：`/api/provider-runtime-diagnostics`
- Settings 入口：`src/screens/settings/providers-screen.tsx`
- 前端诊断 helper：`src/screens/settings/provider-runtime-diagnostics.ts`
- API 行为测试：`src/routes/api/-provider-runtime-diagnostics.test.ts`
- 前端摘要/文案映射测试：`src/screens/settings/provider-runtime-diagnostics.test.ts`
- 浏览器 smoke 证据：`verification/provider-runtime-diagnostics/providers-screen-diagnostics.png`
- 已验证：ESLint 定向通过、Vitest 定向通过、`scripts/hermes_plan_artifact_guard.py check` 通过、真实 Providers 页可见诊断区并可展开 Advanced details。

---

## 一、Phase 1 一句话目标

在现有 Settings 壳层内，新增一个**最小可用诊断区**，让用户无需打开终端，就能回答三个问题：

1. 现在是否连上了 gateway / dashboard
2. 当前实际生效的 provider / model / endpoint 是什么
3. fallback / 本地端点是否明显有问题

---

## 二、范围

### In scope

- 新增一个聚合诊断接口
- 在现有 Settings 内新增诊断 section / tab
- 展示四个总览状态
- 展示当前实际生效配置
- 展示 fallback 与本地端点探测结果
- 支持重新检测 / 跳到设置 / 复制摘要

### Out of scope

- 不重写 Hermes runtime resolver
- 不实现完整 doctor 克隆
- 不做消息级自动路由分析
- 不覆盖所有 provider 特殊分支
- 不改现有 onboarding 主流程

---

## 三、任务拆分

## Task 1 — 定义诊断数据 contract

**目标**: 明确前后端共享的最小字段，避免 UI 先行发明第二套真相源。

**建议文件**:
- `/Users/songsong/Documents/Projects/hermes-workspace/src/lib/` 下新增类型文件，或放入现有 settings / connection 相关类型文件

**产出**:
- `gateway`
- `dashboard`
- `active.provider`
- `active.model`
- `active.base_url`
- `active.source`
- `fallback.configured`
- `fallback.provider`
- `fallback.model`
- `fallback.base_url`
- `fallback.warning`
- `local_endpoint.detected`
- `local_endpoint.reachable`
- `local_endpoint.models_count`
- `local_endpoint.error`
- `summary.status`
- `summary.message`

**验收**:
- 类型字段与最小需求草案一致
- 明确哪些字段是“聚合结果”，哪些字段是“原始配置投影”

**完成状态**: ✅ 已完成。前后端共享的最小 contract 已落在 API route 与前端 helper 类型中。

---

## Task 2 — 实现后端聚合接口

**目标**: 提供单一只读 API，聚合连接、当前生效 provider、fallback、本地端点状态。

**建议路径**:
- `/Users/songsong/Documents/Projects/hermes-workspace/src/routes/api/` 下新增 API 路由

**行为要求**:
- 只读
- 超时安全
- 单次请求返回完整诊断摘要
- 失败时返回可解释错误，而不是抛裸异常

**最小逻辑**:
1. 读取当前 connection settings
2. 探测 gateway / dashboard 可达性
3. 从当前 config / provider 列表中提取 active provider/model/base URL
4. 提取 fallback_model（若存在）
5. 若 active 指向本地 endpoint，则尝试最小可达性探测
6. 生成 summary.message

**验收**:
- 本地开发环境可返回 JSON
- gateway 不可达时仍返回结构化失败结果
- 不引入第二套 provider 解释规则

**完成状态**: ✅ 已完成。新增 API 测试覆盖 hosted provider、gateway unavailable、custom provider row、本地 endpoint reachable/unreachable、fallback incomplete、refresh discovery。

---

## Task 3 — 在 Settings 内增加诊断入口

**目标**: 让诊断页贴着现有修复入口出现，不新增独立复杂页面。

**候选位置**:
- `/Users/songsong/Documents/Projects/hermes-workspace/src/routes/settings/index.tsx`
- 或 `/Users/songsong/Documents/Projects/hermes-workspace/src/screens/settings/providers-screen.tsx`

**建议实现**:
- 在现有 settings shell 中新增 `Connection & Runtime Diagnostics`
- 保持与 Connection / Model & Provider / API Keys 相邻

**验收**:
- 桌面与移动端都能访问
- 不破坏现有 settings shell / navigation parity

**完成状态**: ✅ 已完成。诊断区挂在现有 Providers settings tab 内；浏览器 smoke 证明 Settings shell 仍可见。

---

## Task 4 — 实现首屏总览卡

**目标**: 首屏一眼回答“能不能用”。

**四张卡**:
1. Workspace → Gateway
2. Active Provider
3. Effective Model / Endpoint
4. Fallback

**每张卡要求**:
- 状态色
- 简短文案
- 不显示 raw JSON

**验收**:
- 首屏不需要展开 advanced 就能理解大部分常见问题
- 移动端不拥挤

**完成状态**: ✅ 已完成。首屏展示 Gateway、Active Provider、Effective Model / Endpoint、Fallback 四张总览卡。

---

## Task 5 — 实现“当前实际生效配置”区块

**目标**: 回答“现在到底在用什么”。

**展示字段**:
- provider
- model
- effective base URL
- source of truth
- 当前 gateway / dashboard URL

**文案要求**:
- 使用用户语言
- 明确指出来源冲突，例如：
  - 当前使用的是 custom provider 行
  - 当前使用的是 runtime override

**验收**:
- 用户无需理解 `custom_providers` 内部结构也能读懂

**完成状态**: ✅ 已完成。当前实际生效配置区展示 provider、model、effective base URL、配置来源、连接来源。

---

## Task 6 — 实现 fallback / 本地端点区块

**目标**: 解释“为什么没走本地”或“fallback 是否明显错配”。

**本地端点区**:
- 仅当 active/base_url 看起来是本地 endpoint 时显示
- 展示 reachable / refused / timeout / invalid URL
- 可选展示模型数

**fallback 区**:
- 展示是否配置
- provider / model / base URL
- 生成最小 warning

**最小 warning 规则**:
- fallback 缺 provider 或 model
- fallback 与主 provider/model 完全重复
- fallback base URL 明显为空但 provider 看起来是本地 provider（可选）

**验收**:
- 主要错配能被标黄或标红
- 不强求 Phase 1 覆盖全部复杂规则

**完成状态**: ✅ 已完成。API 与 UI 覆盖 fallback warning、本地 endpoint reachable/unreachable 与模型数。

---

## Task 7 — 实现首层动作

**动作**:
- `重新检测`
- `打开连接设置`
- `打开 Provider 设置`
- `复制诊断摘要`

**要求**:
- 不刷新整页
- 复制内容简短，适合 issue / 聊天排障
- 跳转应落到现有 settings 对应 section，而不是只给文字提示

**验收**:
- 用户不必复制命令到终端作为主路径

**完成状态**: ✅ 已完成。首层提供重新检测、打开相关设置、复制诊断摘要；浏览器 smoke 验证重新检测后状态保持正常。

---

## Task 8 — 实现 Advanced details（折叠）

**目标**: 收纳低频技术细节，不污染主路径。

**内容**:
- 原始探测错误
- capability / health 原始结果
- source-of-truth 细节
- 建议终端命令（仅 fallback）

**验收**:
- 默认折叠
- 不影响首层可读性

**完成状态**: ✅ 已完成。Advanced details 默认折叠，浏览器 smoke 验证可展开并显示 Gateway latency 与本地 provider 探测。

---

## Task 9 — 行为回归测试

**目标**: 避免这次功能又变成纯 UI 存在性测试。

**至少覆盖**:
1. gateway 正常 / 异常 两条路径
2. active provider 从 custom provider 行读取
3. fallback 有 / 无 / 缺字段
4. 本地 endpoint reachable / unreachable
5. 复制摘要逻辑

**建议位置**:
- `/Users/songsong/Documents/Projects/hermes-workspace/src/routes/api/` 相关测试
- settings screen / section 的组件测试

**验收**:
- 测试验证行为，不只是文案存在

**完成状态**: ✅ 已完成。API 测试覆盖主要状态机；前端 helper 测试覆盖复制摘要、状态色、来源文案与缺省字段。

---

## 四、实施顺序

### Step 1
Task 1 + Task 2  
先稳定 contract 和 API 聚合结果。

### Step 2
Task 3 + Task 4 + Task 5  
先让用户看到总览和当前实际生效配置。

### Step 3
Task 6 + Task 7  
补 fallback / 本地端点与可操作动作。

### Step 4
Task 8 + Task 9  
最后再补 advanced 和行为回归。

---

## 五、Phase 1 验收标准

Phase 1 完成后，用户应能在 Settings 内直接完成以下闭环：

- 看见当前是否连接正常
- 看见当前实际生效 provider/model/endpoint
- 看见 fallback 是否存在明显错配
- 看见本地端点是否可达
- 重新检测
- 跳到对应设置位置修复
- 复制一段简短摘要给别人排障

如果还需要用户先去终端执行命令，说明主路径设计失败。

---

## 六、主要风险与约束

### 风险 1
前端开始重写 Hermes 的 provider 解释逻辑。

**约束**: Phase 1 只能做聚合与解释，不可变成第二套 resolver。

### 风险 2
诊断区块变成原始 JSON dump。

**约束**: 首屏只给用户语言；技术细节全部折叠。

### 风险 3
新增独立页面，导致用户找不到修复入口。

**约束**: 必须贴着 Settings / Connection / Provider。

### 风险 4
只有 UI，无行为测试。

**约束**: Phase 1 必须至少补最小行为回归。

---

## 七、下一步（超出 Phase 1）

只有在 Phase 1 被证明有用之后，才考虑：

- provider 特殊路径扩展
- capability matrix
- 更细的 source-of-truth 冲突解释
- 导出完整诊断包
- 与 onboarding 进一步联动

当前不提前做。
