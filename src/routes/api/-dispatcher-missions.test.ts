import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeHandlers } from './-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

const originalEnv = { ...process.env }
let tempRoot = ''

beforeEach(async () => {
  vi.resetModules()
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-missions-api-'))
  process.env = { ...originalEnv }
  process.env.HERMES_HOME = path.join(tempRoot, '.hermes')
  delete process.env.CLAUDE_HOME
  await fs.mkdir(process.env.HERMES_HOME, { recursive: true })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('/api/dispatcher-missions', () => {
  it('persists, lists, and reads mission snapshots', async () => {
    const listRoute = await import('./dispatcher-missions')
    const detailRoute = await import('./dispatcher-missions.$missionId')
    const now = new Date(Date.UTC(2026, 4, 18, 8, 0, 0)).toISOString()

    const postRes = await routeHandlers(listRoute.Route).POST({
      request: new Request('http://localhost/api/dispatcher-missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          summary: {
            id: 'mission-api-1',
            projectId: 'project-api',
            projectName: 'Project API',
            projectPath: tempRoot,
            title: 'Mission API',
            objective: 'verify api',
            status: 'running',
            currentRound: 1,
            createdAt: now,
            updatedAt: now,
            plan: ['persist'],
            agentCount: 1,
            runCount: 1,
            evidenceCount: 0,
          },
          events: [
            {
              id: 'evt-api-1',
              at: now,
              type: 'received',
              title: 'Queued',
              detail: 'verify api',
            },
          ],
          runs: [
            {
              id: 'run-api-1',
              adapterId: 'codex',
              label: 'Codex',
              status: 'running',
              task: 'verify api',
              updatedAt: now,
            },
          ],
        }),
      }),
    })
    const postBody = await postRes.json()
    expect(postBody.ok).toBe(true)
    expect(postBody.record.summary.id).toBe('mission-api-1')

    const getRes = await routeHandlers(listRoute.Route).GET({
      request: new Request('http://localhost/api/dispatcher-missions'),
    })
    const getBody = await getRes.json()
    expect(getBody.ok).toBe(true)
    expect(getBody.missions[0].id).toBe('mission-api-1')

    const detailRes = await routeHandlers(detailRoute.Route).GET({
      request: new Request('http://localhost/api/dispatcher-missions/mission-api-1'),
      params: { missionId: 'mission-api-1' },
    })
    const detailBody = await detailRes.json()
    expect(detailBody.ok).toBe(true)
    expect(detailBody.record.runs[0].adapterId).toBe('codex')
    expect(detailBody.room.missionId).toBe('mission-api-1')
    expect(detailBody.room.roster.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining(['coordinator', 'codex']),
    )
    expect(detailBody.room.transcript.map((item: { id: string }) => item.id)).toEqual(
      expect.arrayContaining(['event-evt-api-1', 'run-run-api-1']),
    )

    const actionRes = await routeHandlers(detailRoute.Route).POST({
      request: new Request('http://localhost/api/dispatcher-missions/mission-api-1', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          kind: 'kanban-ref',
          text: 'Link Kanban task',
          kanbanTaskId: 'KB-API-1',
        }),
      }),
      params: { missionId: 'mission-api-1' },
    })
    const actionBody = await actionRes.json()
    expect(actionBody.ok).toBe(true)
    expect(actionBody.record.evidence.some((item: { metadata?: Record<string, unknown> }) => item.metadata?.kanbanTaskId === 'KB-API-1')).toBe(true)
    expect(
      actionBody.room.transcript.some((item: { refs: Array<{ kind: string; id?: string }> }) =>
        item.refs.some((ref) => ref.kind === 'task' && ref.id === 'KB-API-1'),
      ),
    ).toBe(true)
  })
})
