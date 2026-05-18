import type {
  DispatcherMissionEvent,
  DispatcherMissionEvidence,
  DispatcherMissionRecord,
  DispatcherMissionRun,
  DispatcherMissionStatus,
  DispatcherMissionSummary,
} from './dispatcher-missions'

export type DispatcherAgentRoomSource = 'worker' | 'adapter' | 'human' | 'system'

export type DispatcherAgentRoomParticipantStatus =
  | 'idle'
  | 'speaking'
  | 'waiting'
  | 'blocked'
  | 'done'

export type DispatcherAgentRoomParticipant = {
  id: string
  label: string
  role: string
  source: DispatcherAgentRoomSource
  status: DispatcherAgentRoomParticipantStatus
}

export type DispatcherAgentRoomRef = {
  kind: 'run' | 'evidence' | 'event' | 'task' | 'file'
  id?: string
  uri?: string
}

export type DispatcherAgentRoomMessageKind =
  | 'proposal'
  | 'evidence'
  | 'question'
  | 'objection'
  | 'approval'
  | 'decision'
  | 'status'

export type DispatcherAgentRoomMessage = {
  id: string
  at: string
  speakerId: string
  kind: DispatcherAgentRoomMessageKind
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
  status: DispatcherMissionStatus
  summary: DispatcherMissionSummary
  roster: Array<DispatcherAgentRoomParticipant>
  floor: DispatcherAgentRoomFloorState
  transcript: Array<DispatcherAgentRoomMessage>
  openQuestions: Array<DispatcherAgentRoomOpenQuestion>
  decisions: Array<DispatcherAgentRoomDecision>
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function stableSortByAt<T extends { at: string }>(items: Array<T>): Array<T> {
  return items
    .slice()
    .sort((a, b) => a.at.localeCompare(b.at) || JSON.stringify(a).localeCompare(JSON.stringify(b)))
}

function inferRoleFromAdapter(run: DispatcherMissionRun): string {
  const adapterId = run.adapterId.toLowerCase()
  const label = (run.label || '').toLowerCase()
  if (adapterId === 'swarm' || label.includes('orchestrator') || label.includes('coordinator')) {
    return 'coordinator'
  }
  if (label.includes('review') || adapterId === 'reviewer') return 'reviewer'
  if (label.includes('qa') || adapterId === 'browser') return 'qa'
  if (label.includes('research') || adapterId === 'memory') return 'researcher'
  if (label.includes('builder') || adapterId === 'codex' || adapterId === 'terminal' || adapterId === 'finder' || adapterId === 'trae-cn') {
    return 'builder'
  }
  return adapterId || 'adapter'
}

function participantStatusFromRun(run: DispatcherMissionRun): DispatcherAgentRoomParticipantStatus {
  switch (run.status) {
    case 'running':
      return 'speaking'
    case 'blocked':
      return 'blocked'
    case 'done':
      return 'done'
    case 'queued':
    case 'assigned':
    case 'accepted':
      return 'waiting'
    case 'cancelled':
    case 'failed':
      return 'blocked'
    default:
      return 'idle'
  }
}

function messageKindFromEvent(event: DispatcherMissionEvent): DispatcherAgentRoomMessageKind {
  switch (event.type) {
    case 'received':
      return 'proposal'
    case 'dispatch_mode':
      return 'status'
    case 'assignment':
      return 'status'
    case 'poll':
      return 'question'
    case 'note':
      return /approve|approved|approval/i.test(event.detail) ? 'approval' : 'status'
    default:
      return 'status'
  }
}

function messageKindFromRun(run: DispatcherMissionRun): DispatcherAgentRoomMessageKind {
  if (run.status === 'blocked') return 'objection'
  if (run.status === 'done') return 'decision'
  if (run.status === 'running') return 'status'
  if (run.status === 'assigned' || run.status === 'queued' || run.status === 'accepted') return 'proposal'
  return 'status'
}

function messageKindFromEvidence(evidence: DispatcherMissionEvidence): DispatcherAgentRoomMessageKind {
  if (evidence.kind === 'approval') return 'approval'
  if (evidence.kind === 'decision') return 'decision'
  return 'evidence'
}

function refsFromRun(run: DispatcherMissionRun): Array<DispatcherAgentRoomRef> {
  const refs: Array<DispatcherAgentRoomRef> = [{ kind: 'run', id: run.id }]
  const summaryRef = readString(run.evidence)
  if (summaryRef) refs.push({ kind: 'evidence', uri: summaryRef })
  return refs
}

function refsFromEvidence(evidence: DispatcherMissionEvidence): Array<DispatcherAgentRoomRef> {
  const refs: Array<DispatcherAgentRoomRef> = [{ kind: 'evidence', id: evidence.id }]
  if (evidence.uri) refs.push({ kind: 'evidence', uri: evidence.uri })
  const taskId = readString(evidence.metadata?.kanbanTaskId) || readString(evidence.metadata?.taskId)
  if (taskId) refs.push({ kind: 'task', id: taskId })
  const filePath = readString(evidence.metadata?.filePath)
  if (filePath) refs.push({ kind: 'file', uri: filePath })
  return refs
}

function refsFromEvent(event: DispatcherMissionEvent): Array<DispatcherAgentRoomRef> {
  const refs: Array<DispatcherAgentRoomRef> = [{ kind: 'event', id: event.id }]
  const taskId = readString(event.data?.kanbanTaskId) || readString(event.data?.taskId)
  if (taskId) refs.push({ kind: 'task', id: taskId })
  return refs
}

function participantForRun(run: DispatcherMissionRun): DispatcherAgentRoomParticipant {
  const role = inferRoleFromAdapter(run)
  return {
    id: run.adapterId || run.id,
    label: run.label || run.adapterId || run.id,
    role,
    source: 'worker',
    status: participantStatusFromRun(run),
  }
}

function addParticipant(
  map: Map<string, DispatcherAgentRoomParticipant>,
  participant: DispatcherAgentRoomParticipant,
): void {
  const existing = map.get(participant.id)
  if (!existing) {
    map.set(participant.id, participant)
    return
  }
  const nextStatus =
    participant.status === 'speaking' || existing.status === 'speaking'
      ? 'speaking'
      : participant.status === 'blocked' || existing.status === 'blocked'
        ? 'blocked'
        : participant.status === 'done'
          ? 'done'
          : participant.status
  map.set(participant.id, {
    ...existing,
    ...participant,
    status: nextStatus,
  })
}

function inferOpenQuestionText(run: DispatcherMissionRun): string | null {
  if (run.status === 'blocked') {
    return run.rationale || run.evidence || run.task || `Run ${run.id} is blocked`
  }
  return null
}

function inferDecisionText(evidence: DispatcherMissionEvidence): string | null {
  if (evidence.kind === 'decision') return evidence.summary || evidence.title
  if (evidence.kind === 'approval') return evidence.summary || evidence.title
  return null
}

function floorStateFrom(
  runParticipants: Array<DispatcherAgentRoomParticipant>,
  openQuestions: Array<DispatcherAgentRoomOpenQuestion>,
  summary: DispatcherMissionSummary,
): DispatcherAgentRoomFloorState {
  const blockedSpeaker = runParticipants.find((item) => item.status === 'blocked')
  if (openQuestions.length > 0) {
    return {
      currentSpeakerId: 'human',
      waitingFor: 'human',
      nextSuggestedAction: 'review approval or blocked evidence',
    }
  }
  if (blockedSpeaker) {
    return {
      currentSpeakerId: blockedSpeaker.id,
      waitingFor: 'adapter',
      nextSuggestedAction: 'wait for blocked adapter or add evidence',
    }
  }
  const speaking = runParticipants.find((item) => item.status === 'speaking')
  if (speaking) {
    return {
      currentSpeakerId: speaking.id,
      waitingFor: 'worker',
      nextSuggestedAction: 'wait for active worker evidence',
    }
  }
  if (summary.status === 'done') {
    return {
      currentSpeakerId: 'coordinator',
      nextSuggestedAction: 'consolidate the final decision and evidence',
    }
  }
  return {
    currentSpeakerId: 'coordinator',
    waitingFor: 'worker',
    nextSuggestedAction: 'continue coordination or request evidence',
  }
}

export function projectDispatcherMissionRecordToAgentRoom(
  record: DispatcherMissionRecord,
): DispatcherAgentRoomProjection {
  const { summary } = record
  const roster = new Map<string, DispatcherAgentRoomParticipant>()
  addParticipant(roster, {
    id: 'coordinator',
    label: 'Coordinator',
    role: 'coordinator',
    source: 'system',
    status: 'speaking',
  })
  addParticipant(roster, {
    id: 'human',
    label: 'Human',
    role: 'human',
    source: 'human',
    status: summary.status === 'done' ? 'idle' : 'waiting',
  })

  const transcript: Array<DispatcherAgentRoomMessage> = []
  const openQuestions: Array<DispatcherAgentRoomOpenQuestion> = []
  const decisions: Array<DispatcherAgentRoomDecision> = []

  for (const event of stableSortByAt(record.events)) {
    const kind = messageKindFromEvent(event)
    transcript.push({
      id: `event-${event.id}`,
      at: event.at,
      speakerId: 'coordinator',
      kind,
      text: `${event.title}: ${event.detail}`,
      refs: refsFromEvent(event),
    })
    if (event.type === 'assignment' && readString(event.data?.workerId)) {
      addParticipant(roster, {
        id: readString(event.data?.workerId),
        label: readString(event.data?.workerId),
        role: readString(event.data?.workerId),
        source: 'worker',
        status: 'waiting',
      })
    }
  }

  for (const run of stableSortByAt(record.runs.map((item) => ({ ...item, at: item.updatedAt })))) {
    const participant = participantForRun(run)
    addParticipant(roster, participant)
    transcript.push({
      id: `run-${run.id}`,
      at: run.updatedAt,
      speakerId: participant.id,
      kind: messageKindFromRun(run),
      text: [run.label || run.adapterId, run.task, run.rationale, run.evidence]
        .filter(Boolean)
        .join(' — '),
      refs: refsFromRun(run),
    })
    const questionText = inferOpenQuestionText(run)
    if (questionText) {
      openQuestions.push({
        id: `question-${run.id}`,
        at: run.updatedAt,
        text: questionText,
        refs: refsFromRun(run),
      })
    }
  }

  for (const evidence of stableSortByAt(record.evidence.map((item) => ({ ...item, at: item.createdAt })))) {
    transcript.push({
      id: `evidence-${evidence.id}`,
      at: evidence.createdAt,
      speakerId: evidence.kind === 'approval' || evidence.kind === 'decision' ? 'human' : evidence.metadata?.adapterId ? readString(evidence.metadata.adapterId) || 'coordinator' : 'coordinator',
      kind: messageKindFromEvidence(evidence),
      text: [evidence.title, evidence.summary].filter(Boolean).join(' — '),
      refs: refsFromEvidence(evidence),
    })
    const decisionText = inferDecisionText(evidence)
    if (decisionText) {
      decisions.push({
        id: `decision-${evidence.id}`,
        at: evidence.createdAt,
        summary: decisionText,
        refs: refsFromEvidence(evidence),
      })
    }
    if (evidence.kind === 'approval' && /approve|approved/i.test(evidence.summary)) {
      addParticipant(roster, {
        id: 'human',
        label: 'Human',
        role: 'human',
        source: 'human',
        status: 'speaking',
      })
    }
  }

  const roomOpenQuestions = openQuestions.sort((a, b) => a.at.localeCompare(b.at))
  const roomDecisions = decisions.sort((a, b) => a.at.localeCompare(b.at))
  const roomTranscript = stableSortByAt(transcript)
  const runParticipants = Array.from(roster.values()).filter((item) => item.id !== 'coordinator' && item.id !== 'human')
  const floor = floorStateFrom(runParticipants, roomOpenQuestions, summary)

  return {
    missionId: summary.id,
    title: summary.title,
    objective: summary.objective,
    status: summary.status,
    summary,
    roster: Array.from(roster.values()).sort((a, b) => a.id.localeCompare(b.id)),
    floor,
    transcript: roomTranscript,
    openQuestions: roomOpenQuestions,
    decisions: roomDecisions,
  }
}
