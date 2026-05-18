# Hermes Dispatcher 精简使用说明

更新时间：2026-05-18
状态：M7 默认入口说明

## 1. 什么时候用 Dispatcher

把 `/dispatcher` 当作 Hermes Workspace 的日常第一入口：

1. 左侧选择真实项目。
2. 中间输入任务目标。
3. Hermes 生成 Mission，拆分并派发到 Swarm/Codex/Terminal/Browser/Finder/Memory/Trae CN 等 adapter。
4. 右侧查看最近 Mission、adapter health、risk/evidence 摘要。

Chat、Conductor、Swarm、Memory、Settings 仍保留，但作为高级入口或详情入口，不要求用户先理解它们。

## 2. 当前能做什么

| 能力 | 当前 M7 行为 | 风险边界 |
| --- | --- | --- |
| 项目列表 | 动态发现、固定、隐藏误报 | 不写项目文件 |
| Mission | 自动保存 summary/events/runs/evidence，刷新可恢复 | 不保存 secret/token/cookie |
| Swarm | 通过现有 conductor-spawn bridge 派发/轮询 | 外发/权限动作仍需确认 |
| Codex | 生成 goal draft | 不自动执行；不修改 `~/.codex/config.toml` |
| Terminal | 只读项目路径/git status 检查 | 删除/发布/git push 禁止自动执行 |
| Browser | 生成授权边界 run/evidence | CAPTCHA/MFA/提交/删除/购买需用户手动确认 |
| Finder | 定位项目目录 | 移动/删除需确认 |
| Memory | 生成检索摘要 draft | durable lesson 仍由 Engram 协议保存 |
| Trae CN | 生成 handoff draft | 外发前必须 secret-safe review |

## 3. 推荐日常流程

1. 打开 Hermes Workspace（根路径 `/` 会进入 `/dispatcher`）。
2. 在左侧确认项目是否正确；误报项目用“隐藏误报”。
3. 输入任务，例如“排查登录失效根因，扫描影响面，修复并验证”。
4. 观察 Agent Activity：
   - Swarm：实际编排/派发。
   - Codex：可执行 goal 草案。
   - Terminal：只读验证证据。
   - Browser/Finder/Memory/Trae CN：边界内待执行或已准备的 evidence。
5. 如果任务中断，回到右侧“最近 Missions”恢复。

## 4. 不要误解的地方

- Dispatcher 不是替代 Codex；它是上层调度台。
- Codex 仍按用户原有配置运行；当前不会修改 Codex 的 LinkAI 代理配置。
- 右侧不是黑箱思考链，而是可审计执行轨迹和证据摘要。
- 高风险动作不会因为出现在 adapter 列表里就自动执行。

## 5. M7 自审计

- [x] 根路径 `/` 默认进入 `/dispatcher`。
- [x] 旧 Chat/Conductor/Swarm/Settings 等入口仍保留。
- [x] 用户说明明确第一入口、adapter 边界和风险门禁。
- [x] Codex LinkAI 配置边界被明确记录。
