# Hermes Workspace Desktop Shell MVP

## Goal
把现有 Hermes Workspace Electron 壳做成低摩擦桌面入口：一键打开、后台常驻、健康可视、一键恢复、少复制命令。

## Scope
### In
- Electron 桌面入口增强
- 托盘 / 后台常驻
- 运行态监督与自愈
- 高频动作入口收口
- 今日上下文聚合
- 稳定性门禁与自审计

### Out
- OpenHuman 克隆
- Tauri / Rust 重写
- mascot / 语音 / 大量 OAuth
- 新独立桌面项目

## Baseline observed
- `electron/main.cjs` 已负责主窗口创建、生产环境本地 server 启动、Hermes backend 拉起、更新检查。
- `electron/preload.cjs` 已暴露 bootstrap / update API。
- `src/components/connection-startup-screen.tsx` 已有自动连接 / 自动启动网关的引导逻辑。
- `src/components/workspace-shell.tsx` 已是持续 shell，适合作为桌面主界面承载层。

## Phases
### T0 — Freeze scope and baseline
- 固化“做 / 不做”
- 记录当前桌面入口行为
- 明确验收标准与失败态

### T1 — Desktop entry wrap-up
- 启动后自动回到正确入口
- tray / 菜单栏常驻
- 关闭窗口不等于退出
- 一键回主界面 / `/swarm` / 日志

### T2 — Runtime supervision and self-healing
- 显示 Workspace UI / gateway / dashboard 健康状态
- 一键重启坏掉的组件
- 错误态明确到组件级

### T3 — Low-friction actions
- 把高频动作做成按钮 / 命令
- 继续上次任务
- 新建 PRA / PRD
- 派发 builder / reviewer / qa
- 启动巡检

### T4 — Today-context aggregation
- 最近会话
- 未完成任务
- 最近错误
- 最近 PR / issue
- Research KB / Engram 摘要

### T5 — Stability gate
- 启动稳定
- tray 稳定
- close/reopen 稳定
- `/swarm` 稳定
- 不回归反复重连

## Self-audit rule
每个 T 完成后必须先自审计：实现是否只覆盖当前 phase，是否引入回归，是否需要修正；通过后再进入下一轮。
