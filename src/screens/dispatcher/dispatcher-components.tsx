import { useState } from 'react'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  Building01Icon,
  Calendar03Icon,
  CheckListIcon,
  Clock01Icon,
  CommandLineIcon,
  Layers01Icon,
  Rocket01Icon,
  Search01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons'

import {
  adapterHealthClass,
  adapterTone,
  agentStatusClass,
  formatEventTime,
  projectBadgeLabel,
  projectConfidenceLabel,
} from './dispatcher-utils'
import type {
  AdapterActionKind,
  ApprovalRequest,
  DispatcherAdapterProjection,
  DispatcherAgentRoomProjection,
  DispatcherMissionSummary,
  DispatcherProject,
  MissionAgent,
  MissionState,
  RoomActionPayload,
} from './dispatcher-types'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

export function DispatcherHeader() {
  return (
    <div className="border-b border-[var(--theme-border)] bg-[var(--theme-card)]/95 px-4 py-3 backdrop-blur">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] shadow-sm">
            <HugeiconsIcon
              icon={Rocket01Icon}
              className="h-5 w-5 text-[var(--theme-accent)]"
            />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--theme-muted)]">
              Hermes Dispatch Console
            </p>
            <h1 className="truncate text-lg font-semibold text-[var(--theme-text)]">
              选择项目 → 输入目标 → 审批风险 → 查看证据
            </h1>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-1.5 text-xs text-[var(--theme-muted-2)]">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          <span>主入口模式</span>
          <span className="text-[var(--theme-muted)]">
            只展示项目、目标、Agent、审批、证据
          </span>
        </div>
      </div>
    </div>
  )
}

export function ProjectRail(props: {
  filteredProjects: Array<DispatcherProject>
  hiddenCount: number
  selectedProjectId: string
  projectFilter: string
  showHiddenProjects: boolean
  customPath: string
  customName: string
  projectPreferencePending: boolean
  createProjectPending: boolean
  onSelectProject: (projectId: string) => void
  onProjectFilterChange: (value: string) => void
  onToggleHiddenProjects: () => void
  onTogglePinned: (project: DispatcherProject) => void
  onToggleHidden: (project: DispatcherProject) => void
  onCustomPathChange: (value: string) => void
  onCustomNameChange: (value: string) => void
  onCreateProject: () => void
}) {
  return (
    <aside className="min-h-0 border-r border-[var(--theme-border)] bg-[var(--theme-card)]/70">
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-[var(--theme-border)] p-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                Projects
              </p>
              <p className="text-sm text-[var(--theme-muted-2)]">
                优先显示真实开发项目
              </p>
            </div>
            <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card2)] px-2 py-1 text-xs text-[var(--theme-muted)]">
              {props.filteredProjects.length}
            </span>
          </div>
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2">
            <HugeiconsIcon
              icon={Search01Icon}
              className="h-4 w-4 text-[var(--theme-muted)]"
            />
            <Input
              value={props.projectFilter}
              onChange={(event) =>
                props.onProjectFilterChange(event.target.value)
              }
              placeholder="搜索项目…"
              className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
            />
          </div>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--theme-muted)]">
            <span>隐藏 {props.hiddenCount} 个误报</span>
            <button
              type="button"
              onClick={props.onToggleHiddenProjects}
              className="rounded-full border border-[var(--theme-border)] px-2 py-1 transition-colors hover:bg-[var(--theme-card2)]"
            >
              {props.showHiddenProjects ? '隐藏误报' : '显示隐藏'}
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-auto">
          <div className="space-y-2 p-3">
            {props.filteredProjects.map((project) => {
              const active = project.id === props.selectedProjectId
              return (
                <article
                  key={project.id}
                  className={cn(
                    'rounded-2xl border px-3 py-3 transition-colors',
                    active
                      ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)]/10'
                      : 'border-[var(--theme-border)] bg-[var(--theme-card2)]/80 hover:bg-[var(--theme-card2)]',
                    project.hidden && 'opacity-60',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => props.onSelectProject(project.id)}
                    className="w-full text-left"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                          {project.name}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[var(--theme-muted-2)]">
                          {project.path}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                        {projectConfidenceLabel(project)}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                      <span className="rounded-full border border-[var(--theme-border)] px-2 py-1">
                        {projectBadgeLabel(project)}
                      </span>
                      <span className="rounded-full border border-[var(--theme-border)] px-2 py-1">
                        {project.source}
                      </span>
                      {project.hasGit ? (
                        <span className="rounded-full border border-[var(--theme-border)] px-2 py-1">
                          git
                        </span>
                      ) : null}
                      {project.hasPackageJson ? (
                        <span className="rounded-full border border-[var(--theme-border)] px-2 py-1">
                          package
                        </span>
                      ) : null}
                    </div>
                    {project.reasons?.length ? (
                      <p className="mt-2 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                        识别原因：{project.reasons.join(' · ')}
                      </p>
                    ) : null}
                  </button>
                  <div className="mt-3 flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={props.projectPreferencePending}
                      onClick={() => props.onTogglePinned(project)}
                      className="h-7 px-2 text-xs"
                    >
                      {project.pinned ? '取消固定' : '固定'}
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        props.projectPreferencePending || project.isPrimary
                      }
                      onClick={() => props.onToggleHidden(project)}
                      className="h-7 px-2 text-xs"
                    >
                      {project.hidden ? '恢复' : '隐藏误报'}
                    </Button>
                  </div>
                </article>
              )
            })}
          </div>
        </div>

        <div className="border-t border-[var(--theme-border)] p-3">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
            添加项目
          </p>
          <div className="mt-2 space-y-2">
            <Input
              value={props.customPath}
              onChange={(event) => props.onCustomPathChange(event.target.value)}
              placeholder="/Users/.../my-project"
            />
            <Input
              value={props.customName}
              onChange={(event) => props.onCustomNameChange(event.target.value)}
              placeholder="项目名称（可选）"
            />
            <Button
              type="button"
              onClick={props.onCreateProject}
              disabled={props.createProjectPending}
              className="w-full"
            >
              添加到项目列表
            </Button>
          </div>
        </div>
      </div>
    </aside>
  )
}

export function MissionInput(props: {
  objective: string
  missionProjectLabel: string
  activeAgentCount: number
  approvalRequestCount: number
  interventionNeeded: boolean
  evidenceCount: number
  hasMission: boolean
  dispatchPending: boolean
  hasSelectedProject: boolean
  onObjectiveChange: (value: string) => void
  onDispatch: () => void
  onClear: () => void
}) {
  const step4 = props.approvalRequestCount
    ? `${props.approvalRequestCount} 个审批`
    : props.interventionNeeded
      ? '需要你审批/介入'
      : '暂无阻塞'
  return (
    <div className="rounded-3xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium text-[var(--theme-text)]">
          2 · 我要让 Hermes 做什么？
        </p>
        <span className="text-xs text-[var(--theme-muted)]">
          无需选择 Conductor/Swarm，Dispatcher 会自动决定入口
        </span>
      </div>
      <textarea
        value={props.objective}
        onChange={(event) => props.onObjectiveChange(event.target.value)}
        placeholder="例如：帮我排查登录失效的根因，先扫描影响面，再派 Codex/Trae CN 分工，最后给出修复和验证。"
        className="mt-3 min-h-32 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3 text-sm text-[var(--theme-text)] outline-none transition-colors placeholder:text-[var(--theme-muted-2)] focus:border-[var(--theme-accent)]"
      />
      <div className="mt-3 grid gap-2 text-xs text-[var(--theme-muted-2)] sm:grid-cols-5">
        {[
          ['1', props.missionProjectLabel],
          ['2', props.objective.trim() ? '目标已填写' : '等待任务目标'],
          [
            '3',
            props.hasMission
              ? `${props.activeAgentCount} 个进行中`
              : '等待派发',
          ],
          ['4', step4],
          [
            '5',
            props.hasMission ? `${props.evidenceCount} 条证据` : '等待证据',
          ],
        ].map(([step, label]) => (
          <div
            key={step}
            className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2"
          >
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
              {step}
            </span>
            <p className="mt-1 truncate text-[var(--theme-text)]">{label}</p>
          </div>
        ))}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <Button
          type="button"
          onClick={props.onDispatch}
          disabled={props.dispatchPending || !props.hasSelectedProject}
          className="min-w-28"
        >
          {props.dispatchPending ? '调度中…' : '开始调度'}
        </Button>
        <Button type="button" variant="outline" onClick={props.onClear}>
          清空
        </Button>
        <span className="text-xs text-[var(--theme-muted)]">
          过程可见，细节默认折叠
        </span>
      </div>
    </div>
  )
}

export function MissionStats(props: {
  activeAgentCount: number
  blockedAgentCount: number
  doneAgentCount: number
  evidenceCount: number
  runCount: number
  interventionNeeded: boolean
  approvalRequestCount: number
  missionStatus: string
}) {
  return (
    <div className="mt-4 grid gap-3 md:grid-cols-4">
      <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
          现在谁在工作
        </p>
        <p className="mt-2 text-2xl font-semibold text-[var(--theme-text)]">
          {props.activeAgentCount}
        </p>
        <p className="text-xs text-[var(--theme-muted-2)]">running / queued</p>
      </div>
      <div
        className={cn(
          'rounded-2xl border px-4 py-3',
          props.interventionNeeded
            ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200'
            : 'border-[var(--theme-border)] bg-[var(--theme-card)] text-[var(--theme-text)]',
        )}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
          需要我介入
        </p>
        <p className="mt-2 text-2xl font-semibold">
          {props.approvalRequestCount ||
            (props.interventionNeeded ? props.blockedAgentCount || 1 : 0)}
        </p>
        <p className="text-xs text-[var(--theme-muted-2)]">
          approval / blocked
        </p>
      </div>
      <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
          结果和证据
        </p>
        <p className="mt-2 text-2xl font-semibold text-[var(--theme-text)]">
          {props.evidenceCount}
        </p>
        <p className="text-xs text-[var(--theme-muted-2)]">evidence refs</p>
      </div>
      <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-3">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
          Mission 状态
        </p>
        <p className="mt-2 truncate text-lg font-semibold text-[var(--theme-text)]">
          {props.missionStatus}
        </p>
        <p className="text-xs text-[var(--theme-muted-2)]">
          {props.doneAgentCount} done · {props.runCount} runs
        </p>
      </div>
    </div>
  )
}

export function ExecutionTrace({ mission }: { mission: MissionState | null }) {
  return (
    <section className="rounded-3xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
            Execution Trace
          </p>
          <h2 className="mt-1 text-base font-semibold text-[var(--theme-text)]">
            可审计的执行过程
          </h2>
        </div>
        <span className="rounded-full border border-[var(--theme-border)] px-2 py-1 text-xs text-[var(--theme-muted)]">
          {mission?.status || 'idle'}
        </span>
      </div>
      <div className="mt-4 space-y-3">
        {mission ? (
          <>
            {mission.events.map((event, index) => (
              <div
                key={`${event.title}-${index}`}
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--theme-text)]">
                    {event.title}
                  </p>
                  <span className="text-xs text-[var(--theme-muted)]">
                    {formatEventTime(event.at)}
                  </span>
                </div>
                <p className="mt-1 text-sm text-[var(--theme-muted-2)]">
                  {event.detail}
                </p>
              </div>
            ))}
            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3">
              <p className="text-sm font-medium text-[var(--theme-text)]">
                Hermes 的任务拆分
              </p>
              <ol className="mt-2 space-y-2 text-sm text-[var(--theme-muted-2)]">
                {mission.plan.map((item, index) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[var(--theme-border)] text-[10px]">
                      {index + 1}
                    </span>
                    <span>{item}</span>
                  </li>
                ))}
              </ol>
            </div>
            {mission.evidence?.length ? (
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--theme-text)]">
                    结果和证据
                  </p>
                  <span className="text-xs text-[var(--theme-muted)]">
                    {mission.evidence.length}
                  </span>
                </div>
                <div className="mt-2 space-y-2">
                  {mission.evidence.slice(0, 4).map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--theme-border)] px-3 py-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                          {item.title}
                        </p>
                        <span className="shrink-0 rounded-full border border-[var(--theme-border)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                          {item.kind}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                        {item.summary}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            {mission.result ? (
              <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3">
                <p className="text-sm font-medium text-[var(--theme-text)]">
                  当前汇总
                </p>
                <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap text-sm text-[var(--theme-muted-2)]">
                  {mission.result}
                </pre>
              </div>
            ) : null}
            {mission.error ? (
              <div className="rounded-2xl border border-rose-300 bg-rose-50 px-4 py-3 text-sm text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                {mission.error}
              </div>
            ) : null}
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--theme-border)] px-4 py-8 text-sm text-[var(--theme-muted)]">
            任务开始后，这里会显示 Hermes 的分析、拆分、派发与汇总过程。
          </div>
        )}
      </div>
    </section>
  )
}

function adapterActionsForAgent(
  agent: MissionAgent,
): Array<{ kind: AdapterActionKind; label: string }> {
  switch (agent.source) {
    case 'codex':
      return [{ kind: 'codex-goal-draft', label: '生成 Goal Draft' }]
    case 'terminal':
      return [{ kind: 'terminal-readonly-check', label: '运行只读检查' }]
    case 'browser':
      return [{ kind: 'browser-smoke', label: '验证当前入口' }]
    case 'finder':
      return [{ kind: 'finder-reveal', label: '打开 Finder' }]
    default:
      return []
  }
}

export function AgentActivity({
  actionMessage,
  actionPending = false,
  mission,
  onAdapterAction,
}: {
  actionMessage?: string
  actionPending?: boolean
  mission: MissionState | null
  onAdapterAction?: (kind: AdapterActionKind) => void
}) {
  return (
    <aside className="rounded-3xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
            Agent Activity
          </p>
          <h2 className="mt-1 text-base font-semibold text-[var(--theme-text)]">
            任务派发与接收
          </h2>
        </div>
        <HugeiconsIcon
          icon={UserGroupIcon}
          className="h-5 w-5 text-[var(--theme-muted)]"
        />
      </div>
      <div className="mt-4 space-y-3">
        {mission?.agents.length ? (
          mission.agents.map((agent) => {
            const actions = adapterActionsForAgent(agent)
            return (
              <div
                key={agent.id}
                className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-medium text-[var(--theme-text)]">
                    {agent.name}
                  </p>
                  <span
                    className={cn(
                      'rounded-full border px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.14em]',
                      agentStatusClass(agent.status),
                    )}
                  >
                    {agent.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
                  {agent.task}
                </p>
                {agent.evidence ? (
                  <p className="mt-2 text-xs text-[var(--theme-muted)]">
                    {agent.evidence}
                  </p>
                ) : null}
                {actions.length ? (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {actions.map((action) => (
                      <Button
                        key={action.kind}
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={actionPending || !onAdapterAction}
                        onClick={() => onAdapterAction?.(action.kind)}
                        className="h-8 text-xs"
                      >
                        {action.label}
                      </Button>
                    ))}
                  </div>
                ) : null}
              </div>
            )
          })
        ) : (
          <div className="rounded-2xl border border-dashed border-[var(--theme-border)] px-4 py-8 text-sm text-[var(--theme-muted)]">
            这里会显示 Codex / Trae CN / Chrome / Finder
            等能力的接收、运行和完成状态。
          </div>
        )}
      </div>
      <div className="mt-4 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3 text-sm text-[var(--theme-muted-2)]">
        <div className="flex items-center gap-2 text-[var(--theme-text)]">
          <HugeiconsIcon
            icon={Layers01Icon}
            className="h-4 w-4 text-[var(--theme-accent)]"
          />
          <span className="font-medium">Dispatcher principle</span>
        </div>
        <p className="mt-2">
          Hermes 先分析，再派发，再收敛。高级细节默认隐藏，但每个 Agent
          的工作过程始终可见。
        </p>
      </div>
      {actionMessage ? (
        <p className="mt-3 rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3 text-xs text-[var(--theme-muted-2)]">
          {actionMessage}
        </p>
      ) : null}
    </aside>
  )
}

type AdvancedToolLink = {
  href: string
  label: string
  summary: string
  meta: string
}

const advancedToolLinks: Array<AdvancedToolLink> = [
  {
    href: '/jobs',
    label: 'Automation / Cron',
    summary: '每天 / 工作日 / 每周 / 自定义 cron',
    meta: '高级自动化',
  },
  {
    href: '/memory',
    label: 'Notebook / Memory',
    summary: '历史决策、知识检索、任务沉淀',
    meta: '高级知识',
  },
  {
    href: '/skills',
    label: 'Skills',
    summary: '能力目录与安装状态',
    meta: '高级能力',
  },
  {
    href: '/settings/providers',
    label: 'Model Config',
    summary: 'Provider、模型与账号配置',
    meta: '高级设置',
  },
]

function AdvancedToolsPanel() {
  return (
    <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
      <div className="flex items-center gap-2">
        <HugeiconsIcon
          icon={Calendar03Icon}
          className="h-4 w-4 text-[var(--theme-accent)]"
        />
        <p className="text-sm font-medium text-[var(--theme-text)]">
          高级工具入口
        </p>
        <span className="ml-auto text-xs text-[var(--theme-muted)]">
          Slate-style
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
        自动化、Notebook、Skills、Channels、Model Config
        不再抢占第一入口；需要时从这里进入详情页。
      </p>
      <div className="mt-3 grid gap-2">
        {advancedToolLinks.map((tool) => (
          <a
            key={tool.href}
            href={tool.href}
            className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 transition-colors hover:bg-[var(--theme-card)]"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                {tool.label}
              </p>
              <span className="shrink-0 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                {tool.meta}
              </span>
            </div>
            <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
              {tool.summary}
            </p>
          </a>
        ))}
      </div>
    </section>
  )
}

export function MissionInspector(props: {
  missionProjectLabel: string
  missionProjectPathLabel: string
  interventionNeeded: boolean
  room: DispatcherAgentRoomProjection | null
  roomActionPending: boolean
  roomActionMessage: string
  approvalRequests: Array<ApprovalRequest>
  approvalPending: boolean
  approvalMessage: string
  currentProjectMissions: Array<DispatcherMissionSummary>
  selectedMissionId: string
  adapters: Array<DispatcherAdapterProjection>
  onApprovalDecision: (
    request: ApprovalRequest,
    decision: 'approved' | 'denied',
  ) => void
  onRoomAction: (payload: RoomActionPayload) => void
  onSelectMission: (missionId: string) => void
}) {
  return (
    <aside className="hidden min-h-0 bg-[var(--theme-card)]/70 xl:block">
      <div className="flex h-full min-h-0 flex-col">
        <div className="border-b border-[var(--theme-border)] px-4 py-4">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
            Active mission
          </p>
          <p className="mt-1 text-sm text-[var(--theme-muted-2)]">
            右侧面板用于审阅工作流，不打扰主任务
          </p>
        </div>
        <div className="min-h-0 flex-1 overflow-auto">
          <div className="space-y-3 p-4">
            <TeamRoomPanel
              room={props.room}
              roomActionMessage={props.roomActionMessage}
              roomActionPending={props.roomActionPending}
              onRoomAction={props.onRoomAction}
            />

            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
              <div className="flex items-center gap-2">
                <HugeiconsIcon
                  icon={Building01Icon}
                  className="h-4 w-4 text-[var(--theme-accent)]"
                />
                <p className="text-sm font-medium text-[var(--theme-text)]">
                  {props.missionProjectLabel}
                </p>
              </div>
              <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
                {props.missionProjectPathLabel}
              </p>
            </div>

            <div
              className={cn(
                'rounded-2xl border px-4 py-4',
                props.interventionNeeded
                  ? 'border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-950/30'
                  : 'border-[var(--theme-border)] bg-[var(--theme-card2)]',
              )}
            >
              <div className="flex items-center gap-2">
                <HugeiconsIcon
                  icon={Alert02Icon}
                  className="h-4 w-4 text-[var(--theme-accent)]"
                />
                <p className="text-sm font-medium text-[var(--theme-text)]">
                  需要你介入
                </p>
              </div>
              <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
                {props.approvalRequests.length
                  ? '高风险动作已暂停；批准只会执行对应 adapter 的安全验证/干跑并写入证据。'
                  : props.interventionNeeded
                    ? '存在阻塞或需要审批的动作，先审阅再继续。'
                    : '暂无阻塞；高风险动作会在这里等待确认。'}
              </p>
              {props.approvalRequests.length ? (
                <div className="mt-3 space-y-2">
                  {props.approvalRequests.map((request) => (
                    <div
                      key={request.id}
                      className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                          {request.label}
                        </p>
                        <span className="rounded-full border border-amber-300 bg-amber-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300">
                          {request.risk}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                        {request.summary}
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={props.approvalPending}
                          onClick={() =>
                            props.onApprovalDecision(request, 'approved')
                          }
                          className="h-8 text-xs"
                        >
                          批准并记录
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={props.approvalPending}
                          onClick={() =>
                            props.onApprovalDecision(request, 'denied')
                          }
                          className="h-8 text-xs"
                        >
                          拒绝
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled
                  className="mt-3 h-8 text-xs"
                >
                  无需审批
                </Button>
              )}
              {props.approvalMessage ? (
                <p className="mt-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                  {props.approvalMessage}
                </p>
              ) : null}
            </div>

            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <HugeiconsIcon
                    icon={Clock01Icon}
                    className="h-4 w-4 text-[var(--theme-accent)]"
                  />
                  <p className="text-sm font-medium text-[var(--theme-text)]">
                    最近 Missions
                  </p>
                </div>
                <span className="text-xs text-[var(--theme-muted)]">
                  {props.currentProjectMissions.length}
                </span>
              </div>
              <div className="mt-3 space-y-2">
                {props.currentProjectMissions.length ? (
                  props.currentProjectMissions.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => props.onSelectMission(item.id)}
                      className={cn(
                        'w-full rounded-xl border px-3 py-2 text-left transition-colors',
                        item.id === props.selectedMissionId
                          ? 'border-[var(--theme-accent)] bg-[var(--theme-accent)]/10'
                          : 'border-[var(--theme-border)] bg-[var(--theme-bg)] hover:bg-[var(--theme-card)]',
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                          {item.title}
                        </p>
                        <span className="shrink-0 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                          {item.status}
                        </span>
                      </div>
                      <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                        {item.objective}
                      </p>
                    </button>
                  ))
                ) : (
                  <p className="rounded-xl border border-dashed border-[var(--theme-border)] px-3 py-4 text-sm text-[var(--theme-muted)]">
                    暂无可恢复任务；开始调度后会自动保存。
                  </p>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
              <div className="flex items-center gap-2">
                <HugeiconsIcon
                  icon={CheckListIcon}
                  className="h-4 w-4 text-[var(--theme-accent)]"
                />
                <p className="text-sm font-medium text-[var(--theme-text)]">
                  Visible trace
                </p>
              </div>
              <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
                分配、接收、执行、阻塞、完成都在这里可见；raw logs
                收在更深层详情。
              </p>
            </div>

            <AdvancedToolsPanel />

            <AdapterHealthPanel adapters={props.adapters} />
          </div>
        </div>
      </div>
    </aside>
  )
}

function TeamRoomPanel({
  onRoomAction,
  room,
  roomActionMessage,
  roomActionPending,
}: {
  onRoomAction: (payload: RoomActionPayload) => void
  room: DispatcherAgentRoomProjection | null
  roomActionMessage: string
  roomActionPending: boolean
}) {
  const [noteText, setNoteText] = useState('')
  const [kanbanTaskId, setKanbanTaskId] = useState('')
  const [cronSchedule, setCronSchedule] = useState('')
  const rosterPreview = room?.roster.slice(0, 5) ?? []
  const recentTranscript = room?.transcript.slice(-4) ?? []
  const firstObjectionRunId =
    room?.openQuestions
      .flatMap((question) => question.refs)
      .find((ref) => ref.kind === 'run')?.id ?? ''
  const submitRoomAction = (
    payload: Omit<RoomActionPayload, 'text'> & { text?: string },
  ) => {
    const text = (payload.text ?? noteText).trim()
    if (!text) return
    onRoomAction({ ...payload, text })
    if (!payload.text) setNoteText('')
  }
  return (
    <section className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
      <div className="flex items-center gap-2">
        <HugeiconsIcon
          icon={UserGroupIcon}
          className="h-4 w-4 text-[var(--theme-accent)]"
        />
        <p className="text-sm font-medium text-[var(--theme-text)]">
          Team Room · R1
        </p>
        <span className="ml-auto text-xs text-[var(--theme-muted)]">
          {room ? room.status : '只读投影'}
        </span>
      </div>
      <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
        Mission record 投影成 roster / transcript / floor / decision 视图。
        这是只读协作视图，不新增写接口。
      </p>
      {room ? (
        <>
          <div className="mt-3 flex flex-wrap gap-2">
            {rosterPreview.map((participant) => (
              <span
                key={participant.id}
                className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]"
              >
                {participant.label} · {participant.status}
              </span>
            ))}
            {room.roster.length > rosterPreview.length ? (
              <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-bg)] px-2 py-1 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                +{room.roster.length - rosterPreview.length}
              </span>
            ) : null}
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-[var(--theme-muted-2)]">
            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                roster
              </p>
              <p className="mt-1 text-sm text-[var(--theme-text)]">
                {room.roster.length}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                transcript
              </p>
              <p className="mt-1 text-sm text-[var(--theme-text)]">
                {room.transcript.length}
              </p>
            </div>
            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2">
              <p className="text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                floor
              </p>
              <p className="mt-1 truncate text-sm text-[var(--theme-text)]">
                {room.floor.waitingFor || 'clear'}
              </p>
            </div>
          </div>

          <div className="mt-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
              Current floor
            </p>
            <p className="mt-1 text-sm text-[var(--theme-text)]">
              发言：{room.floor.currentSpeakerId || 'coordinator'}
            </p>
            <p className="mt-1 text-sm text-[var(--theme-muted-2)]">
              等待：{room.floor.waitingFor || 'none'} ·{' '}
              {room.floor.nextSuggestedAction}
            </p>
          </div>

          <div className="mt-3 space-y-2">
            {recentTranscript.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                    {item.speakerId} · {item.kind}
                  </p>
                  <span className="shrink-0 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                    {formatEventTime(item.at)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                  {item.text}
                </p>
              </article>
            ))}
            {room.openQuestions.length ? (
              <p className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                {room.openQuestions.length} 个待答问题 · {room.decisions.length}{' '}
                个决策
              </p>
            ) : null}
          </div>

          <div className="mt-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3">
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
              Human gate
            </p>
            <textarea
              value={noteText}
              onChange={(event) => setNoteText(event.target.value)}
              placeholder="补充 note、decision 或 objection，写回 Mission evidence…"
              className="mt-2 min-h-20 w-full resize-y rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-sm text-[var(--theme-text)] outline-none focus:border-[var(--theme-accent)]"
            />
            <div className="mt-2 flex flex-wrap gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={roomActionPending || !noteText.trim()}
                onClick={() => submitRoomAction({ kind: 'human-note' })}
                className="h-8 text-xs"
              >
                Add note
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={roomActionPending || !noteText.trim()}
                onClick={() => submitRoomAction({ kind: 'decision' })}
                className="h-8 text-xs"
              >
                Save decision
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={roomActionPending || !noteText.trim()}
                onClick={() =>
                  submitRoomAction({ adapterId: 'reviewer', kind: 'objection' })
                }
                className="h-8 text-xs"
              >
                Reviewer objection
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={
                  roomActionPending || !noteText.trim() || !firstObjectionRunId
                }
                onClick={() =>
                  submitRoomAction({
                    kind: 'resolve-objection',
                    runId: firstObjectionRunId,
                  })
                }
                className="h-8 text-xs"
              >
                Resolve objection
              </Button>
            </div>
            {roomActionMessage ? (
              <p className="mt-2 rounded-lg border border-[var(--theme-border)] px-2 py-1 text-xs text-[var(--theme-muted-2)]">
                {roomActionMessage}
              </p>
            ) : null}
          </div>

          <div className="mt-3 grid gap-2">
            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                Kanban reference
              </p>
              <div className="mt-2 flex gap-2">
                <Input
                  value={kanbanTaskId}
                  onChange={(event) => setKanbanTaskId(event.target.value)}
                  placeholder="Kanban task id"
                  className="h-8"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={roomActionPending || !kanbanTaskId.trim()}
                  onClick={() => {
                    onRoomAction({
                      kind: 'kanban-ref',
                      kanbanTaskId,
                      text: `Linked Kanban task ${kanbanTaskId}`,
                    })
                    setKanbanTaskId('')
                  }}
                  className="h-8 shrink-0 text-xs"
                >
                  Link
                </Button>
              </div>
            </div>
            <div className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                Cron draft
              </p>
              <div className="mt-2 flex gap-2">
                <Input
                  value={cronSchedule}
                  onChange={(event) => setCronSchedule(event.target.value)}
                  placeholder="每天 09:00 / 工作日 / RRULE draft"
                  className="h-8"
                />
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={roomActionPending || !cronSchedule.trim()}
                  onClick={() => {
                    onRoomAction({
                      kind: 'cron-draft',
                      cronSchedule,
                      text: `Create schedule draft for mission: ${room.title}`,
                    })
                    setCronSchedule('')
                  }}
                  className="h-8 shrink-0 text-xs"
                >
                  Draft
                </Button>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="mt-3 rounded-xl border border-dashed border-[var(--theme-border)] px-3 py-4 text-sm text-[var(--theme-muted)]">
          选中 Mission 后，这里会显示只读的 Team Room 投影。
        </div>
      )}
    </section>
  )
}

export function AdapterHealthPanel({
  adapters,
}: {
  adapters: Array<DispatcherAdapterProjection>
}) {
  return (
    <details className="group rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
      <summary className="flex cursor-pointer list-none items-center gap-2">
        <HugeiconsIcon
          icon={CommandLineIcon}
          className="h-4 w-4 text-[var(--theme-accent)]"
        />
        <p className="text-sm font-medium text-[var(--theme-text)]">
          高级能力与风险门禁
        </p>
        <span className="ml-auto text-xs text-[var(--theme-muted)]">
          {adapters.length || '…'} 个 Adapter
        </span>
      </summary>
      <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
        Swarm / Codex / Terminal / Browser / Finder / Memory / Automation / Trae
        CN / Cloud Code 仍可用，但默认作为 Dispatcher
        的执行能力，而不是第一入口。
      </p>
      <div className="mt-3 space-y-2">
        {adapters.length ? (
          adapters.slice(0, 8).map((adapter) => (
            <div
              key={adapter.manifest.id}
              className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium text-[var(--theme-text)]">
                  {adapter.manifest.label}
                </p>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em]',
                    adapterHealthClass(adapter.health.status),
                  )}
                >
                  {adapterTone(adapter.health.status)}
                </span>
              </div>
              <p className="mt-1 line-clamp-2 text-xs text-[var(--theme-muted-2)]">
                {adapter.manifest.kind} · risk{' '}
                {adapter.manifest.riskPolicy.defaultRisk} ·{' '}
                {adapter.health.message}
              </p>
            </div>
          ))
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-[var(--theme-border)] px-3 py-4 text-sm text-[var(--theme-muted)]">
            正在读取 adapter registry…
          </p>
        )}
      </div>
    </details>
  )
}
