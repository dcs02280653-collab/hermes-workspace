import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

const ensureGatewayProbed = vi.fn(() =>
  Promise.resolve({
    health: true,
    chatCompletions: true,
    models: true,
    streaming: true,
    sessions: false,
    enhancedChat: false,
    skills: false,
    memory: false,
    config: true,
    jobs: false,
    mcp: false,
    mcpFallback: false,
    conductor: false,
    kanban: false,
    dashboard: { available: true, url: 'http://127.0.0.1:9119' },
    probed: true,
  }),
)

const getCapabilities = vi.fn(() => ({
  health: true,
  chatCompletions: true,
  models: true,
  streaming: true,
  sessions: false,
  enhancedChat: false,
  skills: false,
  memory: false,
  config: true,
  jobs: false,
  mcp: false,
  mcpFallback: false,
  conductor: false,
  kanban: false,
  dashboard: { available: true, url: 'http://127.0.0.1:9119' },
  probed: true,
}))

const getResolvedUrls = vi.fn(() => ({
  gateway: 'http://127.0.0.1:8642',
  dashboard: 'http://127.0.0.1:9119',
  source: 'default' as const,
}))

vi.mock('../../server/gateway-capabilities', () => ({
  ensureGatewayProbed,
  getCapabilities,
  getResolvedUrls,
}))

const ensureDiscovery = vi.fn(async () => {})
const forceDiscovery = vi.fn(async () => {})
const getDiscoveryStatus = vi.fn<() => Array<Record<string, unknown>>>(() => [])
const isProviderConfigured = vi.fn(() => false)

vi.mock('../../server/local-provider-discovery', () => ({
  ensureDiscovery,
  forceDiscovery,
  getDiscoveryStatus,
  isProviderConfigured,
  LOCAL_PROVIDER_IDS: ['ollama', 'atomic-chat'],
}))

let tmpHome = ''
const originalEnv: Record<string, string | undefined> = {}

function setEnv(key: string, value: string | undefined) {
  if (!(key in originalEnv)) originalEnv[key] = process.env[key]
  if (value === undefined) delete process.env[key]
  else process.env[key] = value
}

beforeEach(() => {
  tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'provider-runtime-diag-'))
  setEnv('HERMES_HOME', tmpHome)
  setEnv('CLAUDE_HOME', undefined)
  vi.resetModules()
  ensureGatewayProbed.mockClear()
  getCapabilities.mockClear()
  getResolvedUrls.mockClear()
  ensureDiscovery.mockClear()
  forceDiscovery.mockClear()
  getDiscoveryStatus.mockReset()
  getDiscoveryStatus.mockReturnValue([])
  isProviderConfigured.mockReset()
  isProviderConfigured.mockReturnValue(false)
})

afterEach(() => {
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key]
    else process.env[key] = value
  }
  for (const key of Object.keys(originalEnv)) delete originalEnv[key]
  fs.rmSync(tmpHome, { recursive: true, force: true })
})

async function loadHandlers() {
  const mod = await import('./provider-runtime-diagnostics')
  return (mod as any).Route.server.handlers
}

describe('/api/provider-runtime-diagnostics', () => {
  it('returns active provider/model and ok summary for hosted provider config', async () => {
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      'model:\n  default: gpt-5.4\n  provider: openrouter\n',
      'utf-8',
    )

    const handlers = await loadHandlers()
    const res = await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics'),
    })
    const body = await res.json()

    expect(body.active.provider).toBe('openrouter')
    expect(body.active.model).toBe('gpt-5.4')
    expect(body.summary.status).toBe('ok')
  })

  it('returns structured error summary when gateway is unavailable', async () => {
    ensureGatewayProbed.mockResolvedValueOnce({
      health: false,
      chatCompletions: false,
      models: false,
      streaming: false,
      sessions: false,
      enhancedChat: false,
      skills: false,
      memory: false,
      config: false,
      jobs: false,
      mcp: false,
      mcpFallback: false,
      conductor: false,
      kanban: false,
      dashboard: { available: false, url: 'http://127.0.0.1:9119' },
      probed: true,
    })
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      'model:\n  default: gpt-5.4\n  provider: openrouter\n',
      'utf-8',
    )

    const handlers = await loadHandlers()
    const res = await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics'),
    })
    const body = await res.json()

    expect(body.gateway.ok).toBe(false)
    expect(body.dashboard.ok).toBe(false)
    expect(body.summary.status).toBe('error')
    expect(body.summary.message).toContain('无法访问 Gateway')
  })

  it('uses custom provider row base_url and marks local endpoint warning when unreachable', async () => {
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      [
        'model:',
        '  default: qwen3:32b',
        '  provider: ollama',
        'custom_providers:',
        '  - name: ollama',
        '    base_url: http://127.0.0.1:11434/v1',
      ].join('\n'),
      'utf-8',
    )
    getDiscoveryStatus.mockReturnValue([
      {
        id: 'ollama',
        name: 'Ollama',
        online: false,
        modelCount: 0,
        port: 11434,
        lastProbe: 123,
        configured: true,
        needsRestart: false,
      },
    ])
    isProviderConfigured.mockReturnValue(true)

    const handlers = await loadHandlers()
    const res = await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics'),
    })
    const body = await res.json()

    expect(body.active.source).toBe('custom-provider-row')
    expect(body.active.baseUrl).toBe('http://127.0.0.1:11434/v1')
    expect(body.localEndpoint.detected).toBe(true)
    expect(body.localEndpoint.reachable).toBe(false)
    expect(body.summary.status).toBe('warn')
  })

  it('marks local endpoint reachable when discovery reports online models', async () => {
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      [
        'model:',
        '  default: qwen3:32b',
        '  provider: ollama',
        'custom_providers:',
        '  - name: ollama',
        '    base_url: http://127.0.0.1:11434/v1',
      ].join('\n'),
      'utf-8',
    )
    getDiscoveryStatus.mockReturnValue([
      {
        id: 'ollama',
        name: 'Ollama',
        online: true,
        modelCount: 2,
        port: 11434,
        lastProbe: 456,
        configured: true,
        needsRestart: false,
      },
    ])
    isProviderConfigured.mockReturnValue(true)

    const handlers = await loadHandlers()
    const res = await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics'),
    })
    const body = await res.json()

    expect(body.localEndpoint.detected).toBe(true)
    expect(body.localEndpoint.reachable).toBe(true)
    expect(body.localEndpoint.modelsCount).toBe(2)
    expect(body.summary.status).toBe('ok')
    expect(body.advanced.localProviders[0].needsRestart).toBe(false)
  })

  it('warns when fallback is incomplete', async () => {
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      [
        'model:',
        '  default: gpt-5.4',
        '  provider: openrouter',
        'fallback_model:',
        '  provider: ollama',
      ].join('\n'),
      'utf-8',
    )

    const handlers = await loadHandlers()
    const res = await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics'),
    })
    const body = await res.json()

    expect(body.fallback.configured).toBe(true)
    expect(body.fallback.warning).toContain('缺少 provider 或 model')
    expect(body.summary.status).toBe('warn')
  })

  it('forces local discovery when refresh=true', async () => {
    fs.writeFileSync(
      path.join(tmpHome, 'config.yaml'),
      'model:\n  default: gpt-5.4\n  provider: openrouter\n',
      'utf-8',
    )

    const handlers = await loadHandlers()
    await handlers.GET({
      request: new Request('http://localhost/api/provider-runtime-diagnostics?refresh=true'),
    })

    expect(forceDiscovery).toHaveBeenCalled()
  })
})
