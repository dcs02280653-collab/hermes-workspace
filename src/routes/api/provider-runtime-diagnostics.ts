import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import YAML from 'yaml'
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import {
  ensureGatewayProbed,
  getResolvedUrls,
} from '../../server/gateway-capabilities'
import {
  LOCAL_PROVIDER_IDS,
  ensureDiscovery,
  forceDiscovery,
  getDiscoveryStatus,
  isProviderConfigured,
} from '../../server/local-provider-discovery'

const HERMES_HOME =
  process.env.HERMES_HOME ??
  process.env.CLAUDE_HOME ??
  path.join(os.homedir(), '.hermes')
const CONFIG_PATH = path.join(HERMES_HOME, 'config.yaml')

type DiagnosticsSource =
  | 'model.provider'
  | 'top-level-provider'
  | 'custom-provider-row'
  | 'unknown'

type DiagnosticsPayload = {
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
    source: DiagnosticsSource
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

const PROVIDER_LABELS: Record<string, string> = {
  nous: 'Nous Portal',
  'openai-codex': 'OpenAI Codex',
  anthropic: 'Anthropic',
  openrouter: 'OpenRouter',
  zai: 'Z.AI / GLM',
  'kimi-coding': 'Kimi / Moonshot',
  minimax: 'MiniMax',
  'minimax-cn': 'MiniMax (China)',
  xiaomi: 'Xiaomi MiMo',
  ollama: 'Ollama',
  'atomic-chat': 'Atomic Chat',
  custom: 'Custom OpenAI-compatible',
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readConfig(): Record<string, unknown> {
  try {
    const raw = fs.readFileSync(CONFIG_PATH, 'utf-8')
    const parsed = YAML.parse(raw)
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {}
  } catch {
    return {}
  }
}

function findCustomProviderRow(
  config: Record<string, unknown>,
  providerId: string,
): Record<string, unknown> | null {
  const rows = Array.isArray(config.custom_providers)
    ? (config.custom_providers as Array<unknown>)
    : []
  for (const row of rows) {
    const record = asRecord(row)
    const rowName = readString(record.name)
    if (rowName && rowName.toLowerCase() === providerId.toLowerCase()) {
      return record
    }
  }
  return null
}

function resolveActive(config: Record<string, unknown>) {
  const modelField = config.model
  let provider = readString(config.provider)
  let model = ''
  let baseUrl = readString(config.base_url)
  let source: DiagnosticsSource = 'unknown'

  if (typeof modelField === 'string') {
    model = modelField.trim()
    if (provider) source = 'top-level-provider'
  } else if (modelField && typeof modelField === 'object') {
    const modelObj = modelField as Record<string, unknown>
    model = readString(modelObj.default)
    const modelProvider = readString(modelObj.provider)
    const modelBaseUrl = readString(modelObj.base_url)
    if (modelProvider) {
      provider = modelProvider
      source = 'model.provider'
    }
    if (modelBaseUrl) baseUrl = modelBaseUrl
  }

  const customRow = provider ? findCustomProviderRow(config, provider) : null
  if (customRow) {
    const rowBaseUrl = readString(customRow.base_url)
    if (rowBaseUrl) baseUrl = rowBaseUrl
    source = 'custom-provider-row'
  }

  const localEndpoint = Boolean(
    provider &&
    (LOCAL_PROVIDER_IDS.includes(provider) ||
      /^https?:\/\/(127\.0\.0\.1|localhost)/i.test(baseUrl)),
  )

  return {
    provider,
    providerLabel: PROVIDER_LABELS[provider] || provider || '未配置',
    model,
    baseUrl,
    source,
    localEndpoint,
  }
}

function resolveFallback(
  config: Record<string, unknown>,
  active: ReturnType<typeof resolveActive>,
) {
  const fb = asRecord(config.fallback_model)
  const provider = readString(fb.provider)
  const model = readString(fb.model)
  const baseUrl = readString(fb.base_url)
  const configured = Boolean(provider || model || baseUrl)

  let warning: string | null = null
  if (configured && (!provider || !model)) {
    warning = 'Fallback 已填写，但缺少 provider 或 model。'
  } else if (
    configured &&
    provider === active.provider &&
    model === active.model
  ) {
    warning =
      'Fallback 与当前主 provider/model 完全相同，可能不会带来实际回退。'
  } else if (configured && LOCAL_PROVIDER_IDS.includes(provider) && !baseUrl) {
    warning =
      '本地 fallback provider 通常需要 base URL；请确认它能被 Hermes Agent 正确解析。'
  }

  return { configured, provider, model, baseUrl, warning }
}

function summarize(
  gatewayOk: boolean,
  dashboardOk: boolean,
  active: ReturnType<typeof resolveActive>,
  fallback: ReturnType<typeof resolveFallback>,
  localEndpoint: DiagnosticsPayload['localEndpoint'],
): DiagnosticsPayload['summary'] {
  if (!gatewayOk) {
    return {
      status: 'error',
      message: '无法访问 Gateway。请先检查连接设置或确认 Hermes Agent 已启动。',
    }
  }

  if (!active.provider || !active.model) {
    return {
      status: 'warn',
      message: 'Gateway 已连接，但默认 provider 或 model 尚未完整配置。',
    }
  }

  if (active.localEndpoint && !localEndpoint.reachable) {
    return {
      status: 'warn',
      message:
        '当前配置指向本地模型端点，但该地址未响应。请检查 Ollama / Atomic Chat 是否已启动。',
    }
  }

  if (fallback.warning) {
    return {
      status: 'warn',
      message: fallback.warning,
    }
  }

  if (!dashboardOk) {
    return {
      status: 'warn',
      message:
        '核心 Gateway 正常，但 Dashboard 不可达。高级配置与扩展 API 可能不可用。',
    }
  }

  return {
    status: 'ok',
    message: '连接正常；当前生效 provider/model 已解析。',
  }
}

export const Route = createFileRoute('/api/provider-runtime-diagnostics')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ error: 'Unauthorized' }, { status: 401 })
        }

        const url = new URL(request.url)
        const refresh = url.searchParams.get('refresh') === 'true'
        if (refresh) await forceDiscovery()
        else await ensureDiscovery()

        const startedAt = Date.now()
        const capabilities = await ensureGatewayProbed()
        const latencyMs = Date.now() - startedAt
        const resolvedUrls = getResolvedUrls()
        const config = readConfig()
        const active = resolveActive(config)
        const fallback = resolveFallback(config, active)
        const localStatuses = getDiscoveryStatus()
        const localStatus = active.provider
          ? localStatuses.find((item) => item.id === active.provider) || null
          : null

        const localEndpoint: DiagnosticsPayload['localEndpoint'] = {
          detected: active.localEndpoint,
          reachable: localStatus?.online ?? false,
          modelsCount: localStatus ? localStatus.modelCount : null,
          providerId: localStatus?.id ?? active.provider,
          error:
            active.localEndpoint && !localStatus?.online
              ? '本地端点未响应或未被自动发现。'
              : null,
        }

        const payload: DiagnosticsPayload = {
          gateway: {
            url: resolvedUrls.gateway,
            ok: capabilities.health || capabilities.chatCompletions,
            latencyMs,
          },
          dashboard: {
            url: resolvedUrls.dashboard,
            ok: capabilities.dashboard.available,
          },
          active,
          fallback,
          localEndpoint,
          summary: summarize(
            capabilities.health || capabilities.chatCompletions,
            capabilities.dashboard.available,
            active,
            fallback,
            localEndpoint,
          ),
          advanced: {
            connectionSource: resolvedUrls.source,
            capabilities,
            localProviders: localStatuses.map((item) => ({
              ...item,
              configured: isProviderConfigured(item.id),
              needsRestart: item.online && !isProviderConfigured(item.id),
            })),
          },
        }

        return json(payload)
      },
    },
  },
})
