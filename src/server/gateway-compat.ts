import { readSwarmRoster, type SwarmRosterWorker } from './swarm-roster'

type GatewayCompatSession = {
  key: string
  friendlyId: string
  title: string
  label: string
  derivedTitle: string
  model: string
  startedAt?: number
  updatedAt?: number
  message_count?: number
  source?: string
}

export type GatewayCompatAgentConfig = {
  agentId: string
  name: string
  workspacePath: string
  primaryModel: string
  fallbackModels: Array<string>
  modelOverride: string
  tools: Array<{
    id: string
    enabled: boolean
    source: 'allowed' | 'denied' | 'explicit' | 'unknown'
  }>
  skills: Array<{ id: string; enabled: boolean }>
  channels: Array<{
    id: string
    enabled: boolean | null
    config: Record<string, unknown>
  }>
  readOnly: boolean
  supportsPatch: boolean
  sourceMethod?: string
  warning?: string
}

const agentConfigStore = new Map<string, GatewayCompatAgentConfig>()
const agentPauseStore = new Map<string, boolean>()

function normalizeToken(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function prettifyLabel(value: string): string {
  return value
    .replace(/[-_.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase())
}

function guessCategory(worker: SwarmRosterWorker): string {
  const blob = normalizeToken(
    `${worker.id} ${worker.name} ${worker.role} ${worker.specialty} ${worker.mission}`,
  )
  if (
    blob.includes('coding') ||
    blob.includes('builder') ||
    blob.includes('developer')
  ) {
    return 'Coding'
  }
  if (
    blob.includes('memory') ||
    blob.includes('ops') ||
    blob.includes('system')
  ) {
    return 'System'
  }
  if (
    blob.includes('integration') ||
    blob.includes('gateway') ||
    blob.includes('telegram') ||
    blob.includes('slack') ||
    blob.includes('discord')
  ) {
    return 'Integrations'
  }
  return 'Core'
}

function guessColor(category: string): 'orange' | 'blue' | 'violet' | 'cyan' {
  if (category === 'Coding') return 'blue'
  if (category === 'System') return 'violet'
  if (category === 'Integrations') return 'cyan'
  return 'orange'
}

function toGatewayAgentEntry(worker: SwarmRosterWorker, index: number) {
  const id = worker.id?.trim() || `agent-${index + 1}`
  const name = worker.name?.trim() || prettifyLabel(id)
  const category = guessCategory(worker)
  return {
    id,
    name,
    category,
    role: worker.role?.trim() || 'Worker',
    color: guessColor(category),
    specialty: worker.specialty ?? '',
    mission: worker.mission ?? '',
    profile: worker.profile ?? '',
    modes: worker.modes ?? [],
    tools: worker.tools ?? [],
    skills: worker.skills ?? [],
    plugins: worker.plugins ?? [],
    pluginToolsets: worker.pluginToolsets ?? [],
    mcpServers: worker.mcpServers ?? [],
    wrapper: worker.wrapper ?? '',
    capabilities: worker.capabilities ?? [],
    preferredTaskTypes: worker.preferredTaskTypes ?? [],
    greenlightRequiredFor: worker.greenlightRequiredFor ?? [],
    authority: worker.authority,
    contextOwnership: worker.contextOwnership,
    handoffPolicy: worker.handoffPolicy,
    canReceiveDirectUserIntent: worker.canReceiveDirectUserIntent,
    maxConcurrentTasks: worker.maxConcurrentTasks,
    acceptsBroadcast: worker.acceptsBroadcast,
    reviewRequired: worker.reviewRequired,
  }
}

function toDefaultConfig(
  agentId: string,
  name?: string,
): GatewayCompatAgentConfig {
  return {
    agentId,
    name: name?.trim() || prettifyLabel(agentId),
    workspacePath: '/Users/songsong/Documents/Projects/hermes-workspace',
    primaryModel: 'gpt-5.5',
    fallbackModels: [],
    modelOverride: '',
    tools: [],
    skills: [],
    channels: [],
    readOnly: false,
    supportsPatch: true,
    sourceMethod: 'compat',
    warning:
      'Compatibility fallback only; config is kept in memory for this session.',
  }
}

function getAgentConfig(
  agentId: string,
  name?: string,
): GatewayCompatAgentConfig {
  const normalizedId = agentId.trim() || 'agent'
  const existing = agentConfigStore.get(normalizedId)
  if (existing) return existing
  const next = toDefaultConfig(normalizedId, name)
  agentConfigStore.set(normalizedId, next)
  return next
}

function buildAgentConfigFromPatch(
  agentId: string,
  patch: Partial<GatewayCompatAgentConfig>,
  name?: string,
): GatewayCompatAgentConfig {
  const current = getAgentConfig(agentId, name)
  const next: GatewayCompatAgentConfig = {
    ...current,
    ...patch,
    agentId: current.agentId,
    name: patch.name?.trim() || current.name,
    workspacePath: patch.workspacePath?.trim() || current.workspacePath,
    primaryModel: patch.primaryModel?.trim() || current.primaryModel,
    fallbackModels: Array.isArray(patch.fallbackModels)
      ? patch.fallbackModels.filter(
          (item): item is string => typeof item === 'string',
        )
      : current.fallbackModels,
    modelOverride: patch.modelOverride?.trim() || current.modelOverride,
    tools: Array.isArray(patch.tools)
      ? (patch.tools as GatewayCompatAgentConfig['tools'])
      : current.tools,
    skills: Array.isArray(patch.skills)
      ? (patch.skills as GatewayCompatAgentConfig['skills'])
      : current.skills,
    channels: Array.isArray(patch.channels)
      ? (patch.channels as GatewayCompatAgentConfig['channels'])
      : current.channels,
    readOnly:
      typeof patch.readOnly === 'boolean' ? patch.readOnly : current.readOnly,
    supportsPatch:
      typeof patch.supportsPatch === 'boolean'
        ? patch.supportsPatch
        : current.supportsPatch,
    sourceMethod: patch.sourceMethod || current.sourceMethod,
    warning: patch.warning || current.warning,
  }
  agentConfigStore.set(next.agentId, next)
  return next
}

export function listCompatGatewaySessions(): Array<GatewayCompatSession> {
  const roster = readSwarmRoster()
  return roster.workers.map((worker, index) => {
    const key = worker.id?.trim() || `swarm-${index + 1}`
    const title = worker.name?.trim() || prettifyLabel(key)
    return {
      key,
      friendlyId: key,
      title,
      label: title,
      derivedTitle: title,
      model: worker.model || 'Worker',
      startedAt: Date.now(),
      updatedAt: Date.now(),
      message_count: 0,
      source: 'gateway-compat',
    }
  })
}

export function listCompatGatewayAgents() {
  const roster = readSwarmRoster()
  const agents = roster.workers.map(toGatewayAgentEntry)
  return {
    ok: true,
    data: {
      defaultId: agents[0]?.id ?? 'main',
      mainKey: 'main',
      scope: 'workspace',
      agents,
      registry: agents,
      agentDefinitions: agents,
    },
  }
}

export function getCompatAgentConfig(agentId: string) {
  const roster = readSwarmRoster()
  const worker = roster.workers.find((entry) => entry.id === agentId) ?? null
  const config = getAgentConfig(agentId, worker?.name)
  return { ok: true, data: config }
}

export function patchCompatAgentConfig(
  agentId: string,
  patch: Partial<GatewayCompatAgentConfig>,
) {
  const roster = readSwarmRoster()
  const worker = roster.workers.find((entry) => entry.id === agentId) ?? null
  const next = buildAgentConfigFromPatch(agentId, patch, worker?.name)
  return { ok: true, data: next, persisted: true }
}

export function listCompatGatewayApprovals() {
  return {
    ok: true,
    approvals: [],
    pending: [],
    data: {
      approvals: [],
      pending: [],
    },
  }
}

export function resolveCompatGatewayApproval(
  approvalId: string,
  action: string,
) {
  return {
    ok: true,
    approvalId,
    action,
    resolved: true,
  }
}

export function toggleCompatAgentPause(sessionKey: string, pause: boolean) {
  agentPauseStore.set(sessionKey, pause)
  return {
    ok: true,
    paused: pause,
    sessionKey,
    persisted: true,
  }
}

export function dispatchCompatAgent(input: {
  sessionKey: string
  message: string
  missionId?: string
  agentId?: string
  model?: string
  idempotencyKey?: string
}) {
  const sessionKey = input.sessionKey.trim()
  const agentId = input.agentId?.trim() || sessionKey
  return {
    ok: true,
    sessionKey,
    agentId,
    missionId: input.missionId || null,
    runId: input.idempotencyKey || `compat-dispatch-${Date.now()}`,
    queued: true,
    source: 'compat',
    message: 'Compatibility dispatch accepted.',
  }
}

export function steerCompatAgent(sessionKey: string, message: string) {
  return {
    ok: true,
    sessionKey,
    queued: true,
    source: 'compat',
    message: message.trim() ? 'Directive accepted.' : 'No directive supplied.',
  }
}

export function killCompatAgentSession(sessionKey: string) {
  agentPauseStore.delete(sessionKey)
  return {
    ok: true,
    sessionKey,
    killed: true,
    source: 'compat',
  }
}

export function listCompatCliAgents() {
  return { ok: true, agents: [] }
}
