# Provider / Fallback / Runtime 诊断页最小需求草案

**项目**: Hermes Workspace  
**状态**: Implemented / Phase 1 已完成  
**日期**: 2026-05-17

## 实现备注（2026-05-17）

Phase 1 已按“贴着现有 Settings / Providers 壳层增强”的原则落地，提交为：

- `a87c73e9 feat(settings): add provider runtime diagnostics`
- 远端分支：`origin/codex/hermes-workspace-cn-stable`

已验证：

- `/api/provider-runtime-diagnostics` 返回结构化诊断 JSON
- `/settings/providers` 中可见 `Connection & Runtime Diagnostics`
- 浏览器 smoke 证明 Settings shell、诊断总览、Advanced details、重新检测动作可用
- 定向 ESLint / Vitest / `scripts/hermes_plan_artifact_guard.py check` 均通过

---

## 1. 目标

为当前 Hermes Workspace 增加一个**最小但真实有用**的诊断视图，帮助用户快速判断：

- Workspace 当前连的是哪个 Hermes Agent / gateway
- 当前生效的 provider / model / base URL 是什么
- fallback 是否存在、是否可能生效
- 本地端点（Ollama / LM Studio / OpenAI-compatible local）是否可达
- 当前故障属于：连接问题、配置问题、provider 问题，还是本地端点问题

这不是新的复杂控制台，而是对现有 Settings / Connection / Provider 体系的**显式状态增强**。

---

## 2. UX 审查结论（先于实现）

### 用户主任务

> **我想知道现在为什么连不上 / 为什么没用到我以为的 provider / 为什么聊天失败。**

### 高频动作（必须首层可见）

1. 看当前连接是否正常
2. 看当前实际生效的 provider / model / endpoint
3. 一键重新检测
4. 直接跳到对应设置位置修复

### 低频/技术/诊断细节（下沉到 inspector / advanced）

- 原始 base URL
- 配置来源（default / env / override / custom_providers）
- fallback 原始字段
- 探测错误详情
- header / capability / health probe 原始返回

### 明确禁止的坏体验

- 不要把“复制命令去终端执行”作为主路径
- 不要要求用户先理解 `custom_providers` / `fallback_model` / `API_SERVER_HOST` 才能判断问题
- 不要新增一个脱离 Settings shell 的独立复杂页面

### 优先产品动作，不优先命令行

优先提供：

- 重新检测
- 打开对应设置区
- 高亮错误字段
- 复制诊断摘要

终端命令只作为 Advanced fallback 展示。

---

## 3. 放置位置（最小改动）

### 推荐方案

在现有 Settings 体系内新增一个一级 section / tab：

- **Connection & Runtime Diagnostics**

不要新建独立顶级路由；应挂在现有：

- `/Users/songsong/Documents/Projects/hermes-workspace/src/routes/settings/index.tsx`
- 或 `/Users/songsong/Documents/Projects/hermes-workspace/src/screens/settings/providers-screen.tsx`

### 原因

当前用户已经会去：

- Connection
- Provider
- Model & Provider

诊断页应与修复入口相邻，而不是分散到另一个陌生页面。

---

## 4. 信息结构

诊断页分为 4 个区块，按“先判断能不能用，再判断为什么”排序。

### A. 总览卡（首屏）

展示 4 个状态 pill / cards：

1. **Workspace → Gateway**
   - 在线 / 失败 / 超时
2. **Active Provider**
   - 当前 provider 名称
3. **Effective Model / Endpoint**
   - 当前 model + base URL 简写
4. **Fallback**
   - 已配置 / 未配置 / 配置异常

并提供两个首层按钮：

- `重新检测`
- `跳到相关设置`

---

### B. 当前实际生效配置

目标：回答“系统现在到底在用什么”。

字段：

- Active provider
- Active model
- Effective base URL
- Source of truth
  - default
  - env
  - runtime override
  - custom provider row
- 当前 dashboard / gateway URL

要求：

- 这一块必须是**用户语言**，不是内部字段 dump
- 如存在来源歧义，UI 文案应明确：
  - “当前使用的是 custom provider 行，不是顶部 Base URL”
  - “当前使用的是 runtime override，不是默认值”

---

### C. 本地端点与 fallback 诊断

目标：回答“为什么没走本地”或“fallback 是否配置错”。

#### 本地端点区

若当前 provider/base_url 指向本地端点：

- 探测本地端点是否可达
- 展示探测结果：
  - reachable
  - refused
  - timeout
  - invalid URL
- 如可达，可选展示：
  - 是否返回模型列表
  - 模型数

#### fallback 区

展示：

- 是否配置 fallback
- fallback provider
- fallback model
- fallback base URL（如有）
- 是否与主 provider / 主 model 冲突或高度可疑

最小规则提示：

- 主 provider 与 fallback 完全相同 → 黄色警告
- fallback 缺 provider 或 model → 红色警告
- 本地 primary + 云 fallback / 云 primary + 本地 fallback → 正常说明

---

### D. 诊断细节（折叠的 Advanced）

默认折叠。

内容可包括：

- 原始 health probe 结果
- dashboard / gateway capability 探测结果
- provider catalog / configured provider 列表
- 原始配置来源说明
- 建议终端命令（仅高级备用）

---

## 5. 交互原则

### 必须有的首层动作

1. `重新检测`
   - 重新请求诊断 API
   - 不刷新整页

2. `打开连接设置`
   - 定位到 Connection section

3. `打开 Provider 设置`
   - 定位到 Model & Provider / API Keys / custom providers

4. `复制诊断摘要`
   - 复制简短文本，方便发 issue 或聊天排障

### 不应放首层的动作

- 展开所有原始 JSON
- 复制长命令
- 修改隐藏实验字段

---

## 6. 桌面 / 移动端布局

### 桌面

推荐二层结构：

- 上方：4 个状态总览卡
- 下方：列表式诊断区块
- 右侧或区块内折叠：Advanced details

### 移动端

推荐单列：

- 总览卡横向滚动或 2x2
- 每个诊断区为卡片
- Advanced details 使用折叠面板

### Shell 要求

必须保留现有 settings shell；这是设置工作流的一部分，不是 fullscreen 工具页。

---

## 7. 数据需求（最小集）

最小实现建议只需要一个聚合接口，例如：

- `GET /api/provider-runtime-diagnostics`

返回最小字段：

```json
{
  "gateway": {
    "url": "http://127.0.0.1:8645",
    "ok": true,
    "latency_ms": 32
  },
  "dashboard": {
    "url": "http://127.0.0.1:9119",
    "ok": true
  },
  "active": {
    "provider": "ollama",
    "model": "qwen3.5:32b",
    "base_url": "http://127.0.0.1:11434/v1",
    "source": "custom_provider_row"
  },
  "fallback": {
    "configured": true,
    "provider": "openrouter",
    "model": "anthropic/claude-sonnet-4.5",
    "base_url": null,
    "warning": null
  },
  "local_endpoint": {
    "detected": true,
    "reachable": true,
    "models_count": 8,
    "error": null
  },
  "summary": {
    "status": "ok",
    "message": "Connected to gateway; local endpoint reachable; fallback configured."
  }
}
```

### 非目标

- 这里不要求实现完整 `doctor` clone
- 不要求一次性覆盖所有 provider 特殊逻辑
- 不要求重建 Hermes 后端 resolver

---

## 8. 错误文案要求

错误文案要回答：

1. 现在哪里坏了
2. 这通常意味着什么
3. 下一步去哪改

示例：

- **连接失败**：无法访问 Gateway。通常是 `HERMES_API_URL` 不可达，或 Hermes Agent 未启动。请先检查连接设置。
- **本地端点不可达**：当前配置指向本地模型端点，但该地址未响应。请检查 Ollama / LM Studio 是否已启动。
- **Fallback 配置不完整**：已填写 fallback，但缺少 provider 或 model。请在 Model & Provider 中补全。
- **当前生效来源非你以为的配置**：当前使用的是 custom provider 行，而不是顶部 Base URL。

---

## 9. 验收标准

### 功能验收

- 用户能在一个视图里看见：
  - 当前连接状态
  - 当前生效 provider/model/base URL
  - fallback 是否存在
  - 本地端点是否可达
- 用户可以直接从诊断页跳到对应设置区修复
- 用户无需先打开浏览器 devtools 或终端，就能理解多数常见问题

### UX 验收

- 首屏不出现长 JSON / 长命令
- 高频状态与动作首层可见
- 高级细节折叠
- 移动端仍可读且不挤爆

### 架构验收

- 不引入第二套 provider 真相源
- 不在前端重写 Hermes 的完整 runtime resolver
- 只做状态聚合与解释，不做架构分叉

---

## 10. 推荐实施顺序

### Phase 1 — 只做最小可用

- 新增聚合诊断接口
- 新增 Settings 内诊断 section
- 展示总览卡 + 当前生效配置 + fallback / local endpoint 结果
- 支持重新检测 / 跳转设置 / 复制摘要

### Phase 2 — 增强解释性

- 增加 source-of-truth 冲突解释
- 增加 capability / health 细分提示
- 增加更精准的错误建议

### Phase 3 — 如有必要再扩展

- 支持更多 provider 特殊路径
- 支持 capability matrix
- 支持导出更详细诊断包

---

## 11. 最终取舍

这份草案的目标不是“再造一个 Hermes doctor”，而是：

> **在 Workspace 现有 Settings shell 内，给用户一个最短路径的状态解释层。**

重点是：

- 让用户知道现在实际在用什么
- 让用户知道哪里坏了
- 让用户知道下一步去哪改

而不是把所有底层实现细节暴露给用户。
