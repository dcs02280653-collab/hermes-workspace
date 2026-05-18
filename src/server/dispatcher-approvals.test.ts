import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { decideDispatcherApproval } from './dispatcher-approvals'
import {
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from './dispatcher-missions'

const originalEnv = { ...process.env }
let tempRoot = ''

function iso(offsetMs = 0): string {
  return new Date(Date.UTC(2026, 4, 18, 8, 0, 0) + offsetMs).toISOString()
}

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-approval-'))
  process.env = { ...originalEnv, HERMES_HOME: path.join(tempRoot, '.hermes') }
  delete process.env.CLAUDE_HOME
  await fs.mkdir(process.env.HERMES_HOME!, { recursive: true })
  await persistDispatcherMissionSnapshot({
    summary: {
      id: 'mission-approval-1',
      projectId: 'project-a',
      projectName: 'Project A',
      projectPath: tempRoot,
      title: 'Mission Approval',
      objective: 'verify approval gate',
      status: 'blocked',
      currentRound: 1,
      createdAt: iso(),
      updatedAt: iso(),
      plan: ['approve'],
      agentCount: 1,
      runCount: 0,
      evidenceCount: 0,
    },
  })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher approval decisions', () => {
  it('persists approval evidence and runs Codex dry-run after approval', async () => {
    const result = await decideDispatcherApproval({
      approvalId: 'approval-codex-1',
      missionId: 'mission-approval-1',
      decision: 'approved',
      adapterId: 'codex',
      action: 'codex-goal-runner',
      runId: 'mission-approval-1-codex-goal-runner',
    })

    expect(result.approval.decision).toBe('approved')
    expect(result.record.summary.status).toBe('running')
    expect(result.record.runs.find((run) => run.adapterId === 'codex')?.status).toBe('done')
    expect(result.record.evidence.map((entry) => entry.kind)).toContain('approval')
    expect(result.record.evidence.some((entry) => entry.summary.includes('Secret-safe'))).toBe(true)
  })

  it('records denial without executing the gated action', async () => {
    const result = await decideDispatcherApproval({
      approvalId: 'approval-codex-deny',
      missionId: 'mission-approval-1',
      decision: 'denied',
      adapterId: 'codex',
      action: 'codex-goal-runner',
      runId: 'mission-approval-1-codex-goal-runner',
      reason: 'not needed',
    })

    const record = await readDispatcherMissionRecord('mission-approval-1')
    expect(result.record.runs[0].status).toBe('cancelled')
    expect(record?.evidence[0].metadata?.decision).toBe('denied')
  })
})
