# Compiled Wiki MVP Requirements

## 背景

用户长期目标不是再造一个静态笔记库，而是搭建一个个人知识系统：低摩擦收集资料，自动分析和结构化，经过轻量人工确认后，让 Hermes/Codex 后续能检索、引用、执行，并把真正长期有效的经验沉淀到 Engram 或 Skill。

已有分层：

- WeChat X：低摩擦入口，尤其是一人微信群链接投递箱。
- Research KB：原始资料、文章、GitHub capture、截图、报告、Pending/Need Review 账本。
- Compiled Wiki：本需求新增的“编译型知识层”，把高价值资料整理为 Agent 可读的主题/对比/决策/流程页。
- Engram：长期经验、决策、偏好、坑点。
- Hermes Workspace：编排、路由、审批、执行、验证。

## 目标

第一阶段建立最小可用的 Compiled Wiki 层，验证 wiki 方式是否适合用户，而不是一次性替换现有系统。

MVP 目标：

1. 在 Research KB 数据目录中建立文件型 wiki 结构。
2. 支持最少的 wiki 页面类型：concept、comparison、decision、workflow、query。
3. 每个 wiki 页面必须带来源、状态、置信度、更新时间。
4. 提供 CLI 能力：status、get、search、lint。
5. 人工创建 3 个种子页面，作为后续自动编译样例。
6. 暂不做 UI、自动 LLM compile、复杂知识图谱、GBrain 全量迁移。

## 非目标

本阶段明确不做：

- 不替代 Research KB。
- 不替代 Engram。
- 不直接安装或接管 GBrain。
- 不自动把所有 Pending 资料升级为 wiki。
- 不自动把 wiki 结论写入 Engram、Skill 或 AGENTS.md。
- 不做复杂图谱可视化。
- 不改 Hermes Dispatcher 主流程。
- 不构建 Docker 或发布生产包。

## 用户场景

### 场景 1：资料从 Research KB 变成可复用知识

给定 Research KB 中有一篇高价值文章或 GitHub capture，用户或 Agent 可以把它整理成 wiki 页面。页面保留来源文档 ID、路径、URL 和状态，后续 Hermes 任务可以引用该页面。

### 场景 2：对比类问题有稳定答案

当用户再次问 “LLM Wiki 和 GBrain 如何取舍” 时，Hermes 不只依赖聊天历史，而是能读取 `comparisons/llm-wiki-vs-gbrain.md` 并给出带来源的答案。

### 场景 3：工作流类经验可以逐步沉淀

当 WeChat X 链接投递、Research KB capture、Hermes 审批形成稳定流程后，可以写成 `workflows/wechat-intake-to-wiki.md`，后续再判断是否升级为 Skill。

## 数据位置

MVP 默认数据目录：

```text
~/Library/Application Support/ResearchKBData/wiki/
```

建议结构：

```text
wiki/
  index.md
  concepts/
  comparisons/
  decisions/
  workflows/
  queries/
  lint-report.json
```

## Wiki 页面格式

每个页面使用 Markdown + YAML frontmatter。

必填字段：

```yaml
title: string
type: concept | comparison | decision | workflow | query
status: draft | need_review | accepted | deprecated
source_documents:
  - research_kb_id: number | null
    path: string
    url: string | null
confidence: low | medium | high
last_compiled_at: ISO-8601 timestamp
```

推荐正文结构：

```markdown
# 标题

## 结论

## 适用场景

## 关键事实

## 取舍 / 风险

## 来源
```

## CLI 需求

优先在 Research KB 现有 `research_local.sh` 下扩展：

```bash
research_local.sh wiki status
research_local.sh wiki get <slug-or-path>
research_local.sh wiki search <query>
research_local.sh wiki lint
```

### `wiki status`

输出：

- wiki 根目录
- 总页面数
- 按 type 统计
- 按 status 统计
- 最近更新时间
- lint 摘要

### `wiki get`

输入页面路径或 slug，输出完整 Markdown。

### `wiki search`

MVP 可先做文件名、标题、正文的本地文本搜索；不要求 embedding。

### `wiki lint`

至少检查：

- 缺 frontmatter
- 缺 title/type/status/source_documents/confidence/last_compiled_at
- type 非法
- status 非法
- source_documents 为空
- 本地来源路径不存在时给 warning
- 空正文或正文过短

输出应适合人读，也应预留 JSON 模式扩展。

## 种子页面

MVP 必须创建 3 个种子页：

1. `comparisons/llm-wiki-vs-gbrain.md`
2. `workflows/wechat-intake-to-wiki.md`
3. `decisions/compiled-wiki-layer.md`

种子页面应引用已有证据：

- Research KB #47：`我把Hermes Agent接进 Obsidian 后，知识库终于不只是"存资料"了`
- GitHub safe captures：`garrytan/gbrain`、`atomicstrata/llm-wiki-compiler`、`nashsu/llm_wiki`
- Engram 决策：LLM Wiki vs GBrain boundary / adoption matrix / landing plan

## 边界与 Promotion 规则

| 内容 | 存放位置 |
| --- | --- |
| 原始文章、网页、截图、GitHub capture | Research KB |
| 编译后的主题、对比、决策、流程页 | Compiled Wiki |
| 长期偏好、决策、坑点 | Engram |
| 可重复执行流程 | Skill |
| 稳定全局规则 | AGENTS.md |
| Hermes 项目事实 | Hermes Workspace docs / MCP |

Promotion 约束：

- wiki 页面不自动进入 Engram。
- Engram 保存前必须是可复用的长期经验，而不是原始摘录。
- Skill 更新必须有重复使用证据。
- AGENTS.md 更新需要跨项目稳定规则，不因单篇文章触发。

## 验收标准

MVP 完成必须满足：

1. `~/Library/Application Support/ResearchKBData/wiki/` 存在且结构完整。
2. 3 个种子页面存在且 frontmatter 合法。
3. `research_local.sh wiki status` 可运行。
4. `research_local.sh wiki get comparisons/llm-wiki-vs-gbrain` 可输出页面。
5. `research_local.sh wiki search "GBrain"` 能找到相关页面。
6. `research_local.sh wiki lint` 能发现并报告格式问题；对种子页面不报 error。
7. 没有自动写入 Engram、Skill、AGENTS.md。
8. 不影响现有 Research KB capture/search/review 行为。

## 第一轮实施建议

第一轮只做：

1. 文件结构。
2. 3 个种子页面。
3. CLI 四个只读/校验命令。
4. 简单测试或 smoke 脚本。

暂缓：

- 自动 LLM 编译。
- WeChat X 自动接入。
- Hermes Dispatcher UI。
- embedding / graph / MCP server。

## 风险

- 知识层重复：通过边界文档和 Promotion 规则控制。
- 资料污染长期记忆：wiki 页默认不进 Engram。
- 自动化过早：MVP 只做手工种子页和只读 CLI。
- 维护负担：先验证 3 个页面是否真的被后续任务使用。
