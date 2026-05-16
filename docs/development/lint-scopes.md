# Lint scopes

Hermes Workspace still has historical lint debt in legacy Swarm/Gateway/Agent surfaces and generated artifacts. Use explicit scopes so release gates stay meaningful.

## Trusted daily gate

```bash
pnpm lint
pnpm test:workbench
pnpm check
```

`pnpm lint` currently aliases `pnpm lint:workbench`, which covers the daily Chinese workbench surfaces that are actively being stabilized: Dashboard/Chat route entry, Files, Memory, Skills, Settings, provider setup, file explorer, search, mobile navigation, and connection startup.

## Broader debt scans

```bash
pnpm lint:app
pnpm lint:server
pnpm lint:tests

# Historical debt scans
pnpm lint:debt:app
pnpm lint:debt:server
pnpm lint:debt:all
```

`lint:app`, `lint:server`, and `lint:tests` are scoped trusted gates. The `lint:debt:*` commands are intentionally separate because they may expose historical debt. Do not use debt scans as a release blocker until their errors are triaged and burned down by phase.

## Ignored local/generated paths

ESLint ignores generated or local-only artifacts such as `electron/server-bundle.cjs`, build outputs, `reports/`, screenshots, `public/sw.js`, ad-hoc scripts, and `server-entry.js`. Local browser/audit evidence belongs in `reports/` and should not be committed.
