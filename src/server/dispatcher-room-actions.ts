import {
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from './dispatcher-missions'
import type {
  DispatcherMissionEvent,
  DispatcherMissionEvidence,
  DispatcherMissionRecord,
  DispatcherMissionRun,
  DispatcherMissionStatus,
} from './dispatcher-missions'

export type DispatcherRoomActionKind =
  | 'human-note'
  | 'decision'
  | 'objection'
  | 'resolve-objection'
  | 'kanban-ref'
  | 'cron-draft'

export type DispatcherRoomActionInput = {
  missionId: string
  kind: DispatcherRoomActionKind
  text: string
  title?: string
  actorId?: string
  runId?: string
  adapterId?: string
  kanbanTaskId?: string
  cronSchedule?: string
}

function nowIso(): string {
  return new Date().toISOString()
}

function readString(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

function clip(value: string, max = 1600): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function idPart(value: string): string {
  return value.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80) || 'room'
}

function labelForAdapter(adapterId: string): string {
  if (adapterId === 'qa') return 'QA'
  if (adapterId === 'reviewer') return 'Reviewer'
  if (adapterId === 'automation') return 'Automation / Cron'
  if (adapterId === 'human') return 'Human'
  return adapterId || 'Room'
}

function mergeById<T extends { id: string }>(items: Array<T>): Array<T> {
  return Array.from(new Map(items.map((item) => [item.id, item])).values())
}

function hasBlockedReviewObjection(runs: Array<DispatcherMissionRun>): boolean {
  return runs.some((run) => {
    if (run.status !== 'blocked') return false
    const owner = `${run.adapterId} ${run.label}`.toLowerCase()
    const task = `${run.id} ${run.task} ${run.rationale ?? ''}`.toLowerCase()
    return (
      (owner.includes('review') || owner.includes('qa')) &&
      task.includes('objection')
    )
  })
}

function nextStatus(
  current: DispatcherMissionStatus,
  runs: Array<DispatcherMissionRun>,
  kind: DispatcherRoomActionKind,
): DispatcherMissionStatus {
  if (kind === 'objection' || hasBlockedReviewObjection(runs)) return 'blocked'
  if (['failed', 'cancelled', 'paused'].includes(current)) return current
  if (current === 'blocked') return 'running'
  return current
}

export async function applyDispatcherRoomAction(
  input: DispatcherRoomActionInput,
): Promise<DispatcherMissionRecord> {
  const missionId = readString(input.missionId)
  const text = readString(input.text)
  if (!missionId || !text) throw new Error('missionId and text are required')

  const existing = await readDispatcherMissionRecord(missionId)
  if (!existing) throw new Error(`Mission not found: ${missionId}`)

  const at = nowIso()
  const actorId = readString(input.actorId) || 'human'
  const adapterId =
    readString(input.adapterId) ||
    (input.kind === 'cron-draft' ? 'automation' : actorId)
  const suffix = idPart(`${input.kind}-${input.runId || input.kanbanTaskId || Date.now()}`)
  const title = readString(input.title) || titleForKind(input.kind)

  const event: DispatcherMissionEvent = {
    id: `${missionId}-${suffix}-event`,
    at,
    type: input.kind === 'objection' ? 'poll' : 'note',
    title,
    detail: clip(text, 500),
    data: {
      actorId,
      adapterId,
      kind: input.kind,
      runId: readString(input.runId) || undefined,
      kanbanTaskId: readString(input.kanbanTaskId) || undefined,
      cronSchedule: readString(input.cronSchedule) || undefined,
    },
  }

  const runs = [...existing.runs]
  const evidence: Array<DispatcherMissionEvidence> = []

  if (input.kind === 'human-note') {
    evidence.push({
      id: `${missionId}-${suffix}-evidence`,
      kind: 'log',
      title,
      summary: clip(text),
      createdAt: at,
      metadata: { actorId, adapterId: 'human', roomAction: input.kind, secretSafe: true },
    })
  }

  if (input.kind === 'decision') {
    evidence.push({
      id: `${missionId}-${suffix}-evidence`,
      kind: 'decision',
      title,
      summary: clip(text),
      createdAt: at,
      metadata: { actorId, adapterId: 'human', roomAction: input.kind, secretSafe: true },
    })
  }

  if (input.kind === 'kanban-ref') {
    const kanbanTaskId = readString(input.kanbanTaskId)
    if (!kanbanTaskId) throw new Error('kanbanTaskId is required')
    evidence.push({
      id: `${missionId}-${suffix}-evidence`,
      kind: 'log',
      title,
      summary: clip(text),
      createdAt: at,
      metadata: {
        actorId,
        adapterId,
        kanbanTaskId,
        roomAction: input.kind,
        secretSafe: true,
      },
    })
  }

  if (input.kind === 'cron-draft') {
    const cronSchedule = readString(input.cronSchedule) || 'manual review required'
    const run: DispatcherMissionRun = {
      id: `${missionId}-automation-cron-draft`,
      adapterId: 'automation',
      label: labelForAdapter('automation'),
      status: 'blocked',
      task: 'Cron schedule draft requires approval',
      rationale: '计划任务创建会改变未来执行行为，必须先由用户确认。',
      evidence: `${cronSchedule}\n${clip(text, 800)}`,
      updatedAt: at,
    }
    runs.push(run)
    evidence.push({
      id: `${missionId}-${suffix}-evidence`,
      kind: 'schedule',
      title,
      summary: `${cronSchedule}\n${clip(text)}`,
      createdAt: at,
      metadata: {
        adapterId: 'automation',
        cronSchedule,
        roomAction: input.kind,
        secretSafe: true,
      },
    })
  }

  if (input.kind === 'objection') {
    const objectionOwner = adapterId === 'qa' ? 'qa' : 'reviewer'
    const run: DispatcherMissionRun = {
      id: readString(input.runId) || `${missionId}-${objectionOwner}-objection-${suffix}`,
      adapterId: objectionOwner,
      label: labelForAdapter(objectionOwner),
      status: 'blocked',
      task: `Objection: ${title}`,
      rationale: 'Reviewer/QA objection must be resolved before the mission can be marked done.',
      evidence: clip(text),
      updatedAt: at,
    }
    runs.push(run)
    evidence.push({
      id: `${run.id}-evidence`,
      kind: 'decision',
      title,
      summary: clip(text),
      createdAt: at,
      metadata: {
        adapterId: objectionOwner,
        roomAction: input.kind,
        runId: run.id,
        secretSafe: true,
      },
    })
  }

  if (input.kind === 'resolve-objection') {
    const runId = readString(input.runId)
    for (const run of runs) {
      if (!runId || run.id === runId) {
        const task = `${run.id} ${run.task} ${run.rationale ?? ''}`.toLowerCase()
        if (run.status === 'blocked' && task.includes('objection')) {
          run.status = 'done'
          run.evidence = [run.evidence, `Resolution: ${clip(text, 800)}`]
            .filter(Boolean)
            .join('\n')
          run.finishedAt = at
          run.updatedAt = at
        }
      }
    }
    evidence.push({
      id: `${missionId}-${suffix}-evidence`,
      kind: 'decision',
      title,
      summary: clip(text),
      createdAt: at,
      metadata: {
        actorId,
        adapterId: 'human',
        runId: runId || undefined,
        roomAction: input.kind,
        secretSafe: true,
      },
    })
  }

  const nextRuns = mergeById(runs)
  const nextEvidence = mergeById([...existing.evidence, ...evidence])
  return persistDispatcherMissionSnapshot({
    summary: {
      ...existing.summary,
      status: nextStatus(existing.summary.status, nextRuns, input.kind),
      updatedAt: at,
      result:
        input.kind === 'decision' || input.kind === 'resolve-objection'
          ? clip(text, 1000)
          : existing.summary.result,
    },
    events: [...existing.events, event],
    runs: nextRuns,
    evidence: nextEvidence,
  })
}

function titleForKind(kind: DispatcherRoomActionKind): string {
  switch (kind) {
    case 'human-note':
      return 'Human note'
    case 'decision':
      return 'Human decision'
    case 'objection':
      return 'Review objection'
    case 'resolve-objection':
      return 'Objection resolved'
    case 'kanban-ref':
      return 'Kanban task reference'
    case 'cron-draft':
      return 'Cron schedule draft'
  }
}
