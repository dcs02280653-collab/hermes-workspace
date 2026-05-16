# Hermes Workspace Agent Contract

This workspace uses semantic Hermes swarm workers, not numbered-only lanes. The source of truth for routing is `swarm.yaml`; each worker also has a matching profile under `~/.hermes/profiles/<worker-id>/`, a role skill `<worker-id>-core`, and a wrapper in `~/.local/bin/`.

## Current semantic roster

| 中文名 | Worker | Wrapper | Tools | Skills | MCP | Plugins |
|---|---|---|---|---|---|---|
| 协作编排 | `orchestrator` | `orchestrator:plan` | todo, kanban, delegation, terminal, file, gbrain, session_search, cronjob, skills, clarify, web | orchestrator-core, gstack-for-hermes, gbrain, kanban-orchestrator, subagent-driven-development, writing-plans, requesting-code-review, workspace-dispatch | gbrain | none |
| 知识归档 | `km-agent` | `km:health` | gbrain, file, terminal, session_search, skills, todo, cronjob, web | km-agent-core, gbrain, obsidian-markdown, obsidian-cli, obsidian-bases, json-canvas, gstack-for-hermes | gbrain | none |
| 切片实现 | `builder` | `builder:task` | terminal, file, browser, web, gbrain, session_search, skills, todo | builder-core, gstack-for-hermes, test-driven-development, systematic-debugging, github-pr-workflow, requesting-code-review, codebase-inspection | gbrain | none |
| 代码评审 | `reviewer` | `reviewer:gate` | terminal, file, web, gbrain, session_search, skills | reviewer-core, requesting-code-review, github-code-review, systematic-debugging, gstack-for-hermes, gbrain, codebase-inspection | gbrain | none |
| 验收验证 | `qa` | `qa:smoke` | browser, terminal, file, vision, gbrain, session_search, skills, web | qa-core, browser-harness-power-use, dogfood, gstack-for-hermes | gbrain | none |
| 外部研判 | `researcher` | `researcher:quick` | gbrain, web, browser, terminal, file, vision, session_search, skills, todo | researcher-core, gbrain, autoresearch, browser-harness-power-use, gstack-for-hermes, researcher-quick, researcher-autoresearch, arxiv, youtube-content, polymarket | gbrain | none |
| 运行巡检 | `ops-watch` | `ops:health` | terminal, cronjob, file, gbrain, skills, session_search, web | ops-watch-core, gbrain, hermes-agent, systematic-debugging, webhook-subscriptions | gbrain | none |
| 仓库维护 | `maintainer` | `maintainer:check` | terminal, file, web, browser, gbrain, session_search, skills | maintainer-core, github-repo-management, github-pr-workflow, github-issues, github-code-review, gbrain, gstack-for-hermes, hermes-agent | gbrain | none |
| 架构研判 | `strategist` | `strategist:review` | gbrain, web, session_search, file, skills, todo, clarify | strategist-core, gstack-for-hermes, gbrain, writing-plans, polymarket | gbrain | none |
| 入口分流 | `inbox-triage` | `inbox:triage` | gbrain, web, file, session_search, todo, skills, terminal | inbox-triage-core, gbrain, obsidian-markdown, gstack-for-hermes, defuddle, youtube-content | gbrain | none |

## Agent boundary doctrine

Hermes uses **single control plane + scoped agents/subagents**. The orchestrator plus Kanban/evidence store is the canonical state authority; workers are scoped execution, verification, research, knowledge, or operations boundaries, not independent brains that free-style context handoffs.

Before adding or broadening a worker, classify why it must exist as a persistent lane instead of a stateless subcall:

- `control-plane`: owns routing, greenlight gates, and canonical next action.
- `scoped-worker`: executes bounded implementation or curation tasks from a proof contract.
- `verification-gate`: stays isolated to avoid author-intent contamination.
- `long-running-watch`: owns durable monitoring or lifecycle state.
- `channel-security-boundary`: isolates channel, account, auth, sandbox, or tool permissions.
- `stateless-subcall`: should not become a persistent worker unless the above boundary is proven.

Default policy: checkpoint-only handoffs. Workers return evidence to the control plane; they do not silently reroute, merge, publish, send external messages, or expand scope.

## Operating rules

- Keep `swarm.yaml`, profile `config.yaml`, profile core skills, and wrappers aligned when changing a worker.
- Prefer GBrain-first lookup for context-sensitive RAZSOC/Hermes/workflow decisions.
- 协作编排（orchestrator）负责路由和绿灯门禁；切片实现（builder）负责最小实现；代码评审（reviewer）负责代码门禁；验收验证（qa）负责真实行为验证。
- Do not enable optional Hermes plugins globally unless the task explicitly needs them; record plugin/toolset alignment in `swarm.yaml` first.
