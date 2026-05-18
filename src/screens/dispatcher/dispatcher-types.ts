export type DispatcherProject = {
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

export type DispatcherProjectsResponse = {
  ok?: boolean
  projects?: Array<DispatcherProject>
  activePath?: string
  checkedAt?: number
  hiddenCount?: number
}

export type DispatcherMissionSummary = {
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

export type DispatcherMissionEvent = {
  id: string
  at: string
  type: 'received' | 'dispatch_mode' | 'assignment' | 'poll' | 'note'
  title: string
  detail: string
  data?: Record<string, unknown>
}

export type DispatcherMissionRun = {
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

export type DispatcherMissionEvidence = {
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
    | 'schedule'
  title: string
  summary: string
  uri?: string
  createdAt: string
  metadata?: Record<string, unknown>
}

export type DispatcherMissionRecord = {
  summary: DispatcherMissionSummary
  events: Array<DispatcherMissionEvent>
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
}

export type DispatcherAgentRoomParticipant = {
  id: string
  label: string
  role: string
  source: 'worker' | 'adapter' | 'human' | 'system'
  status: 'idle' | 'speaking' | 'waiting' | 'blocked' | 'done'
}

export type DispatcherAgentRoomRef = {
  kind: 'run' | 'evidence' | 'event' | 'task' | 'file'
  id?: string
  uri?: string
}

export type DispatcherAgentRoomMessage = {
  id: string
  at: string
  speakerId: string
  kind:
    | 'proposal'
    | 'evidence'
    | 'question'
    | 'objection'
    | 'approval'
    | 'decision'
    | 'status'
  text: string
  refs: Array<DispatcherAgentRoomRef>
}

export type DispatcherAgentRoomOpenQuestion = {
  id: string
  at: string
  text: string
  refs: Array<DispatcherAgentRoomRef>
}

export type DispatcherAgentRoomDecision = {
  id: string
  at: string
  summary: string
  refs: Array<DispatcherAgentRoomRef>
}

export type DispatcherAgentRoomFloorState = {
  currentSpeakerId?: string
  waitingFor?: 'human' | 'adapter' | 'worker' | 'review' | 'qa'
  nextSuggestedAction: string
}

export type DispatcherAgentRoomProjection = {
  missionId: string
  title: string
  objective: string
  status: DispatcherMissionSummary['status']
  summary: DispatcherMissionSummary
  roster: Array<DispatcherAgentRoomParticipant>
  floor: DispatcherAgentRoomFloorState
  transcript: Array<DispatcherAgentRoomMessage>
  openQuestions: Array<DispatcherAgentRoomOpenQuestion>
  decisions: Array<DispatcherAgentRoomDecision>
}

export type MissionAgent = {
  id: string
  name: string
  status: 'Assigned' | 'Accepted' | 'Running' | 'Blocked' | 'Done' | 'Queued'
  task: string
  evidence?: string
  source?: string
}

export type MissionEvent = {
  id: string
  at: string
  type: 'received' | 'dispatch_mode' | 'assignment' | 'poll' | 'note'
  title: string
  detail: string
  data?: Record<string, unknown>
}

export type MissionState = {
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

export type DispatcherMissionsResponse = {
  ok?: boolean
  missions?: Array<DispatcherMissionSummary>
}

export type DispatcherMissionDetailResponse = {
  ok?: boolean
  record?: DispatcherMissionRecord
  room?: DispatcherAgentRoomProjection
  error?: string
}

export type DispatcherMissionPersistResponse = {
  ok?: boolean
  record?: DispatcherMissionRecord
}

export type DispatcherAdapterProjection = {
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

export type DispatcherAdaptersResponse = {
  ok?: boolean
  adapters?: Array<DispatcherAdapterProjection>
}

export type DispatcherMvpRunsResponse = {
  ok?: boolean
  runs?: Array<DispatcherMissionRun>
  evidence?: Array<DispatcherMissionEvidence>
  error?: string
}

export type DispatcherExtendedRunsResponse = DispatcherMvpRunsResponse

export type DispatcherSingleRunResponse = {
  ok?: boolean
  run?: DispatcherMissionRun
  evidence?: DispatcherMissionEvidence
  error?: string
}

export type AdapterActionKind =
  | 'codex-goal-draft'
  | 'terminal-readonly-check'
  | 'browser-smoke'
  | 'finder-reveal'

export type RoomActionKind =
  | 'human-note'
  | 'decision'
  | 'objection'
  | 'resolve-objection'
  | 'kanban-ref'
  | 'cron-draft'

export type RoomActionPayload = {
  kind: RoomActionKind
  text: string
  title?: string
  adapterId?: string
  runId?: string
  kanbanTaskId?: string
  cronSchedule?: string
}

export type DispatcherApprovalDecisionResponse = {
  ok?: boolean
  approval?: {
    id: string
    decision: 'approved' | 'denied'
    summary: string
  }
  record?: DispatcherMissionRecord
  error?: string
}

export type ApprovalRequest = {
  id: string
  missionId: string
  runId: string
  adapterId: string
  label: string
  action: string
  summary: string
  risk: 'medium' | 'high'
}

export type ConductorResponse = {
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
