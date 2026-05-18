import { describe, expect, it, vi } from 'vitest'
import { routeHandlers } from '../-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

describe('/api/dispatcher/codex-goal', () => {
  it('returns approval-gated Codex goal runner evidence', async () => {
    const mod = await import('./codex-goal')
    const res = await routeHandlers(mod.Route).POST({
      request: new Request('http://localhost/api/dispatcher/codex-goal', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ missionId: 'mission', objective: 'verify', projectPath: '/tmp/project' }),
      }),
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.approvalRequired).toBe(true)
    expect(body.run.status).toBe('blocked')
  })
})
