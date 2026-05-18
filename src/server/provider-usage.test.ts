import { beforeEach, describe, expect, it, vi } from 'vitest'

async function importFreshProviderUsage() {
  vi.resetModules()
  return import('./provider-usage')
}

beforeEach(() => {
  vi.unstubAllGlobals()
  vi.stubEnv('HERMES_PROVIDER_USAGE_TIMEOUT_MS', '25')
  vi.stubEnv('HERMES_PROVIDER_USAGE_KEYCHAIN_TIMEOUT_MS', '25')
  vi.stubEnv('OPENAI_API_KEY', 'test-openai-key')
  vi.stubEnv('OPENROUTER_API_KEY', 'test-openrouter-key')
})

describe('getProviderUsage', () => {
  it('returns a degraded provider result instead of hanging on a slow upstream', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(
        () =>
          new Promise(() => {
            // intentionally unresolved
          }),
      ),
    )

    const { getProviderUsage } = await importFreshProviderUsage()
    const startedAt = Date.now()
    const payload = await getProviderUsage(true)

    expect(Date.now() - startedAt).toBeLessThan(500)
    expect(payload.ok).toBe(true)
    expect(payload.providers).toHaveLength(4)
    expect(payload.providers.map((provider) => provider.provider)).toEqual([
      'claude',
      'codex',
      'openai',
      'openrouter',
    ])
    expect(
      payload.providers.some((provider) =>
        provider.message?.includes('timed out'),
      ),
    ).toBe(true)
  })
})
