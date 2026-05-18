import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { persistDispatcherMissionSnapshot } from '../../dispatcher-missions'
import { recordDispatcherTraeResult } from './trae-results'

const originalEnv = { ...process.env }
let tempRoot = ''

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-trae-result-'))
  process.env = { ...originalEnv, HERMES_HOME: path.join(tempRoot, '.hermes') }
  await fs.mkdir(process.env.HERMES_HOME!, { recursive: true })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher trae result sync', () => {
  it('appends a Trae CN result to mission evidence', async () => {
    const now = new Date(Date.UTC(2026, 4, 18, 8, 0, 0)).toISOString()
    await persistDispatcherMissionSnapshot({
      summary: {
        id: 'mission-trae',
        projectId: 'project-trae',
        projectName: 'Project Trae',
        projectPath: tempRoot,
        title: 'Mission Trae',
        objective: 'verify trae result sync',
        status: 'running',
        currentRound: 1,
        createdAt: now,
        updatedAt: now,
        plan: ['handoff'],
        agentCount: 1,
        runCount: 0,
        evidenceCount: 0,
      },
    })

    const record = await recordDispatcherTraeResult({
      missionId: 'mission-trae',
      handoffId: 'handoff-1',
      status: 'result_reported',
      summary: 'Trae found a safe fix path',
      confidence: 0.8,
    })

    expect(record.summary.result).toContain('safe fix path')
    expect(record.runs.some((run) => run.adapterId === 'trae-cn' && run.status === 'done')).toBe(true)
    expect(record.evidence.some((entry) => entry.title.includes('Trae CN result'))).toBe(true)
  })
})
