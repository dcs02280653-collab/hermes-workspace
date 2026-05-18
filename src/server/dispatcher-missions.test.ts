import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  listDispatcherMissionSummaries,
  persistDispatcherMissionSnapshot,
  readDispatcherMissionRecord,
} from './dispatcher-missions'

const originalEnv = { ...process.env }
let tempRoot = ''

function iso(offsetMs = 0): string {
  return new Date(Date.UTC(2026, 4, 18, 8, 0, 0) + offsetMs).toISOString()
}

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-missions-'))
  process.env = { ...originalEnv }
  process.env.HERMES_HOME = path.join(tempRoot, '.hermes')
  delete process.env.CLAUDE_HOME
  await fs.mkdir(process.env.HERMES_HOME, { recursive: true })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher mission persistence', () => {
  it('persists summary, append-only events, runs, evidence, and index', async () => {
    await persistDispatcherMissionSnapshot({
      summary: {
        id: 'mission-1',
        projectId: 'project-a',
        projectName: 'Project A',
        projectPath: path.join(tempRoot, 'project-a'),
        title: 'Mission · Project A',
        objective: '排查 Hermes Workspace 卡住',
        status: 'running',
        mode: 'swarm',
        missionId: 'conductor-1',
        currentRound: 1,
        createdAt: iso(),
        updatedAt: iso(),
        plan: ['scan', 'dispatch'],
        agentCount: 1,
        runCount: 1,
        evidenceCount: 0,
      },
      events: [
        {
          id: 'evt-1',
          at: iso(),
          type: 'received',
          title: 'Queued',
          detail: 'Project A',
          data: { workerId: 'orchestrator' },
        },
      ],
      runs: [
        {
          id: 'run-1',
          adapterId: 'swarm',
          label: 'orchestrator',
          status: 'running',
          task: 'scan',
          updatedAt: iso(),
        },
      ],
    })

    await persistDispatcherMissionSnapshot({
      summary: {
        id: 'mission-1',
        projectId: 'project-a',
        projectName: 'Project A',
        projectPath: path.join(tempRoot, 'project-a'),
        title: 'Mission · Project A',
        objective: '排查 Hermes Workspace 卡住',
        status: 'done',
        mode: 'swarm',
        missionId: 'conductor-1',
        currentRound: 1,
        createdAt: iso(),
        updatedAt: iso(1000),
        result: 'root cause found',
        plan: ['scan', 'dispatch'],
        agentCount: 1,
        runCount: 1,
        evidenceCount: 1,
      },
      events: [
        {
          id: 'evt-1',
          at: iso(),
          type: 'received',
          title: 'Queued',
          detail: 'Project A',
        },
        {
          id: 'evt-2',
          at: iso(1000),
          type: 'note',
          title: 'Done',
          detail: 'root cause found',
        },
      ],
      runs: [
        {
          id: 'run-1',
          adapterId: 'swarm',
          label: 'orchestrator',
          status: 'done',
          task: 'scan',
          evidence: 'root cause found',
          updatedAt: iso(1000),
        },
      ],
      evidence: [
        {
          id: 'ev-1',
          kind: 'test',
          title: 'mission persistence test',
          summary: 'passed',
          createdAt: iso(1000),
        },
      ],
    })

    const record = await readDispatcherMissionRecord('mission-1')
    expect(record?.summary.status).toBe('done')
    expect(record?.events.map((event) => event.id)).toEqual(['evt-1', 'evt-2'])
    expect(record?.runs[0].status).toBe('done')
    expect(record?.evidence[0].id).toBe('ev-1')

    const summaries = await listDispatcherMissionSummaries()
    expect(summaries).toHaveLength(1)
    expect(summaries[0].id).toBe('mission-1')
    expect(summaries[0].runCount).toBe(1)
    expect(summaries[0].evidenceCount).toBe(1)

    await expect(
      fs.readFile(
        path.join(
          process.env.HERMES_HOME!,
          'webui_state',
          'dispatcher',
          'missions',
          'mission-1',
          'SUMMARY.md',
        ),
        'utf-8',
      ),
    ).resolves.toContain('root cause found')
  })

  it('survives concurrent snapshot writes for the same mission id', async () => {
    const baseSummary = {
      id: 'mission-concurrent',
      projectId: 'project-a',
      projectName: 'Project A',
      projectPath: path.join(tempRoot, 'project-a'),
      title: 'Mission · Project A',
      objective: '并发写入 smoke',
      status: 'running' as const,
      currentRound: 1,
      createdAt: iso(),
      updatedAt: iso(),
      plan: ['scan'],
      agentCount: 1,
      runCount: 0,
      evidenceCount: 0,
    }

    await Promise.all(
      Array.from({ length: 5 }, (_, index) =>
        persistDispatcherMissionSnapshot({
          summary: {
            ...baseSummary,
            updatedAt: iso(index * 1000),
          },
          events: [
            {
              id: `evt-${index}`,
              at: iso(index * 1000),
              type: 'note',
              title: `event ${index}`,
              detail: `detail ${index}`,
            },
          ],
          runs: [
            {
              id: `run-${index}`,
              adapterId: 'terminal',
              label: 'Terminal',
              status: 'done',
              task: `check ${index}`,
              updatedAt: iso(index * 1000),
            },
          ],
        }),
      ),
    )

    const record = await readDispatcherMissionRecord('mission-concurrent')
    expect(record?.summary.id).toBe('mission-concurrent')
    expect(record?.events.length).toBeGreaterThan(0)
    expect(record?.runs.length).toBeGreaterThan(0)
  })
})
