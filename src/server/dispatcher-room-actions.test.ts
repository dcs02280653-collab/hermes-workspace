import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import {
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from './dispatcher-missions'
import { applyDispatcherRoomAction } from './dispatcher-room-actions'

const originalEnv = { ...process.env }
let tempRoot = ''

function iso(minutes = 0): string {
  return new Date(Date.UTC(2026, 4, 18, 8, minutes, 0)).toISOString()
}

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-room-actions-'))
  process.env = { ...originalEnv, HERMES_HOME: path.join(tempRoot, '.hermes') }
  await fs.mkdir(process.env.HERMES_HOME!, { recursive: true })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

async function seedMission(status: 'running' | 'done' = 'running') {
  return persistDispatcherMissionSnapshot({
    summary: {
      id: 'mission-room-action',
      projectId: 'project-room',
      projectName: 'Project Room',
      projectPath: tempRoot,
      title: 'Mission Room Action',
      objective: 'verify room actions',
      status,
      currentRound: 1,
      createdAt: iso(0),
      updatedAt: iso(1),
      plan: ['room'],
      agentCount: 0,
      runCount: 0,
      evidenceCount: 0,
    },
  })
}

describe('dispatcher room actions', () => {
  it('writes human notes, decisions, kanban refs, and cron drafts to mission evidence', async () => {
    await seedMission()

    await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'human-note',
      text: 'Human adds context',
    })
    await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'decision',
      text: 'Proceed with room projection',
    })
    await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'kanban-ref',
      text: 'Link task',
      kanbanTaskId: 'KB-101',
    })
    const record = await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'cron-draft',
      text: 'Review every morning',
      cronSchedule: '每天 09:00',
    })

    expect(record.events).toHaveLength(4)
    expect(record.evidence.some((entry) => entry.kind === 'log')).toBe(true)
    expect(record.evidence.some((entry) => entry.kind === 'decision')).toBe(true)
    expect(record.evidence.some((entry) => entry.kind === 'schedule')).toBe(true)
    expect(record.evidence.some((entry) => entry.metadata?.kanbanTaskId === 'KB-101')).toBe(true)
    expect(record.runs.some((run) => run.adapterId === 'automation' && run.status === 'blocked')).toBe(true)
  })

  it('blocks done missions while reviewer objections remain unresolved', async () => {
    await seedMission()
    const blocked = await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'objection',
      adapterId: 'reviewer',
      text: 'Need evidence before done',
    })

    expect(blocked.summary.status).toBe('blocked')
    const objectionRun = blocked.runs.find((run) => run.status === 'blocked')
    expect(objectionRun?.task).toContain('Objection')

    const attemptedDone = await persistDispatcherMissionSnapshot({
      summary: {
        ...blocked.summary,
        status: 'done',
        updatedAt: iso(3),
      },
      runs: blocked.runs,
      evidence: blocked.evidence,
      events: blocked.events,
    })
    expect(attemptedDone.summary.status).toBe('blocked')

    const resolved = await applyDispatcherRoomAction({
      missionId: 'mission-room-action',
      kind: 'resolve-objection',
      text: 'Evidence added and reviewed',
      runId: objectionRun?.id,
    })
    expect(resolved.runs.some((run) => run.status === 'blocked')).toBe(false)

    const finalRecord = await readDispatcherMissionRecord('mission-room-action')
    expect(finalRecord?.summary.result).toContain('Evidence added')
  })
})
