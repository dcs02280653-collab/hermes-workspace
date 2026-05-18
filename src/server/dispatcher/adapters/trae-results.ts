import {
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from '../../dispatcher-missions'
import type {
  DispatcherMissionEvent,
  DispatcherMissionEvidence,
  DispatcherMissionRecord,
  DispatcherMissionRun,
} from '../../dispatcher-missions'

export type DispatcherTraeResultInput = {
  missionId: string
  handoffId?: string
  status: 'result_reported' | 'blocked' | 'failed'
  summary: string
  evidence?: string
  recommendedCodexAction?: string
  confidence?: number
}

function nowIso(): string {
  return new Date().toISOString()
}

function clip(value: string, max = 2000): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function runStatus(status: DispatcherTraeResultInput['status']): DispatcherMissionRun['status'] {
  if (status === 'result_reported') return 'done'
  if (status === 'blocked') return 'blocked'
  return 'failed'
}

export async function recordDispatcherTraeResult(
  input: DispatcherTraeResultInput,
): Promise<DispatcherMissionRecord> {
  const existing = await readDispatcherMissionRecord(input.missionId)
  if (!existing) throw new Error('mission not found')

  const at = nowIso()
  const idSuffix = input.handoffId || `trae-${Date.now()}`
  const summary = [
    clip(input.summary),
    input.evidence ? `Evidence: ${clip(input.evidence, 600)}` : null,
    input.recommendedCodexAction ? `Recommended Codex action: ${clip(input.recommendedCodexAction, 600)}` : null,
    typeof input.confidence === 'number' ? `Confidence: ${input.confidence}` : null,
  ]
    .filter((line): line is string => Boolean(line))
    .join('\n')

  const event: DispatcherMissionEvent = {
    id: `${input.missionId}-trae-result-${idSuffix}`,
    at,
    type: 'note',
    title: `Trae CN ${input.status}`,
    detail: clip(input.summary, 500),
    data: {
      adapterId: 'trae-cn',
      handoffId: input.handoffId,
      status: input.status,
    },
  }

  const run: DispatcherMissionRun = {
    id: `${input.missionId}-trae-result-${idSuffix}`,
    adapterId: 'trae-cn',
    label: 'Trae CN',
    status: runStatus(input.status),
    task: '回收 Trae CN handoff result',
    rationale: '外部慢代理结果回收，写入 Mission evidence ledger。',
    evidence: summary,
    finishedAt: at,
    updatedAt: at,
  }

  const evidence: DispatcherMissionEvidence = {
    id: `${input.missionId}-trae-result-evidence-${idSuffix}`,
    kind: 'decision',
    title: `Trae CN result: ${input.status}`,
    summary,
    createdAt: at,
    metadata: {
      adapterId: 'trae-cn',
      handoffId: input.handoffId,
      status: input.status,
      confidence: input.confidence,
      secretSafe: true,
    },
  }

  const nextStatus = input.status === 'failed' ? 'failed' : input.status === 'blocked' ? 'blocked' : existing.summary.status
  return persistDispatcherMissionSnapshot({
    summary: {
      ...existing.summary,
      status: nextStatus,
      updatedAt: at,
      result: input.status === 'result_reported' ? clip(input.summary, 1000) : existing.summary.result,
      error: input.status === 'failed' || input.status === 'blocked' ? clip(input.summary, 500) : existing.summary.error,
    },
    events: [event],
    runs: [...existing.runs, run],
    evidence: [...existing.evidence, evidence],
  })
}
