export type ProviderRuntimeDiagnostics = {
  gateway: {
    url: string
    ok: boolean
    latencyMs: number | null
  }
  dashboard: {
    url: string
    ok: boolean
  }
  active: {
    provider: string
    providerLabel: string
    model: string
    baseUrl: string
    source:
      | 'model.provider'
      | 'top-level-provider'
      | 'custom-provider-row'
      | 'unknown'
    localEndpoint: boolean
  }
  fallback: {
    configured: boolean
    provider: string
    model: string
    baseUrl: string
    warning: string | null
  }
  localEndpoint: {
    detected: boolean
    reachable: boolean
    modelsCount: number | null
    providerId: string
    error: string | null
  }
  summary: {
    status: 'ok' | 'warn' | 'error'
    message: string
  }
  advanced: {
    connectionSource: 'override' | 'env' | 'default'
    capabilities: Record<string, unknown>
    localProviders: Array<{
      id: string
      name: string
      online: boolean
      modelCount: number
      configured: boolean
      port: number
      lastProbe: number
      needsRestart: boolean
    }>
  }
}

export function summarizeProviderDiagnosticsCopy(
  data: ProviderRuntimeDiagnostics,
): string {
  return [
    `Gateway: ${data.gateway.ok ? 'ok' : 'fail'} (${data.gateway.url})`,
    `Dashboard: ${data.dashboard.ok ? 'ok' : 'fail'} (${data.dashboard.url})`,
    `Active provider: ${data.active.providerLabel || data.active.provider || 'unknown'}`,
    `Active model: ${data.active.model || 'not configured'}`,
    `Effective base URL: ${data.active.baseUrl || 'n/a'}`,
    `Fallback: ${data.fallback.configured ? `${data.fallback.provider || '?'} / ${data.fallback.model || '?'}` : 'disabled'}`,
    `Local endpoint: ${data.localEndpoint.detected ? data.localEndpoint.reachable ? 'reachable' : 'unreachable' : 'not-local'}`,
    `Summary: ${data.summary.message}`,
  ].join('\n')
}

export function providerDiagnosticsStatusTone(
  status: ProviderRuntimeDiagnostics['summary']['status'],
): string {
  if (status === 'ok') {
    return 'border-emerald-200 bg-emerald-50 text-emerald-700'
  }
  if (status === 'warn') {
    return 'border-amber-200 bg-amber-50 text-amber-700'
  }
  return 'border-red-200 bg-red-50 text-red-700'
}

export function providerDiagnosticsSourceLabel(
  source: ProviderRuntimeDiagnostics['active']['source'],
): string {
  switch (source) {
    case 'model.provider':
      return '来自 model.provider'
    case 'top-level-provider':
      return '来自顶层 provider'
    case 'custom-provider-row':
      return '来自 custom provider 行'
    default:
      return '来源未识别'
  }
}

export function providerDiagnosticsConnectionSourceLabel(
  source: ProviderRuntimeDiagnostics['advanced']['connectionSource'],
): string {
  switch (source) {
    case 'override':
      return '运行时 override'
    case 'env':
      return '环境变量'
    default:
      return '默认值'
  }
}
