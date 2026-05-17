# GitNexus Impact Workflow

目标：把“影响面扫描 → 切片 → 验证 → 提交”的主线流程固化为 Hermes Workspace 的默认工程节奏，而不是临时凭记忆执行。

## 1. 什么时候使用

在以下场景先做影响面扫描：

- 修改路由、Settings、Dashboard、chat stream、gateway/provider 相关代码
- 重构组件/服务边界
- 处理跨文件 bug
- 准备全自动长任务或多提交切片
- 不确定某个文件是否有隐藏调用链

小型文案、纯文档、单测 fixture 微调可以跳过，但收尾仍要跑 `npm run check:mainline`。

## 2. 最小流程

### Step 1 — 确认索引状态

```bash
npm run check:impact
```

如果 GitNexus 报 stale 或 CLI 不可用：

1. 优先使用已缓存 CLI 或 `GITNEXUS_CLI=/path/to/index.js`
2. 必要时再运行重新索引
3. 不要把 `.gitnexus/`、`.claude/` 或本地工具生成物提交进产品仓库

### Step 2 — 定义切片

每个切片必须有：

- 文件范围
- 用户可见目标
- 风险点
- 验证命令
- 是否需要 live smoke
- 是否会消耗模型 token

推荐切片顺序：

1. contract / API
2. UI 展示
3. 行为测试
4. smoke / evidence
5. docs / plan 状态

### Step 3 — 修改前后做影响判断

修改前问：

- 谁调用这个 API/组件？
- 是否影响 Workspace shell / mobile shell？
- 是否影响 launchd / gateway / auth / stream 生命周期？
- 是否需要 generated route 更新？

修改后问：

- routeTree 或 generated 文件是否遗留未提交？
- 是否有本地工具产物进入 `git status`？
- 测试是否覆盖行为而不只是文案？
- live chain 是否需要验证？

### Step 4 — 验证

默认：

```bash
npm run check:mainline
```

涉及本地运行链路：

```bash
npm run check:mainline:live
```

涉及真实模型返回：

```bash
npm run check:mainline:model
```

## 3. 提交规则

按可回滚功能切片提交：

- generated route 补交：`chore(routes): ...`
- API/stream bugfix：`fix(chat): ...`
- Settings/Dashboard UI 增强：`feat(settings): ...` / `feat(desktop): ...`
- 测试/计划闭环：`test(...): ...`
- 本地工具忽略：`chore(gitignore): ...`

不要把运行时代码、验证证据、本地工具生成物混在一个提交里。

## 4. 当前已知 GitNexus 注意事项

当前机器 Node/npm 组合：

- Node: `v25.9.0`
- npm: `11.12.1`

已观察到：

```text
npm error Cannot destructure property 'package' of 'node.target' as it is null.
```

因此主线脚本不会把 `npx gitnexus` 作为唯一可靠路径，而是优先寻找缓存 CLI：

```text
~/.npm/_npx/*/node_modules/gitnexus/dist/cli/index.js
```

## 5. 不提交的本地工具产物

以下属于本地代理/索引工具状态，默认不进产品提交：

- `.gitnexus/`
- `.claude/`
- npm / browser / Playwright 临时目录
- secrets、cookies、storageState、OAuth token

如果其中某个文件确实要变成项目事实，先迁移到明确的项目文档或 Codex skill，再提交。
