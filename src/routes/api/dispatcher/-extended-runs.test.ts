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

let tempRoot = ''

beforeEach(async () => {
  vi.resetModules()
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-extended-api-'))
})

afterEach(async () => {
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('/api/dispatcher/extended-runs', () => {
  it('returns extended adapter boundary runs', async () => {
    const projectPath = path.join(tempRoot, 'project')
    await fs.mkdir(projectPath, { recursive: true })

    const mod = await import('./extended-runs')
    const res = await routeHandlers(mod.Route).POST({
      request: new Request('http://localhost/api/dispatcher/extended-runs', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          missionId: 'mission-api-extended',
          objective: 'verify api',
          projectId: 'project-api-extended',
          projectName: 'Project API Extended',
          projectPath,
        }),
      }),
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.runs.map((run: any) => run.adapterId)).toContain('memory')
    expect(body.evidence).toHaveLength(4)
  })
})
