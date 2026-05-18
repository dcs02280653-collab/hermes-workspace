import { describe, expect, it, vi } from 'vitest'
import { routeHandlers } from '../-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

describe('/api/dispatcher/adapters', () => {
  it('returns adapter manifests and health', async () => {
    const mod = await import('./adapters')
    const res = await routeHandlers(mod.Route).GET({
      request: new Request('http://localhost/api/dispatcher/adapters'),
    })
    const body = await res.json()
    expect(body.ok).toBe(true)
    expect(body.adapters.map((entry: any) => entry.manifest.id)).toContain(
      'swarm',
    )
    expect(body.adapters.map((entry: any) => entry.manifest.id)).toContain(
      'automation',
    )
    expect(
      body.adapters.find((entry: any) => entry.manifest.id === 'cloud-code')
        .health.status,
    ).toBe('unavailable')
  })
})
