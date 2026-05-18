import { createDispatcherCodexGoalRun } from './dispatcher/adapters/codex-goal'
import {
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from './dispatcher-missions'
import type {
  DispatcherMissionEvidence,
  DispatcherMissionRecord,
  DispatcherMissionRun,
  DispatcherMissionStatus,
} from './dispatcher-missions'

export type DispatcherApprovalDecision = 'approved' | 'denied'

export type DispatcherApprovalInput = {
  approvalId: string
  missionId: string
  decision: DispatcherApprovalDecision
  adapterId: string
  action: string
  runId?: string
  reason?: string
  mode?: 'semi-auto' | 'full-auto'
}

export type DispatcherApprovalResult = {
  approval: {
    id: string
    missionId: string
    runId: string
    adapterId: string
    action: string
    decision: DispatcherApprovalDecision
    decidedAt: string
    summary: string
  }
  record: DispatcherMissionRecord
}

function nowIso(): string {
  return new Date().toISOString()
}

function readString(value: string | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

function clip(value: string, max = 1200): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function approvalSummary(input: DispatcherApprovalInput, decidedAt: string): string {
  return [
    `Approval ${input.decision}: ${input.action}`,
    `adapter=${input.adapterId}`,
    `mission=${input.missionId}`,
    input.reason ? `reason=${clip(input.reason, 400)}` : null,
    `decidedAt=${decidedAt}`,
    'Secret-safe approval evidence only; no token/cookie/session data stored.',
  ]
    .filter((line): line is string => Boolean(line))
    .join('\n')
}

function labelForAdapter(adapterId: string): string {
  switch (adapterId) {
    case 'codex':
      return 'Codex Goal Runner'
    case 'browser':
      return 'Browser / Chrome'
    case 'terminal':
      return 'Terminal'
    case 'finder':
      return 'Finder / Files'
    case 'trae-cn':
      return 'Trae CN'
    default:
      return adapterId || 'Adapter'
  }
}

function nextMissionStatus(
  current: DispatcherMissionStatus,
  runs: Array<DispatcherMissionRun>,
): DispatcherMissionStatus {
  if (['done', 'failed', 'cancelled'].includes(current)) return current
  if (runs.some((run) => run.status === 'blocked')) return 'blocked'
  return current === 'blocked' ? 'running' : current
}

function mergeById<T extends { id: string }>(items: Array<T>): Array<T> {
  return Array.from(new Map(items.map((item) => [item.id, item])).values())
}

export async function decideDispatcherApproval(
  input: DispatcherApprovalInput,
): Promise<DispatcherApprovalResult> {
  const approvalId = readString(input.approvalId)
  const missionId = readString(input.missionId)
  const adapterId = readString(input.adapterId)
  const action = readString(input.action)
  if (!approvalId || !missionId || !adapterId || !action) {
    throw new Error('approvalId, missionId, adapterId and action are required')
  }

  const existing = await readDispatcherMissionRecord(missionId)
  if (!existing) throw new Error(`Mission not found: ${missionId}`)

  const decidedAt = nowIso()
  const runId = readString(input.runId) || `${missionId}-${adapterId}-approval`
  const summary = approvalSummary(input, decidedAt)
  const decisionEvidence: DispatcherMissionEvidence = {
    id: `${approvalId}-${input.decision}-evidence`,
    kind: 'approval',
    title: input.decision === 'approved' ? 'Approval granted' : 'Approval denied',
    summary,
    createdAt: decidedAt,
    metadata: {
      approvalId,
      missionId,
      runId,
      adapterId,
      action,
      decision: input.decision,
      secretSafe: true,
    },
  }

  let decidedRun: DispatcherMissionRun = {
    id: runId,
    adapterId,
    label: labelForAdapter(adapterId),
    status: input.decision === 'approved' ? 'accepted' : 'cancelled',
    task: action,
    rationale:
      input.decision === 'approved'
        ? 'User approved this gated action; execution remains adapter-scoped and evidence-backed.'
        : 'User denied this gated action; no high-risk execution was performed.',
    evidence: summary,
    startedAt: decidedAt,
    finishedAt: decidedAt,
    updatedAt: decidedAt,
  }
  const nextEvidence: Array<DispatcherMissionEvidence> = [
    ...existing.evidence,
    decisionEvidence,
  ]

  if (input.decision === 'approved' && adapterId === 'codex' && action === 'codex-goal-runner') {
    const codex = await createDispatcherCodexGoalRun({
      missionId,
      objective: existing.summary.objective,
      projectPath: existing.summary.projectPath,
      mode: input.mode,
      approved: true,
      dryRun: true,
    })
    decidedRun = codex.run
    nextEvidence.push(codex.evidence)
  }

  const nextRuns = mergeById([
    ...existing.runs.filter((run) => run.id !== runId),
    decidedRun,
  ])
  const nextStatus = nextMissionStatus(existing.summary.status, nextRuns)
  const nextSummary = {
    ...existing.summary,
    status: nextStatus,
    updatedAt: decidedAt,
    runCount: nextRuns.length,
    evidenceCount: mergeById(nextEvidence).length,
  }
  const event = {
    id: `${approvalId}-${input.decision}-event`,
    at: decidedAt,
    type: 'note' as const,
    title: input.decision === 'approved' ? 'Approval granted' : 'Approval denied',
    detail: `${labelForAdapter(adapterId)} · ${action}`,
    data: {
      approvalId,
      runId,
      adapterId,
      action,
      decision: input.decision,
    },
  }

  const record = await persistDispatcherMissionSnapshot({
    summary: nextSummary,
    events: [...existing.events, event],
    runs: nextRuns,
    evidence: nextEvidence,
  })

  return {
    approval: {
      id: approvalId,
      missionId,
      runId,
      adapterId,
      action,
      decision: input.decision,
      decidedAt,
      summary,
    },
    record,
  }
}
