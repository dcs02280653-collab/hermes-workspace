export type DispatcherAdapterKind =
  | 'agent'
  | 'browser'
  | 'filesystem'
  | 'terminal'
  | 'memory'
  | 'swarm'
  | 'external'
  | 'automation'

export type DispatcherRiskLevel = 'low' | 'medium' | 'high'

export type DispatcherApprovalAction =
  | 'external-send'
  | 'browser-submit'
  | 'file-delete'
  | 'git-push'
  | 'publish'
  | 'payment'
  | 'credential-access'
  | 'permission-change'
  | 'schedule-create'
  | 'schedule-run'
  | 'schedule-delete'

export type DispatcherEvidenceKind =
  | 'file'
  | 'command'
  | 'http'
  | 'browser'
  | 'screenshot'
  | 'log'
  | 'test'
  | 'memory'
  | 'decision'
  | 'approval'
  | 'schedule'

export type DispatcherAdapterCapability = {
  id: string
  label: string
  description: string
  outputKinds: Array<DispatcherEvidenceKind>
  canRunInBackground: boolean
  requiresProjectPath: boolean
}

export type DispatcherAdapterRiskPolicy = {
  defaultRisk: DispatcherRiskLevel
  requiresApprovalFor: Array<DispatcherApprovalAction>
  secretRedaction: 'required'
}

export type DispatcherAdapterHealthStatus =
  | 'available'
  | 'degraded'
  | 'unavailable'

export type DispatcherAdapterHealth = {
  status: DispatcherAdapterHealthStatus
  checkedAt: string
  message: string
  evidence?: string
}

export type DispatcherAdapterManifest = {
  id: string
  label: string
  kind: DispatcherAdapterKind
  description: string
  enabled: boolean
  capabilities: Array<DispatcherAdapterCapability>
  riskPolicy: DispatcherAdapterRiskPolicy
}

export type DispatcherAdapterProjection = {
  manifest: DispatcherAdapterManifest
  health: DispatcherAdapterHealth
}

export type DispatcherAdapterRegistryEntry = {
  manifest: DispatcherAdapterManifest
  healthCheck: () => Promise<DispatcherAdapterHealth>
}
