import type {
  ApprovalRequest,
  ConductorResponse,
  DispatcherAdapterProjection,
  DispatcherMissionEvent,
  DispatcherMissionEvidence,
  DispatcherMissionRecord,
  DispatcherMissionRun,
  DispatcherMissionSummary,
  DispatcherProject,
  MissionAgent,
  MissionEvent,
  MissionState,
} from './dispatcher-types'

const STORAGE_KEY = 'hermes-dispatcher-selected-project'
const MISSION_STORAGE_KEY = 'hermes-dispatcher-selected-mission'
export const PROJECT_SELECTION_EMPTY_GRACE_MS = 1_200

export function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function projectBadgeLabel(project: DispatcherProject): string {
  if (project.hidden) return 'Hidden'
  if (project.pinned) return 'Pinned'
  return projectStatusLabel(project.status)
}

export function projectStatusLabel(
  status: DispatcherProject['status'],
): string {
  switch (status) {
    case 'active':
      return '当前'
    case 'recent':
      return '最近'
    case 'saved':
      return '已保存'
    case 'detected':
      return '发现'
    default:
      return '未知'
  }
}

export function projectPriority(project: DispatcherProject): number {
  if (project.hidden) return -1000
  let score = project.score ?? 0
  if (project.pinned) score += 500
  if (project.hasGit) score += 120
  if (project.hasPackageJson) score += 80
  if (project.hasStrongProjectFiles) score += 80
  if (project.hasWorkspaceFiles) score += 40
  if (project.isPrimary && !project.hasGit && !project.hasPackageJson)
    score -= 600
  if (project.path.includes('/Documents/Projects/')) score += 60
  return score
}

export function projectConfidenceLabel(project: DispatcherProject): string {
  if (project.pinned) return '高频项目'
  if (project.hasGit && project.hasPackageJson) return '代码项目'
  if (project.hasGit) return 'Git 项目'
  if (project.isPrimary) return '当前工作区'
  return '候选项目'
}

export function selectDefaultProjectId(
  projects: Array<DispatcherProject>,
  savedProjectId = '',
): string {
  if (projects.length === 0) return ''
  return (
    (savedProjectId &&
      projects.find((project) => project.id === savedProjectId)?.id) ||
    projects.find((project) => project.pinned)?.id ||
    projects.find(
      (project) =>
        project.hasGit &&
        project.hasPackageJson &&
        project.path.includes('/Documents/Projects/'),
    )?.id ||
    projects.find((project) => project.hasGit && project.hasPackageJson)?.id ||
    projects.find(
      (project) =>
        project.hasGit && project.path.includes('/Documents/Projects/'),
    )?.id ||
    projects.find((project) => project.hasGit)?.id ||
    projects.find((project) => project.hasStrongProjectFiles)?.id ||
    projects.find(
      (project) =>
        project.isPrimary && (project.hasGit || project.hasPackageJson),
    )?.id ||
    projects[0]?.id ||
    ''
  )
}

export function adapterTone(
  status: DispatcherAdapterProjection['health']['status'],
): string {
  switch (status) {
    case 'available':
      return '可用'
    case 'degraded':
      return '降级'
    default:
      return '不可用'
  }
}

export function agentStatusClass(status: MissionAgent['status']): string {
  switch (status) {
    case 'Running':
      return 'border-sky-300 bg-sky-50 text-sky-800 dark:border-sky-700 dark:bg-sky-950/40 dark:text-sky-300'
    case 'Blocked':
      return 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
    case 'Done':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
    case 'Accepted':
      return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
    default:
      return 'border-[var(--theme-border)] bg-[var(--theme-card2)] text-[var(--theme-muted)]'
  }
}

export function adapterHealthClass(
  status: DispatcherAdapterProjection['health']['status'],
): string {
  switch (status) {
    case 'available':
      return 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
    case 'degraded':
      return 'border-amber-300 bg-amber-50 text-amber-800 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-300'
    default:
      return 'border-rose-300 bg-rose-50 text-rose-800 dark:border-rose-700 dark:bg-rose-950/40 dark:text-rose-300'
  }
}

export function countActiveAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) =>
    ['Assigned', 'Accepted', 'Running', 'Queued'].includes(agent.status),
  ).length
}

export function countBlockedAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) => agent.status === 'Blocked').length
}

export function countDoneAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) => agent.status === 'Done').length
}

export function needsUserIntervention(mission: MissionState | null): boolean {
  if (!mission) return false
  return mission.status === 'blocked' || countBlockedAgents(mission.agents) > 0
}

export function approvalLabel(adapterId: string): string {
  switch (adapterId) {
    case 'codex':
      return 'Codex Goal Runner'
    case 'browser':
      return 'Browser / Chrome'
    case 'trae-cn':
      return 'Trae CN'
    case 'terminal':
      return 'Terminal'
    case 'finder':
      return 'Finder / Files'
    default:
      return adapterId || 'Adapter'
  }
}

export function approvalActionForRun(run: DispatcherMissionRun): string {
  if (run.adapterId === 'codex' && run.id.includes('goal-runner')) {
    return 'codex-goal-runner'
  }
  if (run.adapterId === 'codex') return 'codex-execution'
  if (run.adapterId === 'browser') return 'browser-submit'
  if (run.adapterId === 'trae-cn') return 'external-send'
  if (run.adapterId === 'terminal') return 'terminal-write'
  if (run.adapterId === 'finder') return 'file-change'
  return 'adapter-action'
}

export function buildApprovalRequests(
  mission: MissionState | null,
): Array<ApprovalRequest> {
  if (!mission) return []
  return (mission.runs ?? [])
    .filter((run) => run.status === 'blocked' && run.adapterId === 'codex')
    .map((run) => ({
      id: `${mission.id}-${run.id}-approval`,
      missionId: mission.id,
      runId: run.id,
      adapterId: run.adapterId,
      label: run.label || approvalLabel(run.adapterId),
      action: approvalActionForRun(run),
      summary: run.rationale || run.evidence || run.task,
      risk:
        run.adapterId === 'codex' || run.adapterId === 'browser'
          ? 'high'
          : 'medium',
    }))
}

export function readStoredProjectId(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function storeProjectId(projectId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, projectId)
  } catch {
    // Ignore storage failures in private or restricted browser contexts.
  }
}

export function readStoredMissionId(): string {
  try {
    return window.localStorage.getItem(MISSION_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

export function storeMissionId(missionId: string): void {
  try {
    window.localStorage.setItem(MISSION_STORAGE_KEY, missionId)
  } catch {
    // Ignore storage failures in private or restricted browser contexts.
  }
}

export function stableHash(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

export function makeStableId(...parts: Array<string>): string {
  return stableHash(parts.join('|'))
}

export function buildDefaultPlan(): Array<string> {
  return [
    '理解项目上下文',
    '拆分为可执行子任务',
    '选择 Codex / Trae / Browser / Finder / Memory 等能力',
    '派发并跟踪 Agent 进度',
    '收敛为可审计结果',
  ]
}

export function buildMissionAgents(
  response: ConductorResponse,
): Array<MissionAgent> {
  if (Array.isArray(response.assignments) && response.assignments.length > 0) {
    return response.assignments.map((item, index) => ({
      id: item.workerId || `agent-${index + 1}`,
      name: item.workerId,
      status: item.reviewRequired
        ? 'Queued'
        : item.direct
          ? 'Running'
          : 'Accepted',
      task: item.task,
      evidence: item.rationale,
      source: response.mode || 'conductor',
    }))
  }

  const missionAssignments = response.mission?.assignments ?? []
  if (missionAssignments.length > 0) {
    return missionAssignments.map((item) => ({
      id: item.workerId,
      name: item.workerId,
      status:
        item.state === 'done' || item.state === 'complete'
          ? 'Done'
          : item.state === 'blocked'
            ? 'Blocked'
            : item.state === 'running'
              ? 'Running'
              : 'Accepted',
      task: item.task,
      evidence: item.checkpoint?.result || item.checkpoint?.blocker || '',
      source: response.mode || 'mission',
    }))
  }

  return [
    {
      id: 'hermes',
      name: 'Hermes',
      status: 'Accepted',
      task: '分析任务并生成调度计划',
      evidence: '等待任务输入',
      source: 'system',
    },
  ]
}

export function buildMissionEvents(
  objective: string,
  response: ConductorResponse | null,
): Array<MissionEvent> {
  const now = new Date().toISOString()
  const events: Array<MissionEvent> = [
    {
      id: `received-${makeStableId(objective || 'empty', now)}`,
      at: now,
      type: 'received',
      title: 'Mission received',
      detail: objective || 'Waiting for input',
    },
  ]
  if (response?.mode) {
    events.push({
      id: `mode-${makeStableId(response.mode, now)}`,
      at: now,
      type: 'dispatch_mode',
      title: 'Dispatch mode selected',
      detail: response.mode,
    })
  }
  for (const item of response?.assignments ?? []) {
    events.push({
      id: `assignment-${makeStableId(item.workerId, item.task, now)}`,
      at: now,
      type: 'assignment',
      title: `Assigned ${item.workerId}`,
      detail: item.rationale,
      data: { workerId: item.workerId, task: item.task },
    })
  }
  return events
}

export function formatEventTime(value: string): string {
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return value
  return new Date(parsed).toLocaleTimeString()
}

export function makeMissionId(
  project: DispatcherProject,
  objective: string,
): string {
  return `mission-${Date.now()}-${makeStableId(project.id, objective)}`
}

export function agentStatusToRunStatus(
  status: MissionAgent['status'],
): DispatcherMissionRun['status'] {
  switch (status) {
    case 'Queued':
      return 'queued'
    case 'Assigned':
      return 'assigned'
    case 'Running':
      return 'running'
    case 'Blocked':
      return 'blocked'
    case 'Done':
      return 'done'
    default:
      return 'accepted'
  }
}

export function runStatusToAgentStatus(
  status: DispatcherMissionRun['status'],
): MissionAgent['status'] {
  switch (status) {
    case 'queued':
      return 'Queued'
    case 'assigned':
      return 'Assigned'
    case 'running':
      return 'Running'
    case 'blocked':
      return 'Blocked'
    case 'done':
      return 'Done'
    default:
      return 'Accepted'
  }
}

export function missionToSnapshot(mission: MissionState): {
  summary: DispatcherMissionSummary
  events: Array<DispatcherMissionEvent>
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
} {
  const runs =
    mission.runs ??
    mission.agents.map((agent) => ({
      id: `${mission.id}-${agent.id}`,
      adapterId: agent.source || agent.id,
      label: agent.name,
      status: agentStatusToRunStatus(agent.status),
      task: agent.task,
      rationale: agent.evidence,
      evidence: agent.evidence,
      updatedAt: mission.updatedAt,
    }))
  const evidence = mission.evidence ?? []

  return {
    summary: {
      id: mission.id,
      projectId: mission.projectId,
      projectName: mission.projectName,
      projectPath: mission.projectPath,
      title: mission.title,
      objective: mission.objective,
      status: mission.status,
      mode: mission.mode,
      missionId: mission.missionId,
      currentRound: 1,
      createdAt: mission.createdAt,
      updatedAt: mission.updatedAt,
      result: mission.result,
      error: mission.error,
      plan: mission.plan,
      agentCount: mission.agents.length,
      runCount: runs.length,
      evidenceCount: evidence.length,
    },
    events: mission.events,
    runs,
    evidence,
  }
}

export function recordToMissionState(
  record: DispatcherMissionRecord,
): MissionState {
  const { summary } = record
  return {
    id: summary.id,
    projectId: summary.projectId,
    title: summary.title,
    projectName: summary.projectName,
    projectPath: summary.projectPath,
    objective: summary.objective,
    status: summary.status,
    mode: summary.mode,
    missionId: summary.missionId,
    error: summary.error,
    plan: summary.plan,
    agents: record.runs.map((run) => ({
      id: run.id,
      name: run.label || run.adapterId,
      status: runStatusToAgentStatus(run.status),
      task: run.task,
      evidence: run.evidence || run.rationale,
      source: run.adapterId,
    })),
    events: record.events,
    runs: record.runs,
    evidence: record.evidence,
    result: summary.result,
    createdAt: summary.createdAt,
    updatedAt: summary.updatedAt,
  }
}

export function runsToMissionAgents(
  runs: Array<DispatcherMissionRun>,
): Array<MissionAgent> {
  return runs.map((run) => ({
    id: run.id,
    name: run.label || run.adapterId,
    status: runStatusToAgentStatus(run.status),
    task: run.task,
    evidence: run.evidence || run.rationale,
    source: run.adapterId,
  }))
}

export async function persistMissionState(
  mission: MissionState,
): Promise<void> {
  const res = await fetch('/api/dispatcher-missions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(missionToSnapshot(mission)),
  })
  if (!res.ok) throw new Error(`mission persist ${res.status}`)
}
