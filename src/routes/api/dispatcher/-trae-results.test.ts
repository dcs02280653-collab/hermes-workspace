import { describe, expect, it, vi } from 'vitest'
import { routeHandlers } from '../-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

vi.mock('../../../server/dispatcher/adapters/trae-results', () => ({
  recordDispatcherTraeResult: vi.fn(async () => ({ summary: { id: 'mission', status: 'running' }, events: [], runs: [], evidence: [] })),
}))

describe('/api/dispatcher/trae-results', () => {
  it('records Trae CN result callbacks', async () => {
    const mod = await import('./trae-results')
    const res = await routeHandlers(mod.Route).POST({
      request: new Request('http://localhost/api/dispatcher/trae-results', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ missionId: 'mission', summary: 'done', status: 'result_reported' }),
      }),
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.record.summary.id).toBe('mission')
  })
})
