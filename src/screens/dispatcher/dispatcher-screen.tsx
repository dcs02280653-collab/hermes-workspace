import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  Alert02Icon,
  Building01Icon,
  CheckListIcon,
  Clock01Icon,
  CommandLineIcon,
  Layers01Icon,
  Rocket01Icon,
  Search01Icon,
  UserGroupIcon,
} from '@hugeicons/core-free-icons'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

type DispatcherProject = {
  id: string
  name: string
  path: string
  source: string
  status: 'active' | 'recent' | 'saved' | 'detected' | 'unknown'
  hasGit: boolean
  hasPackageJson: boolean
  hasWorkspaceFiles?: boolean
  hasStrongProjectFiles?: boolean
  score?: number
  reasons?: Array<string>
  notes?: string
  isPrimary?: boolean
  pinned?: boolean
  hidden?: boolean
  group?: string
}

type DispatcherProjectsResponse = {
  ok?: boolean
  projects?: Array<DispatcherProject>
  activePath?: string
  checkedAt?: number
  hiddenCount?: number
}

type DispatcherMissionSummary = {
  id: string
  projectId: string
  projectName: string
  projectPath: string
  title: string
  objective: string
  status:
    | 'draft'
    | 'dispatching'
    | 'running'
    | 'blocked'
    | 'done'
    | 'failed'
    | 'paused'
    | 'cancelled'
  mode?: string
  missionId?: string
  currentRound: number
  createdAt: string
  updatedAt: string
  result?: string
  error?: string
  plan: Array<string>
  agentCount: number
  runCount: number
  evidenceCount: number
}

type DispatcherMissionEvent = {
  id: string
  at: string
  type: 'received' | 'dispatch_mode' | 'assignment' | 'poll' | 'note'
  title: string
  detail: string
  data?: Record<string, unknown>
}

type DispatcherMissionRun = {
  id: string
  adapterId: string
  label: string
  status:
    | 'queued'
    | 'assigned'
    | 'accepted'
    | 'running'
    | 'blocked'
    | 'done'
    | 'failed'
    | 'cancelled'
  task: string
  rationale?: string
  evidence?: string
  updatedAt: string
}

type DispatcherMissionEvidence = {
  id: string
  kind:
    | 'file'
    | 'command'
    | 'http'
    | 'browser'
    | 'screenshot'
    | 'log'
    | 'test'
    | 'memory'
    | 'decision'
    | 'approval'
  title: string
  summary: string
  uri?: string
  createdAt: string
  metadata?: Record<string, unknown>
}

type DispatcherMissionRecord = {
  summary: DispatcherMissionSummary
  events: Array<DispatcherMissionEvent>
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
}

type MissionAgent = {
  id: string
  name: string
  status: 'Assigned' | 'Accepted' | 'Running' | 'Blocked' | 'Done' | 'Queued'
  task: string
  evidence?: string
  source?: string
}

type MissionEvent = {
  id: string
  at: string
  type: 'received' | 'dispatch_mode' | 'assignment' | 'poll' | 'note'
  title: string
  detail: string
  data?: Record<string, unknown>
}

type MissionState = {
  id: string
  projectId: string
  title: string
  projectName: string
  projectPath: string
  objective: string
  status:
    | 'draft'
    | 'dispatching'
    | 'running'
    | 'blocked'
    | 'done'
    | 'failed'
    | 'paused'
    | 'cancelled'
  mode?: string
  missionId?: string
  error?: string
  plan: Array<string>
  agents: Array<MissionAgent>
  events: Array<MissionEvent>
  runs?: Array<DispatcherMissionRun>
  evidence?: Array<DispatcherMissionEvidence>
  result?: string
  createdAt: string
  updatedAt: string
}

type DispatcherMissionsResponse = {
  ok?: boolean
  missions?: Array<DispatcherMissionSummary>
}

type DispatcherMissionDetailResponse = {
  ok?: boolean
  record?: DispatcherMissionRecord
}

type DispatcherMissionPersistResponse = {
  ok?: boolean
  record?: DispatcherMissionRecord
}

type DispatcherAdapterProjection = {
  manifest: {
    id: string
    label: string
    kind: string
    description: string
    enabled: boolean
    capabilities: Array<{ id: string; label: string }>
    riskPolicy: {
      defaultRisk: 'low' | 'medium' | 'high'
      requiresApprovalFor: Array<string>
      secretRedaction: 'required'
    }
  }
  health: {
    status: 'available' | 'degraded' | 'unavailable'
    checkedAt: string
    message: string
    evidence?: string
  }
}

type DispatcherAdaptersResponse = {
  ok?: boolean
  adapters?: Array<DispatcherAdapterProjection>
}

type DispatcherMvpRunsResponse = {
  ok?: boolean
  runs?: Array<DispatcherMissionRun>
  evidence?: Array<DispatcherMissionEvidence>
  error?: string
}

type DispatcherExtendedRunsResponse = DispatcherMvpRunsResponse

type DispatcherApprovalDecisionResponse = {
  ok?: boolean
  approval?: {
    id: string
    decision: 'approved' | 'denied'
    summary: string
  }
  record?: DispatcherMissionRecord
  error?: string
}

type ApprovalRequest = {
  id: string
  missionId: string
  runId: string
  adapterId: string
  label: string
  action: string
  summary: string
  risk: 'medium' | 'high'
}

type ConductorResponse = {
  ok?: boolean
  mode?: string
  missionId?: string
  jobName?: string
  jobId?: string
  warnings?: Array<string>
  assignments?: Array<{
    workerId: string
    task: string
    rationale: string
    direct?: boolean
    reviewRequired?: boolean
  }>
  mission?: {
    id?: string
    name?: string
    status?: string
    lines?: Array<string>
    assignments?: Array<{
      workerId: string
      task: string
      state?: string
      checkpoint?: { result?: string; blocker?: string }
    }>
  }
  error?: string
}

const STORAGE_KEY = 'hermes-dispatcher-selected-project'
const MISSION_STORAGE_KEY = 'hermes-dispatcher-selected-mission'
const PROJECT_SELECTION_EMPTY_GRACE_MS = 1_200

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function projectBadgeLabel(project: DispatcherProject): string {
  if (project.hidden) return 'Hidden'
  if (project.pinned) return 'Pinned'
  return projectStatusLabel(project.status)
}

function projectStatusLabel(status: DispatcherProject['status']): string {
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

function projectPriority(project: DispatcherProject): number {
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

function projectConfidenceLabel(project: DispatcherProject): string {
  if (project.pinned) return '高频项目'
  if (project.hasGit && project.hasPackageJson) return '代码项目'
  if (project.hasGit) return 'Git 项目'
  if (project.isPrimary) return '当前工作区'
  return '候选项目'
}

function selectDefaultProjectId(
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
    projects.find(
      (project) => project.hasGit && project.hasPackageJson,
    )?.id ||
    projects.find(
      (project) =>
        project.hasGit && project.path.includes('/Documents/Projects/'),
    )?.id ||
    projects.find((project) => project.hasGit)?.id ||
    projects.find((project) => project.hasStrongProjectFiles)?.id ||
    projects.find(
      (project) => project.isPrimary && (project.hasGit || project.hasPackageJson),
    )?.id ||
    projects[0]?.id ||
    ''
  )
}

function adapterTone(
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

function agentStatusClass(status: MissionAgent['status']): string {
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

function adapterHealthClass(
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

function countActiveAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) =>
    ['Assigned', 'Accepted', 'Running', 'Queued'].includes(agent.status),
  ).length
}

function countBlockedAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) => agent.status === 'Blocked').length
}

function countDoneAgents(agents: Array<MissionAgent>): number {
  return agents.filter((agent) => agent.status === 'Done').length
}

function needsUserIntervention(mission: MissionState | null): boolean {
  if (!mission) return false
  return mission.status === 'blocked' || countBlockedAgents(mission.agents) > 0
}

function approvalLabel(adapterId: string): string {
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

function approvalActionForRun(run: DispatcherMissionRun): string {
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

function buildApprovalRequests(mission: MissionState | null): Array<ApprovalRequest> {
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
      risk: run.adapterId === 'codex' || run.adapterId === 'browser' ? 'high' : 'medium',
    }))
}

function readStoredProjectId(): string {
  try {
    return window.localStorage.getItem(STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function storeProjectId(projectId: string): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, projectId)
  } catch {
    // Ignore storage failures in private or restricted browser contexts.
  }
}

function readStoredMissionId(): string {
  try {
    return window.localStorage.getItem(MISSION_STORAGE_KEY) || ''
  } catch {
    return ''
  }
}

function storeMissionId(missionId: string): void {
  try {
    window.localStorage.setItem(MISSION_STORAGE_KEY, missionId)
  } catch {
    // Ignore storage failures in private or restricted browser contexts.
  }
}

function stableHash(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(36)
}

function makeStableId(...parts: Array<string>): string {
  return stableHash(parts.join('|'))
}

function buildDefaultPlan(): Array<string> {
  return [
    '理解项目上下文',
    '拆分为可执行子任务',
    '选择 Codex / Trae / Browser / Finder / Memory 等能力',
    '派发并跟踪 Agent 进度',
    '收敛为可审计结果',
  ]
}

function buildMissionAgents(response: ConductorResponse): Array<MissionAgent> {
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

function buildMissionEvents(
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

function formatEventTime(value: string): string {
  const parsed = Date.parse(value)
  if (!Number.isFinite(parsed)) return value
  return new Date(parsed).toLocaleTimeString()
}

function makeMissionId(project: DispatcherProject, objective: string): string {
  return `mission-${Date.now()}-${makeStableId(project.id, objective)}`
}

function agentStatusToRunStatus(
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

function runStatusToAgentStatus(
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

function missionToSnapshot(mission: MissionState): {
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

function recordToMissionState(record: DispatcherMissionRecord): MissionState {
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

function runsToMissionAgents(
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

async function persistMissionState(mission: MissionState): Promise<void> {
  const res = await fetch('/api/dispatcher-missions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(missionToSnapshot(mission)),
  })
  if (!res.ok) throw new Error(`mission persist ${res.status}`)
}

export function DispatcherScreen() {
  const queryClient = useQueryClient()
  const [objective, setObjective] = useState('')
  const [selectedProjectId, setSelectedProjectId] = useState('')
  const [projectFilter, setProjectFilter] = useState('')
  const [customPath, setCustomPath] = useState('')
  const [customName, setCustomName] = useState('')
  const [showHiddenProjects, setShowHiddenProjects] = useState(false)
  const [selectedMissionId, setSelectedMissionId] = useState('')
  const [mission, setMission] = useState<MissionState | null>(null)
  const [projectSelectionGraceElapsed, setProjectSelectionGraceElapsed] =
    useState(false)
  const [approvalMessage, setApprovalMessage] = useState('')
  const projectsQuery = useQuery({
    queryKey: ['dispatcher', 'projects'],
    queryFn: async (): Promise<DispatcherProjectsResponse> => {
      const res = await fetch('/api/dispatcher-projects', { cache: 'no-store' })
      if (!res.ok) throw new Error(`projects ${res.status}`)
      return (await res.json()) as DispatcherProjectsResponse
    },
    staleTime: 20_000,
  })

  const missionsQuery = useQuery({
    queryKey: ['dispatcher', 'missions'],
    queryFn: async (): Promise<DispatcherMissionsResponse> => {
      const res = await fetch('/api/dispatcher-missions?limit=30', {
        cache: 'no-store',
      })
      if (!res.ok) throw new Error(`missions ${res.status}`)
      return (await res.json()) as DispatcherMissionsResponse
    },
    staleTime: 10_000,
  })

  const missionDetailQuery = useQuery({
    queryKey: ['dispatcher', 'mission', selectedMissionId],
    enabled: Boolean(selectedMissionId) && selectedMissionId !== mission?.id,
    queryFn: async (): Promise<DispatcherMissionDetailResponse> => {
      const res = await fetch(
        `/api/dispatcher-missions/${encodeURIComponent(selectedMissionId)}`,
        { cache: 'no-store' },
      )
      if (!res.ok) throw new Error(`mission ${res.status}`)
      return (await res.json()) as DispatcherMissionDetailResponse
    },
    staleTime: 5_000,
  })

  const adaptersQuery = useQuery({
    queryKey: ['dispatcher', 'adapters'],
    queryFn: async (): Promise<DispatcherAdaptersResponse> => {
      const res = await fetch('/api/dispatcher/adapters', { cache: 'no-store' })
      if (!res.ok) throw new Error(`adapters ${res.status}`)
      return (await res.json()) as DispatcherAdaptersResponse
    },
    staleTime: 30_000,
  })

  const projects = projectsQuery.data?.projects ?? []
  const visibleProjects = useMemo(() => {
    const base = showHiddenProjects
      ? projects
      : projects.filter((project) => !project.hidden)
    return [...base].sort((a, b) => projectPriority(b) - projectPriority(a))
  }, [projects, showHiddenProjects])

  const missionSummaries = missionsQuery.data?.missions ?? []
  const adapters = adaptersQuery.data?.adapters ?? []
  const projectsLoading = projectsQuery.isLoading || projectsQuery.isFetching
  const projectSelectionPending =
    !selectedProjectId && projectsLoading && !projectSelectionGraceElapsed

  useEffect(() => {
    if (selectedMissionId || missionSummaries.length === 0) return
    const saved = readStoredMissionId()
    const next =
      (saved && missionSummaries.find((item) => item.id === saved)?.id) ||
      missionSummaries[0]?.id ||
      ''
    if (next) setSelectedMissionId(next)
  }, [missionSummaries, selectedMissionId])

  useEffect(() => {
    const record = missionDetailQuery.data?.record
    if (!record) return
    setMission(recordToMissionState(record))
  }, [missionDetailQuery.data?.record])

  useEffect(() => {
    if (!selectedMissionId) return
    storeMissionId(selectedMissionId)
  }, [selectedMissionId])

  useEffect(() => {
    if (selectedProjectId) return
    const saved = readStoredProjectId()
    const next = selectDefaultProjectId(visibleProjects, saved)
    if (next) setSelectedProjectId(next)
  }, [selectedProjectId, visibleProjects])

  useEffect(() => {
    if (selectedProjectId || projectSelectionGraceElapsed) return undefined
    const timer = window.setTimeout(
      () => setProjectSelectionGraceElapsed(true),
      PROJECT_SELECTION_EMPTY_GRACE_MS,
    )
    return () => window.clearTimeout(timer)
  }, [projectSelectionGraceElapsed, selectedProjectId])

  const selectedProject = useMemo(
    (): DispatcherProject | undefined =>
      visibleProjects.find((project) => project.id === selectedProjectId) ??
      visibleProjects.at(0),
    [selectedProjectId, visibleProjects],
  )
  const missionProjectLabel = projectSelectionPending
    ? '正在识别项目…'
    : selectedProject?.name || '未选择项目'
  const missionProjectPathLabel = projectSelectionPending
    ? '正在加载最近项目与代码仓库'
    : selectedProject?.path || '请选择一个项目开始'

  useEffect(() => {
    if (!selectedProjectId) return
    storeProjectId(selectedProjectId)
  }, [selectedProjectId])

  useEffect(() => {
    if (!selectedProjectId) return
    if (visibleProjects.some((project) => project.id === selectedProjectId))
      return
    setSelectedProjectId(visibleProjects[0]?.id || '')
  }, [selectedProjectId, visibleProjects])

  const filteredProjects = useMemo(() => {
    const text = projectFilter.trim().toLowerCase()
    if (!text) return visibleProjects
    return visibleProjects.filter((project) => {
      const blob =
        `${project.name} ${project.path} ${project.source} ${(project.reasons ?? []).join(' ')}`.toLowerCase()
      return blob.includes(text)
    })
  }, [projectFilter, visibleProjects])

  const currentProjectMissions = useMemo(
    () =>
      missionSummaries
        .filter(
          (item) => !selectedProjectId || item.projectId === selectedProjectId,
        )
        .slice(0, 6),
    [missionSummaries, selectedProjectId],
  )

  const activeAgentCount = mission ? countActiveAgents(mission.agents) : 0
  const blockedAgentCount = mission ? countBlockedAgents(mission.agents) : 0
  const doneAgentCount = mission ? countDoneAgents(mission.agents) : 0
  const evidenceCount = mission?.evidence?.length ?? 0
  const runCount = mission?.runs?.length ?? mission?.agents.length ?? 0
  const interventionNeeded = needsUserIntervention(mission)
  const approvalRequests = useMemo(() => buildApprovalRequests(mission), [mission])

  const projectPreferenceMutation = useMutation({
    mutationFn: async (input: {
      projectId: string
      pinned?: boolean
      hidden?: boolean
      group?: string | null
    }) => {
      const res = await fetch('/api/dispatcher-projects', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || `preference ${res.status}`)
      return text
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ['dispatcher', 'projects'],
      })
    },
  })

  const createProjectMutation = useMutation({
    mutationFn: async () => {
      const path = customPath.trim()
      const name = customName.trim()
      if (!path) throw new Error('project path required')
      const res = await fetch('/api/workspace', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, name: name || undefined }),
      })
      const text = await res.text()
      if (!res.ok) throw new Error(text || `workspace ${res.status}`)
      return text
    },
    onSuccess: async () => {
      setCustomPath('')
      setCustomName('')
      await queryClient.invalidateQueries({
        queryKey: ['dispatcher', 'projects'],
      })
    },
  })

  const applyMission = (next: MissionState) => {
    setMission(next)
    setSelectedMissionId(next.id)
    storeMissionId(next.id)
    void persistMissionState(next)
      .then(() =>
        queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] }),
      )
      .catch(() => {
        // Mission persistence is recovery support; do not block the live dispatch UI on transient write errors.
      })
  }

  const approvalDecisionMutation = useMutation({
    mutationFn: async (input: {
      request: ApprovalRequest
      decision: 'approved' | 'denied'
    }) => {
      const res = await fetch(
        `/api/dispatcher/approvals/${encodeURIComponent(input.request.id)}/decide`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            missionId: input.request.missionId,
            runId: input.request.runId,
            adapterId: input.request.adapterId,
            action: input.request.action,
            decision: input.decision,
          }),
        },
      )
      const body = (await res.json().catch(() => ({}))) as DispatcherApprovalDecisionResponse
      if (!res.ok || !body.ok || !body.record) {
        throw new Error(body.error || `approval ${res.status}`)
      }
      return body
    },
    onSuccess: async (body) => {
      if (body.record) {
        setMission(recordToMissionState(body.record))
        setSelectedMissionId(body.record.summary.id)
      }
      setApprovalMessage(body.approval?.summary || '审批已记录')
      await queryClient.invalidateQueries({ queryKey: ['dispatcher', 'missions'] })
    },
    onError: (error) => {
      setApprovalMessage(error instanceof Error ? error.message : String(error))
    },
  })

  const dispatchMutation = useMutation({
    mutationFn: async () => {
      const project = selectedProject
      const trimmedObjective = objective.trim()
      if (!project) throw new Error('请选择一个项目')
      if (!trimmedObjective) throw new Error('请输入任务目标')
      const now = new Date().toISOString()

      const draft: MissionState = {
        id: makeMissionId(project, trimmedObjective),
        projectId: project.id,
        title: `Mission · ${project.name}`,
        projectName: project.name,
        projectPath: project.path,
        objective: trimmedObjective,
        status: 'dispatching',
        plan: buildDefaultPlan(),
        agents: [
          {
            id: 'hermes',
            name: 'Hermes',
            status: 'Running',
            task: '分析任务并生成调度计划',
            evidence: 'Dispatch requested',
            source: 'system',
          },
        ],
        events: [
          {
            id: `queued-${makeStableId(project.id, trimmedObjective, now)}`,
            at: now,
            type: 'received',
            title: 'Queued',
            detail: `Project: ${project.name}`,
            data: { projectId: project.id },
          },
        ],
        createdAt: now,
        updatedAt: now,
      }
      applyMission(draft)

      const res = await fetch('/api/conductor-spawn', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          goal: trimmedObjective,
          projectsDir: project.path,
          maxParallel: 3,
          supervised: false,
        }),
      })
      const data = (await res.json()) as ConductorResponse
      if (!res.ok || data.error || !data.ok) {
        throw new Error(data.error || `dispatch ${res.status}`)
      }
      const mvpRes = await fetch('/api/dispatcher/mvp-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: draft.id,
          objective: trimmedObjective,
          projectId: project.id,
          projectName: project.name,
          projectPath: project.path,
        }),
      }).catch(() => null)
      const mvp = mvpRes?.ok
        ? ((await mvpRes.json()) as DispatcherMvpRunsResponse)
        : ({
            ok: false,
            runs: [],
            evidence: [],
          } satisfies DispatcherMvpRunsResponse)
      const extendedRes = await fetch('/api/dispatcher/extended-runs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          missionId: draft.id,
          objective: trimmedObjective,
          projectId: project.id,
          projectName: project.name,
          projectPath: project.path,
        }),
      }).catch(() => null)
      const extended = extendedRes?.ok
        ? ((await extendedRes.json()) as DispatcherExtendedRunsResponse)
        : ({
            ok: false,
            runs: [],
            evidence: [],
          } satisfies DispatcherExtendedRunsResponse)
      return { data, draft, extended, mvp }
    },
    onSuccess: ({ data, draft, extended, mvp }) => {
      const project = selectedProject
      const now = new Date().toISOString()
      const conductorAgents = buildMissionAgents(data)
      const adapterRuns = [...(mvp.runs ?? []), ...(extended.runs ?? [])]
      const adapterAgents = runsToMissionAgents(adapterRuns)
      const next: MissionState = {
        id: draft.id,
        projectId: draft.projectId,
        title: data.jobName || `Mission · ${project?.name || 'Project'}`,
        projectName: project?.name || '',
        projectPath: project?.path || '',
        objective: objective.trim(),
        status:
          data.mission?.status === 'blocked'
            ? 'blocked'
            : data.mission?.status === 'completed'
              ? 'done'
              : 'running',
        mode: data.mode,
        missionId: data.missionId,
        plan: buildDefaultPlan(),
        agents: [...conductorAgents, ...adapterAgents],
        events: buildMissionEvents(objective.trim(), data),
        runs: [
          ...conductorAgents.map((agent) => ({
            id: `${draft.id}-${agent.id}`,
            adapterId: agent.source || agent.id,
            label: agent.name,
            status: agentStatusToRunStatus(agent.status),
            task: agent.task,
            rationale: agent.evidence,
            evidence: agent.evidence,
            updatedAt: now,
          })),
          ...adapterRuns,
        ],
        evidence: [...(mvp.evidence ?? []), ...(extended.evidence ?? [])],
        result:
          data.mission?.lines?.slice(-8).join('\n') || 'Dispatch accepted',
        createdAt: draft.createdAt,
        updatedAt: now,
      }
      applyMission(next)
    },
    onError: (error) => {
      const now = new Date().toISOString()
      setMission((current) => {
        const fallbackProject = selectedProject
        const next: MissionState = current
          ? {
              ...current,
              status: 'failed',
              error: error instanceof Error ? error.message : String(error),
              updatedAt: now,
            }
          : {
              id: fallbackProject
                ? makeMissionId(fallbackProject, objective.trim() || 'failed')
                : `mission-${Date.now()}`,
              projectId: fallbackProject?.id || 'unknown',
              title: 'Mission',
              projectName: fallbackProject?.name || '',
              projectPath: fallbackProject?.path || '',
              objective: objective.trim(),
              status: 'failed',
              plan: buildDefaultPlan(),
              agents: [],
              events: [],
              error: error instanceof Error ? error.message : String(error),
              createdAt: now,
              updatedAt: now,
            }
        void persistMissionState(next)
          .then(() =>
            queryClient.invalidateQueries({
              queryKey: ['dispatcher', 'missions'],
            }),
          )
          .catch(() => {})
        return next
      })
    },
  })

  useEffect(() => {
    const missionId = mission?.missionId
    if (!missionId) return undefined
    let cancelled = false
    const poll = async () => {
      try {
        const res = await fetch(
          `/api/conductor-spawn?missionId=${encodeURIComponent(missionId)}&lines=60`,
          { cache: 'no-store' },
        )
        if (!res.ok) return
        const data = (await res.json()) as ConductorResponse
        if (cancelled || !data.ok) return
        setMission((current) => {
          if (!current || current.missionId !== missionId) return current
          const updatedAt = new Date().toISOString()
          const conductorAgents = buildMissionAgents(data)
          const retainedAdapterAgents = current.agents.filter(
            (agent) =>
              agent.source === 'codex' ||
              agent.source === 'terminal' ||
              agent.source === 'browser' ||
              agent.source === 'finder' ||
              agent.source === 'memory' ||
              agent.source === 'trae-cn',
          )
          const next: MissionState = {
            ...current,
            status:
              data.mission?.status === 'blocked'
                ? 'blocked'
                : data.mission?.status === 'completed'
                  ? 'done'
                  : 'running',
            agents: [...conductorAgents, ...retainedAdapterAgents],
            events: buildMissionEvents(current.objective, data),
            runs: [
              ...conductorAgents.map((agent) => ({
                id: `${current.id}-${agent.id}`,
                adapterId: agent.source || agent.id,
                label: agent.name,
                status: agentStatusToRunStatus(agent.status),
                task: agent.task,
                rationale: agent.evidence,
                evidence: agent.evidence,
                updatedAt,
              })),
              ...(current.runs ?? []).filter(
                (run) =>
                  run.adapterId === 'codex' ||
                  run.adapterId === 'terminal' ||
                  run.adapterId === 'browser' ||
                  run.adapterId === 'finder' ||
                  run.adapterId === 'memory' ||
                  run.adapterId === 'trae-cn',
              ),
            ],
            result: data.mission?.lines?.slice(-8).join('\n') || current.result,
            updatedAt,
          }
          void persistMissionState(next)
            .then(() =>
              queryClient.invalidateQueries({
                queryKey: ['dispatcher', 'missions'],
              }),
            )
            .catch(() => {})
          return next
        })
      } catch {
        // transient poll errors are fine
      }
    }
    void poll()
    const timer = window.setInterval(() => void poll(), 3500)
    return () => {
      cancelled = true
      window.clearInterval(timer)
    }
  }, [mission?.missionId])

  return (
    <div className="flex h-full min-h-0 flex-col bg-[var(--theme-bg)] text-[var(--theme-text)]">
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
            <span className="text-[var(--theme-muted)]">只展示项目、目标、Agent、审批、证据</span>
          </div>
        </div>
      </div>

      <div className="grid min-h-0 flex-1 gap-0 md:grid-cols-[320px_minmax(0,1fr)_340px]">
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
                  {filteredProjects.length}
                </span>
              </div>
              <div className="mt-3 flex items-center gap-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2">
                <HugeiconsIcon
                  icon={Search01Icon}
                  className="h-4 w-4 text-[var(--theme-muted)]"
                />
                <Input
                  value={projectFilter}
                  onChange={(e) => setProjectFilter(e.target.value)}
                  placeholder="搜索项目…"
                  className="h-8 border-0 bg-transparent px-0 text-sm shadow-none focus-visible:ring-0"
                />
              </div>
              <div className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--theme-muted)]">
                <span>隐藏 {projectsQuery.data?.hiddenCount ?? 0} 个误报</span>
                <button
                  type="button"
                  onClick={() => setShowHiddenProjects((value) => !value)}
                  className="rounded-full border border-[var(--theme-border)] px-2 py-1 transition-colors hover:bg-[var(--theme-card2)]"
                >
                  {showHiddenProjects ? '隐藏误报' : '显示隐藏'}
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto">
              <div className="space-y-2 p-3">
                {filteredProjects.map((project) => {
                  const active = project.id === selectedProjectId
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
                        onClick={() => setSelectedProjectId(project.id)}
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
                          disabled={projectPreferenceMutation.isPending}
                          onClick={() =>
                            projectPreferenceMutation.mutate({
                              projectId: project.id,
                              pinned: !project.pinned,
                            })
                          }
                          className="h-7 px-2 text-xs"
                        >
                          {project.pinned ? '取消固定' : '固定'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={
                            projectPreferenceMutation.isPending ||
                            project.isPrimary
                          }
                          onClick={() =>
                            projectPreferenceMutation.mutate({
                              projectId: project.id,
                              hidden: !project.hidden,
                            })
                          }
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
                  value={customPath}
                  onChange={(e) => setCustomPath(e.target.value)}
                  placeholder="/Users/.../my-project"
                />
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="项目名称（可选）"
                />
                <Button
                  type="button"
                  onClick={() => void createProjectMutation.mutateAsync()}
                  disabled={createProjectMutation.isPending}
                  className="w-full"
                >
                  添加到项目列表
                </Button>
              </div>
            </div>
          </div>
        </aside>

        <main className="min-h-0 border-r border-[var(--theme-border)] bg-[var(--theme-bg)]">
          <div className="flex h-full min-h-0 flex-col">
            <div className="border-b border-[var(--theme-border)] px-4 py-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                    Mission Intake
                  </p>
                  <h2 className="mt-1 text-xl font-semibold text-[var(--theme-text)]">
                    只在这里输入任务，Hermes 负责分派
                  </h2>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-[var(--theme-muted-2)]">
                    <span className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card)] px-2 py-0.5">
                      {missionProjectLabel}
                    </span>
                    <span className="truncate">
                      {missionProjectPathLabel}
                    </span>
                  </div>
                </div>
                <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                  <span className="font-medium text-[var(--theme-text)]">
                    当前策略：
                  </span>
                  可见轨迹 · 风险门禁 · 证据收口
                </div>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-auto px-4 py-4">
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
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  placeholder="例如：帮我排查登录失效的根因，先扫描影响面，再派 Codex/Trae CN 分工，最后给出修复和验证。"
                  className="mt-3 min-h-32 w-full rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-4 py-3 text-sm text-[var(--theme-text)] outline-none transition-colors placeholder:text-[var(--theme-muted-2)] focus:border-[var(--theme-accent)]"
                />
                <div className="mt-3 grid gap-2 text-xs text-[var(--theme-muted-2)] sm:grid-cols-5">
                  {[
                    ['1', missionProjectLabel],
                    ['2', objective.trim() ? '目标已填写' : '等待任务目标'],
                    ['3', mission ? `${activeAgentCount} 个进行中` : '等待派发'],
                    ['4', approvalRequests.length ? `${approvalRequests.length} 个审批` : interventionNeeded ? '需要你审批/介入' : '暂无阻塞'],
                    ['5', mission ? `${evidenceCount} 条证据` : '等待证据'],
                  ].map(([step, label]) => (
                    <div
                      key={step}
                      className="rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2"
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)]">
                        {step}
                      </span>
                      <p className="mt-1 truncate text-[var(--theme-text)]">
                        {label}
                      </p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    onClick={() => void dispatchMutation.mutateAsync()}
                    disabled={dispatchMutation.isPending || !selectedProject}
                    className="min-w-28"
                  >
                    {dispatchMutation.isPending ? '调度中…' : '开始调度'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setObjective('')
                      setMission(null)
                    }}
                  >
                    清空
                  </Button>
                  <span className="text-xs text-[var(--theme-muted)]">
                    过程可见，细节默认折叠
                  </span>
                </div>
              </div>

              <div className="mt-4 grid gap-3 md:grid-cols-4">
                <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                    现在谁在工作
                  </p>
                  <p className="mt-2 text-2xl font-semibold text-[var(--theme-text)]">
                    {activeAgentCount}
                  </p>
                  <p className="text-xs text-[var(--theme-muted-2)]">
                    running / queued
                  </p>
                </div>
                <div
                  className={cn(
                    'rounded-2xl border px-4 py-3',
                    interventionNeeded
                      ? 'border-amber-300 bg-amber-50 text-amber-900 dark:border-amber-700 dark:bg-amber-950/30 dark:text-amber-200'
                      : 'border-[var(--theme-border)] bg-[var(--theme-card)] text-[var(--theme-text)]',
                  )}
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                    需要我介入
                  </p>
                  <p className="mt-2 text-2xl font-semibold">
                    {approvalRequests.length || (interventionNeeded ? blockedAgentCount || 1 : 0)}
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
                    {evidenceCount}
                  </p>
                  <p className="text-xs text-[var(--theme-muted-2)]">
                    evidence refs
                  </p>
                </div>
                <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
                    Mission 状态
                  </p>
                  <p className="mt-2 truncate text-lg font-semibold text-[var(--theme-text)]">
                    {mission?.status || 'idle'}
                  </p>
                  <p className="text-xs text-[var(--theme-muted-2)]">
                    {doneAgentCount} done · {runCount} runs
                  </p>
                </div>
              </div>

              <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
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
                        任务开始后，这里会显示 Hermes
                        的分析、拆分、派发与汇总过程。
                      </div>
                    )}
                  </div>
                </section>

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
                      mission.agents.map((agent) => (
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
                        </div>
                      ))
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
                      Hermes 先分析，再派发，再收敛。高级细节默认隐藏，但每个
                      Agent 的工作过程始终可见。
                    </p>
                  </div>
                </aside>
              </div>
            </div>
          </div>
        </main>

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
                <div className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 py-4">
                  <div className="flex items-center gap-2">
                    <HugeiconsIcon
                      icon={Building01Icon}
                      className="h-4 w-4 text-[var(--theme-accent)]"
                    />
                    <p className="text-sm font-medium text-[var(--theme-text)]">
                      {missionProjectLabel}
                    </p>
                  </div>
                  <p className="mt-2 text-sm text-[var(--theme-muted-2)]">
                    {missionProjectPathLabel}
                  </p>
                </div>

                <div
                  className={cn(
                    'rounded-2xl border px-4 py-4',
                    interventionNeeded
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
                    {approvalRequests.length
                      ? '高风险动作已暂停；批准只会执行对应 adapter 的安全验证/干跑并写入证据。'
                      : interventionNeeded
                        ? '存在阻塞或需要审批的动作，先审阅再继续。'
                        : '暂无阻塞；高风险动作会在这里等待确认。'}
                  </p>
                  {approvalRequests.length ? (
                    <div className="mt-3 space-y-2">
                      {approvalRequests.map((request) => (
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
                              disabled={approvalDecisionMutation.isPending}
                              onClick={() =>
                                approvalDecisionMutation.mutate({
                                  request,
                                  decision: 'approved',
                                })
                              }
                              className="h-8 text-xs"
                            >
                              批准并记录
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={approvalDecisionMutation.isPending}
                              onClick={() =>
                                approvalDecisionMutation.mutate({
                                  request,
                                  decision: 'denied',
                                })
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
                  {approvalMessage ? (
                    <p className="mt-3 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                      {approvalMessage}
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
                      {currentProjectMissions.length}
                    </span>
                  </div>
                  <div className="mt-3 space-y-2">
                    {currentProjectMissions.length ? (
                      currentProjectMissions.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => setSelectedMissionId(item.id)}
                          className={cn(
                            'w-full rounded-xl border px-3 py-2 text-left transition-colors',
                            item.id === selectedMissionId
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
                    Swarm / Codex / Terminal / Browser / Finder / Memory / Trae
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
              </div>
            </div>
          </div>
        </aside>
      </div>
    </div>
  )
}
