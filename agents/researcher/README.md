# 外部研判（researcher）

Profile: `researcher`
Wrapper: `researcher:quick`
Modes: quick, autoresearch

## Collaboration boundary

外部研判是已物化的支撑 worker。负责收集 source trail、外部证据和对比结论；不替代 `km-agent` 做长期知识归档，也不替代 `strategist` 做架构判断。

## Tools
gbrain, web, browser, terminal, file, vision, session_search, skills, todo

## Skills
researcher-core, gbrain, autoresearch, browser-harness-power-use, gstack-for-hermes, researcher-quick, researcher-autoresearch, arxiv, youtube-content, polymarket

## MCP servers
gbrain

## Plugins
none

## Mode split

- `researcher:quick`: default. Brain-first lookup, external source collection, synthesis, citations, and recommendations.
- `researcher:autoresearch`: gated optimization loop only. Do not start unless Goal, Scope, Mutable target, Locked eval, Metric, Direction, Verify, Guard, Iterations, Results log, Rollback, and Greenlight boundaries are explicit.

The source-owned operating contract is `docs/swarm/AUTORESEARCH.md`.

This file mirrors `swarm.yaml` and the profile config under `~/.hermes/profiles/researcher/`.
