# WeChatX + Hermes Agent 架构：薄协调器 + 专职 Agent

**决策日期**: 2026-05-15  
**决策依据**: WeChatX runtime 验证 + agency-agents-zh 筛选 + 重叠审计  
**Engram topic**: `workflow/wechatx-agent-architecture`, `workflow/wechatx-splitting-strategy`

---

## 架构原则

```
薄协调器 + 可独立专职 Agent + 能力卡展示层
```

- 共享策略层（router、approval、visible-context、stability-gate）不拆
- 只把有明确重用价值和独立状态边界的 knowledge / project-codex 做成可替换专职模块
- 不拆散 WeChatX — 现有结构已经是合理的 coordinator 形态

---

## Agent 资产总览

### 一、可调用能力型（已稳定运行）

| Agent | 位置 | 运行证据 | Hermes WS 接入方式 |
|---|---|---|---|
| router | WeChatX/Hermes coordinator | 421 runs, ok | 能力卡 + API 调用 |
| knowledge | WeChatX/Hermes coordinator | 77 runs, ok | 能力卡 + 未来可独立 worker |
| project-codex | WeChatX/Hermes coordinator | 306 runs, ok | 能力卡 + SDD 桥接 |
| general | WeChatX/Hermes coordinator | 2 runs, ok | 兜底；暂不动 |

### 二、受控 SDD 型（需 approval packet）

| Agent | 位置 | 运行证据 | Hermes WS 接入方式 |
|---|---|---|---|
| sdd-explore | ~/.codex/agents/sdd-explore.toml | P58 live pilot ✓ | 受控 invocation |
| sdd-propose | ~/.codex/agents/sdd-propose.toml | 未 live | 受控 invocation |
| sdd-spec | ~/.codex/agents/sdd-spec.toml | 未 live | 受控 invocation |
| sdd-design | ~/.codex/agents/sdd-design.toml | 未 live | 受控 invocation |
| sdd-tasks | ~/.codex/agents/sdd-tasks.toml | 未 live | 受控 invocation |
| sdd-apply | ~/.codex/agents/sdd-apply.toml | 未 live | 受控 invocation |
| sdd-verify | ~/.codex/agents/sdd-verify.toml | 未 live | 受控 invocation |
| sdd-archive | ~/.codex/agents/sdd-archive.toml | 未 live | 受控 invocation |

### 三、待补齐 Swarm 角色型

| Agent | 位置 | 当前状态 | 补齐条件 |
|---|---|---|---|
| orchestrator | swarm.yaml | 无 profile | profile + wrapper + runtime |
| builder | swarm.yaml | 无 profile | profile + wrapper + runtime |
| reviewer | swarm.yaml | 无 profile | profile + wrapper + runtime |
| qa | swarm.yaml | 无 profile | profile + wrapper + runtime |
| researcher | swarm.yaml | profile ✓, wrapper ✗, pid ✗ | wrapper + runtime |
| ops-watch | swarm.yaml | 无 profile | profile + wrapper + runtime |
| maintainer | swarm.yaml | 无 profile | profile + wrapper + runtime |
| strategist | swarm.yaml | 无 profile | profile + wrapper + runtime |
| inbox-triage | swarm.yaml | 无 profile | profile + wrapper + runtime |
| km-agent | swarm.yaml | 无 profile | profile + wrapper + runtime |

---

## 核心能力卡（可展示/可调用）

| 能力卡 | 背后 Agent | 用途 |
|---|---|---|
| 影响面扫描 | project-codex + knowledge | 重构/工具引入/架构变更前 |
| 链接真实性分析 | knowledge | 微信/公众号/知乎/小红书链接 |
| 知识库沉淀 | knowledge | 原始资料 → Research KB |
| Codex 项目执行 | project-codex | 项目分析/计划/执行 |
| Trae 深度诊断 | project-codex | Codex 连续失败时升级 |
| 高风险审批 | router | push/群发/密钥/权限 |
| 长期稳定门禁 | router | 上线前自审计 |

---

## 不做的事

- ✗ 不把 WeChatX coordinator 拆散 — 共享策略层必须保持集中
- ✗ 不把 10 个 Swarm 角色一次性补齐 — 成熟一个接入一个
- ✗ 不把 agency-agents-zh 215 个角色全量安装 — 已精选 6 个核心/候选
