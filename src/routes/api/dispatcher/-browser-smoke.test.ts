import { describe, expect, it, vi } from 'vitest'
import { routeHandlers } from '../-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

vi.mock('../../../server/dispatcher/adapters/browser-smoke', () => ({
  runDispatcherBrowserSmoke: vi.fn(async () => ({
    run: { id: 'run', adapterId: 'browser', label: 'Browser', status: 'done', task: 'smoke', updatedAt: new Date().toISOString() },
    evidence: { id: 'ev', kind: 'browser', title: 'Browser smoke', summary: 'ok', createdAt: new Date().toISOString() },
    consoleErrors: [],
    failedRequests: [],
  })),
}))

describe('/api/dispatcher/browser-smoke', () => {
  it('accepts safe browser smoke requests', async () => {
    const mod = await import('./browser-smoke')
    const res = await routeHandlers(mod.Route).POST({
      request: new Request('http://localhost/api/dispatcher/browser-smoke', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ missionId: 'mission', url: 'http://127.0.0.1:3000/dispatcher' }),
      }),
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.consoleErrors).toEqual([])
  })
})
