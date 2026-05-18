import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeHandlers } from '../-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

const originalEnv = { ...process.env }
let tempRoot = ''

beforeEach(async () => {
  vi.resetModules()
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-approval-api-'))
  process.env = { ...originalEnv, HERMES_HOME: path.join(tempRoot, '.hermes') }
  delete process.env.CLAUDE_HOME
  await fs.mkdir(process.env.HERMES_HOME!, { recursive: true })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('/api/dispatcher/approvals/$approvalId/decide', () => {
  it('decides an approval and returns the updated mission record', async () => {
    const missions = await import('../dispatcher-missions')
    const now = new Date(Date.UTC(2026, 4, 18, 8, 0, 0)).toISOString()
    await routeHandlers(missions.Route).POST({
      request: new Request('http://localhost/api/dispatcher-missions', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          summary: {
            id: 'mission-approval-api',
            projectId: 'project-api',
            projectName: 'Project API',
            projectPath: tempRoot,
            title: 'Mission Approval API',
            objective: 'verify api approval',
            status: 'blocked',
            currentRound: 1,
            createdAt: now,
            updatedAt: now,
            plan: ['approve'],
            agentCount: 1,
            runCount: 0,
            evidenceCount: 0,
          },
        }),
      }),
    })

    const mod = await import('./approvals/$approvalId/decide')
    const res = await routeHandlers(mod.Route).POST({
      request: new Request('http://localhost/api/dispatcher/approvals/apr-1/decide', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          missionId: 'mission-approval-api',
          decision: 'denied',
          adapterId: 'codex',
          action: 'codex-goal-runner',
        }),
      }),
      params: { approvalId: 'apr-1' },
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.approval.decision).toBe('denied')
    expect(body.record.evidence[0].kind).toBe('approval')
  })
})
