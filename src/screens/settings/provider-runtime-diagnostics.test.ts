import { describe, expect, it } from 'vitest'
import {
  providerDiagnosticsConnectionSourceLabel,
  providerDiagnosticsSourceLabel,
  providerDiagnosticsStatusTone,
  summarizeProviderDiagnosticsCopy,
} from './provider-runtime-diagnostics'
import type { ProviderRuntimeDiagnostics } from './provider-runtime-diagnostics'

const sample: ProviderRuntimeDiagnostics = {
  gateway: {
    url: 'http://127.0.0.1:8642',
    ok: true,
    latencyMs: 12,
  },
  dashboard: {
    url: 'http://127.0.0.1:9119',
    ok: false,
  },
  active: {
    provider: 'ollama',
    providerLabel: 'Ollama',
    model: 'qwen3:32b',
    baseUrl: 'http://127.0.0.1:11434/v1',
    source: 'custom-provider-row',
    localEndpoint: true,
  },
  fallback: {
    configured: true,
    provider: 'openrouter',
    model: 'gpt-5.4',
    baseUrl: '',
    warning: null,
  },
  localEndpoint: {
    detected: true,
    reachable: false,
    modelsCount: 0,
    providerId: 'ollama',
    error: '本地端点未响应或未被自动发现。',
  },
  summary: {
    status: 'warn',
    message: '当前配置指向本地模型端点，但该地址未响应。请检查 Ollama / Atomic Chat 是否已启动。',
  },
  advanced: {
    connectionSource: 'env',
    capabilities: {},
    localProviders: [],
  },
}

describe('provider runtime diagnostics helpers', () => {
  it('builds a copyable runtime summary for end users', () => {
    const text = summarizeProviderDiagnosticsCopy(sample)

    expect(text).toContain('Gateway: ok (http://127.0.0.1:8642)')
    expect(text).toContain('Dashboard: fail (http://127.0.0.1:9119)')
    expect(text).toContain('Active provider: Ollama')
    expect(text).toContain('Active model: qwen3:32b')
    expect(text).toContain('Effective base URL: http://127.0.0.1:11434/v1')
    expect(text).toContain('Fallback: openrouter / gpt-5.4')
    expect(text).toContain('Local endpoint: unreachable')
    expect(text).toContain('Summary: 当前配置指向本地模型端点')
  })

  it('maps status and provenance labels for visible UI text', () => {
    expect(providerDiagnosticsStatusTone('ok')).toContain('emerald')
    expect(providerDiagnosticsStatusTone('warn')).toContain('amber')
    expect(providerDiagnosticsStatusTone('error')).toContain('red')
    expect(providerDiagnosticsSourceLabel('model.provider')).toBe(
      '来自 model.provider',
    )
    expect(providerDiagnosticsSourceLabel('custom-provider-row')).toBe(
      '来自 custom provider 行',
    )
    expect(providerDiagnosticsConnectionSourceLabel('override')).toBe(
      '运行时 override',
    )
    expect(providerDiagnosticsConnectionSourceLabel('env')).toBe('环境变量')
    expect(providerDiagnosticsConnectionSourceLabel('default')).toBe('默认值')
  })

  it('falls back to safe defaults when fields are missing', () => {
    const text = summarizeProviderDiagnosticsCopy({
      ...sample,
      active: {
        ...sample.active,
        provider: '',
        providerLabel: '',
        model: '',
        baseUrl: '',
      },
      fallback: {
        ...sample.fallback,
        configured: false,
      },
      localEndpoint: {
        ...sample.localEndpoint,
        detected: false,
      },
    })

    expect(text).toContain('Active provider: unknown')
    expect(text).toContain('Active model: not configured')
    expect(text).toContain('Effective base URL: n/a')
    expect(text).toContain('Fallback: disabled')
    expect(text).toContain('Local endpoint: not-local')
  })
})
