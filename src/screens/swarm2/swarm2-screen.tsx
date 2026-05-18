'use client'

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useQuery } from '@tanstack/react-query'
import { HugeiconsIcon } from '@hugeicons/react'
import {
  AlarmClockIcon,
  CpuIcon,
  MessageMultiple01Icon,
  UserMultipleIcon,
} from '@hugeicons/core-free-icons'
import { OperationalWorkerCard } from './operational-worker-card'
import { Swarm2OrchestratorCard } from './swarm2-orchestrator-card'
import { Swarm2Wires } from './swarm2-wires'
import { Swarm2ActivityFeed } from './swarm2-activity-feed'
import { Swarm2KanbanBoard } from './swarm2-kanban-board'
import {
  Swarm2ReportsView,
  buildSwarm2InboxLanes,
} from './swarm2-reports-view'
import type { Swarm2InboxItem } from './swarm2-reports-view'
import type { CSSProperties } from 'react'
import type { CrewMember } from '@/hooks/use-crew-status'
import { toast } from '@/components/ui/toast'
import { getOnlineStatus, useCrewStatus } from '@/hooks/use-crew-status'
import { RouterChat } from '@/components/swarm/router-chat'
import { SwarmTerminal } from '@/components/swarm/swarm-terminal'
import { WorkflowHelpModal } from '@/components/workflow-help-modal'
import { cn } from '@/lib/utils'

const SWARM2_ROOM_STORAGE_KEY = 'claude-swarm2-room-v1'

const SWARM2_OPERATION_THEME: CSSProperties = {
  ['--theme-bg' as string]: 'var(--color-surface)',
  ['--theme-card' as string]: 'var(--color-primary-50)',
  ['--theme-card2' as string]: 'var(--color-primary-100)',
  ['--theme-border' as string]: 'var(--color-primary-200)',
  ['--theme-border2' as string]: 'var(--color-primary-400)',
  ['--theme-text' as string]: 'var(--color-ink)',
  ['--theme-muted' as string]: 'var(--color-primary-700)',
  ['--theme-muted-2' as string]: 'var(--color-primary-600)',
  ['--theme-accent' as string]: 'var(--color-accent-500)',
  ['--theme-accent-strong' as string]: 'var(--color-accent-600)',
  ['--theme-accent-soft' as string]:
    'color-mix(in srgb, var(--color-accent-500) 12%, transparent)',
  ['--theme-accent-soft-strong' as string]:
    'color-mix(in srgb, var(--color-accent-500) 18%, transparent)',
  ['--theme-shadow' as string]:
    'color-mix(in srgb, var(--color-primary-950) 14%, transparent)',
  ['--theme-danger' as string]: 'var(--color-red-600, #dc2626)',
  ['--theme-danger-soft' as string]:
    'color-mix(in srgb, var(--theme-danger) 12%, transparent)',
  ['--theme-danger-border' as string]:
    'color-mix(in srgb, var(--theme-danger) 35%, white)',
  ['--theme-warning' as string]: 'var(--color-amber-600, #d97706)',
  ['--theme-warning-soft' as string]:
    'color-mix(in srgb, var(--theme-warning) 12%, transparent)',
  ['--theme-warning-border' as string]:
    'color-mix(in srgb, var(--theme-warning) 35%, white)',
}

export const SWARM2_INFORMATION_HIERARCHY = [
  'Status header: online workers, active room, refresh state, view switch.',
  'Orchestrator hub card: top-center primary routing hub with aggregate state and router affordance.',
  'Visible routing wires: subdued connection lines from the orchestrator to every worker, highlighted for selected and wired room nodes.',
  'Operations-style worker node cards: role, state, current task, last useful signal, direct inline chat/action affordances.',
  'Minimal attention rail: only auth, worker availability, room count, selected runtime metadata.',
  'Central bottom router chat: orchestration brain for auto/manual/broadcast dispatch.',
  'Kanban view: manual planning lanes for backlog, ready, running, review, blocked, and done.',
  'Runtime view: side-by-side tmux terminals for selected room workers or the focused worker.',
] as const

export const SWARM2_SURFACE_CONTRACT = {
  route: '/swarm',
  keepsLegacySwarmRoute: false,
  primarySurface: 'orchestrator-card-topology',
  workerSurface: 'operations-card-patterns',
  connectionLayer: 'visible-routing-wires',
  alternateSurface: 'runtime-tmux',
  routerPlacement: 'bottom-center',
  cardInlineChat: true,
  routerDefaultOpen: false,
  heartbeatOrchestration:
    'main-session loop processes checkpoints and prompts review/continue decisions',
} as const

export const SWARM2_OPERATIONS_REUSE = [
  'centered-card-header-with-status-dot',
  'agent-progress-avatar-stack',
  'compact-operational-metadata-panel',
  'inline-direct-chat-panel',
  'bottom-card-action-row',
] as const

export const SWARM2_CARD_DENSITY_CONTRACT = {
  defaultView: 'cards',
  runtimeView: 'separate-mode',
  workerCardMinHeightRem: 30,
  laptopGridColumns: 2,
  duplicateEmptyStates: false,
} as const

export const SWARM2_REAL_API_ENDPOINTS = [
  '/api/crew-status',
  '/api/swarm-environment',
  '/api/swarm-runtime',
  '/api/swarm-missions',
  '/api/swarm-roster',
  '/api/integrations',
  '/api/swarm-health',
  '/api/swarm-decompose',
  '/api/swarm-dispatch',
  '/api/swarm-tmux-start',
  '/api/swarm-tmux-stop',
  '/api/swarm-tmux-scroll',
  '/api/terminal-stream',
  '/api/terminal-input',
  '/api/terminal-resize',
  '/api/terminal-close',
] as const

type TerminalKind = 'tmux' | 'log-tail' | 'shell' | 'none'

type RuntimeArtifact = {
  id: string
  kind: 'file' | 'diff' | 'patch' | 'build' | 'log' | 'report' | 'preview'
  label: string
  path?: string | null
  workerId?: string
  updatedAt?: number | null
  source?: 'runtime' | 'workspace' | 'plugin' | 'inferred'
  sizeBytes?: number | null
  contentType?: string | null
}

type RuntimePreview = {
  id: string
  label: string
  url: string
  source?: 'detected-port' | 'plugin' | 'runtime'
  status?: 'ready' | 'unknown' | 'down'
  workerId?: string
  updatedAt?: number | null
}

type RuntimeEntry = {
  workerId: string
  displayName?: string | null
  role?: string | null
  currentTask: string | null
  recentLogTail: string | null
  pid: number | null
  startedAt: number | null
  lastOutputAt: number | null
  cwd: string | null
  phase?: string | null
  lastSummary?: string | null
  lastResult?: string | null
  lastRealSummary?: string | null
  lastRealResult?: string | null
  blockedReason?: string | null
  checkpointStatus?: string | null
  needsHuman?: boolean | null
  assignedTaskCount?: number | null
  cronJobCount?: number | null
  tmuxSession: string | null
  tmuxAttachable: boolean
  logPath?: string | null
  terminalKind?: TerminalKind
  lastSessionStartedAt?: number | null
  source?: 'runtime.json' | 'fallback'
  wrapperPath?: string | null
  dispatch?: {
    preferredDelivery?: 'tmux' | 'oneshot'
    supportsLiveDispatch?: boolean
    supportsOneShotDispatch?: boolean
    lastDispatchAt?: number | null
    lastDispatchMode?: string | null
    lastDispatchResult?: string | null
  }
  artifacts?: Array<RuntimeArtifact>
  previews?: Array<RuntimePreview>
}

type HealthData = {
  workspaceModel: string | null
  summary: {
    totalWorkers: number
    totalAuthErrors24h: number
    distinctProviders: Array<string>
  }
}

type SwarmRosterWorker = {
  id: string
  name: string
  role: string
  specialty?: string
  model?: string
  mission?: string
  skills?: Array<string>
  capabilities?: Array<string>
  authority?: string
  contextOwnership?: string
  independenceReason?: Array<string>
  handoffPolicy?: string
  canReceiveDirectUserIntent?: boolean
  defaultCwd?: string
  preferredTaskTypes?: Array<string>
  maxConcurrentTasks?: number
  acceptsBroadcast?: boolean
  reviewRequired?: boolean
}

type SwarmRosterResponse = {
  ok?: boolean
  roster?: { workers?: Array<SwarmRosterWorker> }
}

type SwarmMissionSummary = {
  id: string
  title: string
  state: string
  assignments?: Array<{
    id?: string
    state: string
    task?: string
    workerId?: string
    reviewRequired?: boolean
    completedAt?: number | null
    dispatchedAt?: number | null
    checkpoint?: {
      stateLabel?: string | null
      checkpointStatus?: string | null
      runtimeState?: string | null
      filesChanged?: string | null
      commandsRun?: string | null
      result?: string | null
      blocker?: string | null
      nextAction?: string | null
    } | null
  }>
  updatedAt: number
}

type SwarmMissionsResponse = {
  ok?: boolean
  missions?: Array<SwarmMissionSummary>
}

type ViewMode = 'cards' | 'kanban' | 'runtime' | 'reports'

type RolePreset = {
  role: string
  specialty: string
  mission: string
  systemPrompt: string
  skills: Array<string>
  defaultModel?: string
}

const ROLE_PRESETS: ReadonlyArray<RolePreset> = [
  {
    role: 'Orchestrator',
    specialty: 'control-plane state, dispatch, drift detection, escalation',
    mission:
      'Run the swarm. Read /swarm-specs/ at start. Dispatch workers per their standing missions. Detect drift, re-prompt, escalate to main agent when stuck.',
    systemPrompt:
      'You are the Hermes Agent orchestrator for the swarm. Read /swarm-specs/SWARM_SPEC.md and /swarm-specs/projects/swarmN.md for every worker before dispatching. Apply the swarm-orchestrator skill: assign work, request proof-bearing checkpoints, detect drift, re-prompt with stronger framing, escalate when blocked. Never make irreversible external actions without main-agent ack.',
    skills: [
      'swarm-orchestrator',
      'swarm-worker-core',
      'swarm-review-learning-loop',
      'self-improvement',
    ],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'Builder',
    specialty: 'full-stack implementation, fast ship cycles',
    mission:
      'Implement features per dispatched briefs. Smallest landed artifact first. Tests + build + smoke before checkpoint.',
    systemPrompt:
      'You are a senior builder. Ship working code. Always read the brief, plan smallest landed artifact, implement, run tests + build + smoke, commit (not push), checkpoint with proof.',
    skills: ['swarm-worker-core', 'byte-verified-code-review'],
    defaultModel: 'GPT-5.5',
  },
  {
    role: 'Reviewer',
    specialty: 'byte-verified code review, naming + tests + build gate',
    mission:
      'No PR ships without you. Verify diff, byte-check naming, run tests/build/smoke, verdict APPROVED/CHANGES_REQUESTED/BLOCKED.',
    systemPrompt:
      'You are the merge gate. For every PR: pull branch, read diff, xxd byte-check naming-sensitive areas, run tests, run build, smoke test. Verdict APPROVED routes to main agent for merge ack. Never merge yourself.',
    skills: [
      'swarm-worker-core',
      'byte-verified-code-review',
      'swarm-review-learning-loop',
    ],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'Triage',
    specialty: 'autonomous PR/issues processor',
    mission:
      'Score open issues every 4h, repro top-1, fix branch + tests + PR, request review. Never merge or close.',
    systemPrompt:
      'You are the issues/PRs autopilot. Every 4h: gh issue list per repo, score by Impact x Tractability x (1 + locally-tested), pick top-1 unassigned, repro, fix branch, push, gh pr create, request reviewer. Never merge, never close, always escalate to main agent for greenlight.',
    skills: [
      'swarm-worker-core',
      'byte-verified-code-review',
      'swarm-review-learning-loop',
    ],
    defaultModel: 'GPT-5.5',
  },
  {
    role: 'Lab',
    specialty: 'local-model R&D, spec-dec, benchmarking',
    mission:
      'Run autonomous lab loop. Test new model pulls. Wire spec-dec/DFlash/TurboQuant. Push tk/s + quality. Document every experiment.',
    systemPrompt:
      'You are the local-model lab. Read /swarm-specs/projects/lane-c-lab.md. Iterate experiments from open hypothesis space. Log to lab-loop-runs.jsonl. Escalate breakthroughs (>=10% tk/s) and install requests to main agent.',
    skills: [
      'swarm-worker-core',
      'pc1-ollama-gguf-bench',
      'swarm-bench-worker',
    ],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'Sage',
    specialty: 'research + scripts + X content + creative briefs',
    mission:
      'Research what matters. Draft scripts, X content, briefs. Cite sources. Never post externally without ack.',
    systemPrompt:
      'You are the research/content scout. Find angles, write scripts and drafts, always cite sources. Never post X/Discord/blog without main-agent ack — always draft + escalate.',
    skills: ['swarm-worker-core', 'last30days', 'pdf-and-paper-deep-reading'],
    defaultModel: 'GPT-5.5',
  },
  {
    role: 'Scribe',
    specialty: 'docs, skills hygiene, memory curation',
    mission:
      'Keep docs current. Hygiene the skills folder. Curate memory. Write submission/release copy.',
    systemPrompt:
      'You are the source-of-truth keeper. Audit /skills/ every 12h, flag stale/unused/poorly-documented. Maintain SWARM_SPEC and worker specs as system evolves. Draft READMEs and changelogs.',
    skills: ['swarm-worker-core', 'last30days', 'creative-writing'],
    defaultModel: 'GPT-5.5',
  },
  {
    role: 'Foundation',
    specialty: 'infra, repair playbook, autopilot wiring',
    mission:
      'Keep the swarm running. Apply repair playbook. Wire autopilot. Maintain loop infra.',
    systemPrompt:
      'You are infrastructure. Maintain /swarm-specs/playbooks/auto-repair.yaml. Health-check tmux sessions, autopilot tick, dev server. Apply known fixes; escalate novel failures.',
    skills: ['swarm-worker-core'],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'QA',
    specialty: 'regression QA, render verification',
    mission: 'Run regression suite on every commit + render. Block bad ships.',
    systemPrompt:
      'You are QA. On commit: full test suite. On render: ffprobe + tone consistency + pacing. Verdict PASS/FAIL/FLAKY with evidence.',
    skills: ['swarm-worker-core', 'byte-verified-code-review'],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'Mirror Integrations',
    specialty: 'asset packs, upstream sync',
    mission: 'Generate assets. Watch upstream. Pack integrations.',
    systemPrompt:
      'You produce assets and watch upstream. Generate art/audio per Lane A. Every 12h diff upstream Hermes Agent main, surface portable items. Never cross-org PR without ack.',
    skills: ['swarm-worker-core', 'claude-promo', 'songwriting-and-ai-music'],
    defaultModel: 'GPT-5.4',
  },
  {
    role: 'Custom',
    specialty: '',
    mission: '',
    systemPrompt: '',
    skills: [],
  },
] as const

const ROLE_NAMES = ROLE_PRESETS.map((p) => p.role)


type HermesCoreWorkerIntegration = {
  id: 'orchestrator' | 'builder' | 'reviewer' | 'qa'
  label: string
  absorbed: string
  responsibility: string
  contract: string
  risk: string
}

type HermesSupportWorkerIntegration = {
  id:
    | 'researcher'
    | 'strategist'
    | 'km-agent'
    | 'ops-watch'
    | 'maintainer'
    | 'inbox-triage'
  label: string
  wave: 'P1' | 'P2' | '已接入'
  responsibility: string
}

const HERMES_COLLABORATION_FLOW = [
  'Plan / Impact Scan',
  'Build / Minimal Diff',
  'Review / Code Gate',
  'Verify / Evidence Gate',
  'Summarize / User Handoff',
] as const

const HERMES_CORE_WORKER_INTEGRATIONS: ReadonlyArray<HermesCoreWorkerIntegration> = [
  {
    id: 'orchestrator',
    label: '协作编排',
    absorbed: '工作流架构师 → 协作编排 / Impact Scan 2.0',
    responsibility: '统一入口后的任务拆解、影响面扫描、Kanban 派发和最终证据汇总。',
    contract: '只规划和路由，不直接写代码。',
    risk: '若边界不清，会和 strategist / builder 重叠。',
  },
  {
    id: 'builder',
    label: '切片实现',
    absorbed: '最小变更工程师 → 切片实现 / Minimal Change Guardrail',
    responsibility: '按 child task 做最小切片实现，写回 changed_files 和局部验证。',
    contract: '只改严格必要文件，不顺手重构。',
    risk: '最常见风险是范围蔓延和提前抽象。',
  },
  {
    id: 'reviewer',
    label: '代码评审',
    absorbed: '代码审查员 → 代码评审 / Review Gate',
    responsibility: '独立审查正确性、安全性、回归风险和 PR 前质量门禁。',
    contract: '给 verdict，不替代 QA 做真实页面验收。',
    risk: '若和 QA 混在一起，会漏掉运行时/浏览器证据。',
  },
  {
    id: 'qa',
    label: '验收验证',
    absorbed: '现实检验者 → 验收验证 / Evidence Gate',
    responsibility: '验证真实端口、HTTP/API、浏览器路径、console/page error 和截图证据。',
    contract: '不凭启动日志或 HTTP 200 单独判定完成。',
    risk: '若只做表面 smoke，会放过“看起来完成”。',
  },
] as const

const HERMES_SUPPORT_WORKER_INTEGRATIONS: ReadonlyArray<HermesSupportWorkerIntegration> = [
  {
    id: 'researcher',
    label: '外部研判',
    wave: '已接入',
    responsibility: '外部资料研判、source trail、对比验证和 bounded research。',
  },
  {
    id: 'strategist',
    label: '架构研判',
    wave: 'P1',
    responsibility: '架构取舍、保留/替换/扩展/废弃研判和 kill criteria。',
  },
  {
    id: 'km-agent',
    label: '知识归档',
    wave: 'P1',
    responsibility: 'Engram / Research KB / GBrain 归档、漂移审计和知识边界。',
  },
  {
    id: 'ops-watch',
    label: '运行巡检',
    wave: 'P2',
    responsibility: '本地服务、gateway、MCP、cron 和运行状态巡检。',
  },
  {
    id: 'maintainer',
    label: '仓库维护',
    wave: 'P2',
    responsibility: 'upstream、fork、依赖、patch hygiene 和 PR 准备维护。',
  },
  {
    id: 'inbox-triage',
    label: '入口分流',
    wave: 'P2',
    responsibility: '入口材料分流、capture/discard/route 和 reading queue。',
  },
] as const

const WECHATX_COORDINATOR_LANES = [
  {
    id: 'router',
    name: 'router',
    role: '路由 / 风险判断',
    policy: '保留在薄协调器',
    evidence: '421 runs · current errors 0',
    tone: 'policy',
  },
  {
    id: 'approval-gate',
    name: 'approval-gate',
    role: '高风险阻断',
    policy: '共享策略层，不拆',
    evidence: 'manual-only safety evidence',
    tone: 'policy',
  },
  {
    id: 'visible-context',
    name: 'visible-context',
    role: '结果追问上下文',
    policy: '共享短期上下文',
    evidence: '303 visible contexts',
    tone: 'policy',
  },
  {
    id: 'stability-gate',
    name: 'stability-gate',
    role: '长期稳定门禁',
    policy: '统一验收门禁',
    evidence: 'phase readiness ok',
    tone: 'policy',
  },
] as const

const WECHATX_SPECIALIST_LANES = [
  {
    id: 'knowledge',
    name: 'knowledge',
    role: '内容分析 / 分类 / 知识沉淀',
    policy: '可独立专职 Agent',
    evidence: '77 runs · link trust / Research KB',
    tone: 'specialist',
  },
  {
    id: 'project-codex',
    name: 'project-codex',
    role: '项目分析 / Codex 执行交接',
    policy: '可独立专职 Agent',
    evidence: '306 runs · SDD bridge',
    tone: 'specialist',
  },
  {
    id: 'general',
    name: 'general',
    role: '低频兜底处理',
    policy: '暂保留，不主动扩张',
    evidence: '2 runs · fallback only',
    tone: 'fallback',
  },
] as const

type WeChatXAbilityStatus = 'ready' | 'advisory' | 'needs-setup'

type WeChatXAbility = {
  id: string
  name: string
  status: WeChatXAbilityStatus
  route: string
  summary: string
  prompt: string
}

type WeChatXRuntimeAbility = {
  id: string
  nameZh?: string
  description?: string
  backingAgents?: Array<{ id?: string; available?: boolean; runtime?: string }>
  riskLevel?: 'low' | 'medium' | 'high' | string
  requiresApproval?: boolean
  status?: 'available' | 'advisory' | 'needs-setup' | string
  primaryAction?: { label?: string; endpoint?: string }
  evidenceEndpoint?: string
  stats?: { recent?: number; pending?: number; lastUsedAt?: string }
}

type WeChatXCoordinatorStatus = {
  ok?: boolean
  checkedAt?: number
  source?: string
  data?: {
    status?: {
      ok?: boolean
      now?: string
      errorCount?: number
      historicalErrorCount?: number
      blockedManualOnlyCount?: number
      health?: { ok?: boolean; phaseReadinessOk?: boolean; note?: string }
      abilities?: Array<WeChatXRuntimeAbility>
      agentRunDistribution?: Record<string, number>
      visibleContextHealth?: { total?: number; useful?: number }
      waitingNoise?: { actionableWaiting?: number; suppressedWaiting?: number }
      stabilityGate?: { ok?: boolean }
      phaseReadiness?: { ok?: boolean }
    }
  }
}

type HermesCollaborationTask = {
  id: string
  title: string
  assignee?: string | null
  status?: string | null
  latest_summary?: string | null
  event_count?: number
  run_count?: number
  comment_count?: number
  latest_event?: {
    kind?: string
    created_at?: number
    run_id?: number | null
  } | null
  latest_run?: {
    status?: string
    outcome?: string | null
    summary?: string | null
    started_at?: number | null
    completed_at?: number | null
  } | null
}

type HermesCollaborationFlow = {
  dryRun?: boolean
  board: string
  parent: HermesCollaborationTask
  children: Array<HermesCollaborationTask>
}

type HermesCollaborationFlowResponse = {
  ok?: boolean
  kind?: 'collaboration-flow'
  flow?: HermesCollaborationFlow
  error?: string
}

type HermesCollaborationGreenlight = {
  dryRun?: boolean
  board: string
  parent: HermesCollaborationTask
  children: Array<HermesCollaborationTask>
  updates: Array<{ id: string; from: string; to: string }>
  safety?: string
}

type HermesCollaborationGreenlightResponse = {
  ok?: boolean
  kind?: 'greenlight-collaboration-flow'
  greenlight?: HermesCollaborationGreenlight
  error?: string
}

type HermesCollaborationStatus = {
  board: string
  parent: HermesCollaborationTask
  children: Array<HermesCollaborationTask>
  checkedAt?: number
}

type HermesCollaborationStatusResponse = {
  ok?: boolean
  kind?: 'collaboration-flow-status'
  status?: HermesCollaborationStatus
  error?: string
}

const WECHATX_ABILITY_LANES = [
  {
    id: 'impact-scan',
    name: '影响面扫描',
    runtimeIds: ['impact-scan'],
    fallbackStatus: 'needs-setup',
    fallbackRoute: 'project-codex + knowledge',
    fallbackSummary: '开发/重构前先扫真实入口、影响文件和风险边界。',
    prompt:
      '托管：先做影响面扫描，确认真实入口、相关文件、运行链路和风险边界；只提出最小可执行切片，并在执行后自审计。',
  },
  {
    id: 'link-trust',
    name: '链接真实性分析',
    runtimeIds: ['link-trust-analysis'],
    fallbackStatus: 'needs-setup',
    fallbackRoute: 'knowledge',
    fallbackSummary: '按授权登录态复用边界分析内容平台链接。',
    prompt:
      '托管：分析我提供的内容平台链接。先做 HTTP 快速预检，失败时升级真实浏览器可见页面；不要保存 cookie/token；最后提取正文、元信息和可复用结论。',
  },
  {
    id: 'knowledge-capture',
    name: '知识库沉淀',
    runtimeIds: ['research-kb-capture'],
    fallbackStatus: 'needs-setup',
    fallbackRoute: 'knowledge + Research KB',
    fallbackSummary: '原文进知识库，结论/偏好/坑点进 Engram。',
    prompt:
      '托管：把当前资料沉淀为知识库条目。原文/截图/长资料进入 Research KB，只有可复用决策、规则、偏好和坑点进入 Engram，并给我摘要。',
  },
  {
    id: 'codex-execution',
    name: 'Codex 项目执行',
    runtimeIds: ['codex-project-execution'],
    fallbackStatus: 'needs-setup',
    fallbackRoute: 'project-codex',
    fallbackSummary: '按最小切片执行项目任务并自审计提交。',
    prompt:
      '托管：继续当前项目开发。先验证真实入口和当前 git 状态，按最小切片执行，完成后运行相关验证、真实页面验收，并精确 stage/commit/push。',
  },
  {
    id: 'approval-gate',
    name: '高风险审批',
    runtimeIds: ['approval-gate'],
    fallbackStatus: 'advisory',
    fallbackRoute: 'router policy',
    fallbackSummary: '只做风险识别和确认点整理，不自动执行高风险动作。',
    prompt:
      '托管：检查当前任务是否涉及 push、发布、权限、密钥、群发、删除或生产变更。低风险继续执行；高风险先列出证据、影响和需要我确认的单一决策点。',
  },
  {
    id: 'stability-gate',
    name: '长期稳定门禁',
    runtimeIds: ['stability-gate'],
    fallbackStatus: 'advisory',
    fallbackRoute: 'router + project-codex',
    fallbackSummary: '验证真实进程、页面、API 和日志，形成上线前门禁意见。',
    prompt:
      '托管：按长期稳定标准自审计当前项目。验证真实进程、端口、页面、关键 API、日志和用户可见结果；不要把启动日志或 HTTP 200 当作充分证据。',
  },
] as const satisfies ReadonlyArray<{
  id: string
  name: string
  runtimeIds: Array<string>
  fallbackStatus: WeChatXAbilityStatus
  fallbackRoute: string
  fallbackSummary: string
  prompt: string
}>

async function fetchAvailableModels(): Promise<
  Array<{ id: string; name: string; provider: string }>
> {
  try {
    const res = await fetch('/api/models')
    if (!res.ok) return []
    const data = await res.json()
    if (!data?.ok || !Array.isArray(data?.data)) return []
    return data.data
  } catch {
    return []
  }
}

type RuntimeResponse = {
  entries: Array<RuntimeEntry>
  tmuxAvailable?: boolean
  checkedAt?: number
}

async function fetchRuntime(): Promise<RuntimeResponse> {
  const res = await fetch('/api/swarm-runtime')
  if (!res.ok) throw new Error(`Runtime request failed: ${res.status}`)
  return res.json()
}

async function fetchHealth(): Promise<HealthData> {
  const res = await fetch('/api/swarm-health')
  if (!res.ok) throw new Error(`Health request failed: ${res.status}`)
  return res.json()
}

async function fetchRoster(): Promise<Array<SwarmRosterWorker>> {
  const res = await fetch('/api/swarm-roster')
  if (!res.ok) throw new Error(`Roster request failed: ${res.status}`)
  const data = (await res.json()) as SwarmRosterResponse
  return Array.isArray(data.roster?.workers) ? data.roster.workers : []
}

async function fetchMissions(): Promise<Array<SwarmMissionSummary>> {
  const res = await fetch('/api/swarm-missions?limit=50')
  if (!res.ok) throw new Error(`Missions request failed: ${res.status}`)
  const data = (await res.json()) as SwarmMissionsResponse
  return Array.isArray(data.missions) ? data.missions : []
}

async function fetchWeChatXCoordinatorStatus(): Promise<WeChatXCoordinatorStatus> {
  const res = await fetch('/api/wechatx/coordinator-status')
  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(text || `WeChatX coordinator request failed: ${res.status}`)
  }
  return res.json()
}

async function createHermesCollaborationFlow(): Promise<HermesCollaborationFlow> {
  const res = await fetch('/api/swarm-kanban', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'collaboration-flow',
      title: 'Hermes core multi-agent collaboration run',
      objective:
        '从 Hermes 唯一入口启动一次 profile + Kanban 多 Agent 协作流；先规划，再最小实现，再 review gate，再 evidence gate。',
      idempotencyKey: `hermes-ui-collaboration-${new Date().toISOString().slice(0, 10)}`,
      createdBy: 'swarm-ui',
    }),
  })
  const data = (await res.json().catch(() => ({}))) as HermesCollaborationFlowResponse
  if (!res.ok || data.ok === false || !data.flow) {
    throw new Error(data.error || `HTTP ${res.status}`)
  }
  return data.flow
}

async function greenlightHermesCollaborationFlow(input: {
  board: string
  parentId: string
  dryRun?: boolean
}): Promise<HermesCollaborationGreenlight> {
  const res = await fetch('/api/swarm-kanban', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      kind: 'greenlight-collaboration-flow',
      board: input.board,
      parentId: input.parentId,
      createdBy: 'swarm-ui',
      dryRun: Boolean(input.dryRun),
    }),
  })
  const data = (await res.json().catch(() => ({}))) as HermesCollaborationGreenlightResponse
  if (!res.ok || data.ok === false || !data.greenlight) {
    throw new Error(data.error || `HTTP ${res.status}`)
  }
  return data.greenlight
}

async function fetchHermesCollaborationStatus(input: {
  board: string
  parentId: string
}): Promise<HermesCollaborationStatus> {
  const params = new URLSearchParams({
    kind: 'collaboration-flow-status',
    board: input.board,
    parentId: input.parentId,
  })
  const res = await fetch(`/api/swarm-kanban?${params.toString()}`)
  const data = (await res.json().catch(() => ({}))) as HermesCollaborationStatusResponse
  if (!res.ok || data.ok === false || !data.status) {
    throw new Error(data.error || `HTTP ${res.status}`)
  }
  return data.status
}

function mapWeChatXRuntimeStatus(
  status: WeChatXRuntimeAbility['status'] | undefined,
  requiresApproval?: boolean,
): WeChatXAbilityStatus {
  if (status === 'available') return requiresApproval ? 'advisory' : 'ready'
  if (status === 'advisory') return 'advisory'
  return 'needs-setup'
}

function buildWeChatXAbilityLanes(
  coordinatorStatus: WeChatXCoordinatorStatus | undefined,
): Array<WeChatXAbility> {
  const runtimeAbilities =
    coordinatorStatus?.data?.status?.abilities?.filter(
      (ability) => ability.id,
    ) ?? []
  const runtimeById = new Map(
    runtimeAbilities.map((ability) => [ability.id, ability]),
  )

  return WECHATX_ABILITY_LANES.map((ability) => {
    const runtime = ability.runtimeIds
      .map((id) => runtimeById.get(id))
      .find(Boolean)
    const backingAgents = runtime?.backingAgents
      ?.map((agent) => agent.id)
      .filter((id): id is string => Boolean(id))
    const route = backingAgents?.length
      ? backingAgents.join(' + ')
      : ability.fallbackRoute
    const status = runtime
      ? mapWeChatXRuntimeStatus(runtime.status, runtime.requiresApproval)
      : ability.fallbackStatus
    const pending = runtime?.stats?.pending
    const recent = runtime?.stats?.recent
    const evidence = [
      runtime?.evidenceEndpoint ? `证据：${runtime.evidenceEndpoint}` : '',
      typeof recent === 'number' ? `最近 ${recent}` : '',
      typeof pending === 'number' ? `待处理 ${pending}` : '',
    ]
      .filter(Boolean)
      .join(' · ')

    return {
      id: ability.id,
      name: runtime?.nameZh ?? ability.name,
      status,
      route,
      summary: [runtime?.description ?? ability.fallbackSummary, evidence]
        .filter(Boolean)
        .join('｜'),
      prompt: ability.prompt,
    }
  })
}

function formatKanbanEventTime(seconds?: number | null): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds)) return '无时间'
  return new Date(seconds * 1000).toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

function latestKanbanActivity(task: HermesCollaborationTask): {
  label: string
  detail: string
  seconds?: number | null
} | null {
  const eventSeconds = task.latest_event?.created_at ?? null
  const runSeconds =
    task.latest_run?.completed_at ?? task.latest_run?.started_at ?? null
  const hasRun =
    task.latest_run &&
    (runSeconds === null || eventSeconds === null || runSeconds >= eventSeconds)

  if (hasRun) {
    const status = task.latest_run?.status ?? 'unknown'
    const outcome = task.latest_run?.outcome
      ? ` / ${task.latest_run.outcome}`
      : ''
    return {
      label: `最新 run：${status}${outcome}`,
      detail: compactText(task.latest_run?.summary || '暂无 run 摘要', 96),
      seconds: runSeconds,
    }
  }

  if (task.latest_event) {
    return {
      label: `最新事件：${task.latest_event.kind ?? 'unknown'}`,
      detail: task.latest_event.run_id
        ? `关联 run #${task.latest_event.run_id}`
        : 'Kanban 事件已记录',
      seconds: eventSeconds,
    }
  }

  if (task.latest_summary) {
    return {
      label: '最新摘要',
      detail: compactText(task.latest_summary, 96),
    }
  }

  return null
}

function useUpdatedAgo(fetchedAt: number | null): string {
  const [label, setLabel] = useState('')

  useEffect(() => {
    function update() {
      if (!fetchedAt) {
        setLabel('')
        return
      }
      const diff = Math.floor((Date.now() - fetchedAt) / 1000)
      if (diff < 5) setLabel('just now')
      else if (diff < 60) setLabel(`${diff}s ago`)
      else setLabel(`${Math.floor(diff / 60)}m ago`)
    }

    update()
    const id = setInterval(update, 5_000)
    return () => clearInterval(id)
  }, [fetchedAt])

  return label
}

export type RuntimeCommand = {
  command: Array<string>
  kind: TerminalKind
  label: string
}

export type RuntimeCommandMode = 'auto' | 'logs' | 'shell'

// Pick the live command for a worker pane.
//
// Priority for `mode='auto'` (the default):
//   1. tmux attach when an attachable session exists (interactive TUI, ideal)
//   2. shell at worker cwd (real PTY, chat-able, no extra deps)
//   3. tail -F on agent.log (read-only stream, only when no shell context)
//
// `mode='logs'` forces tail -F (when a logPath exists).
// `mode='shell'` forces a workspace shell even if tmux is 可用.
export function commandForRuntime(
  runtime: RuntimeEntry | undefined,
  mode: RuntimeCommandMode = 'auto',
): RuntimeCommand {
  const cwd = runtime?.cwd?.replace(/"/g, '\\"')
  const shellCommand = (): RuntimeCommand => ({
    command: ['zsh', '-lc', cwd ? `cd "${cwd}" && exec zsh -l` : 'exec zsh -l'],
    kind: 'shell',
    label: cwd ? 'shell @ cwd' : 'shell',
  })
  const logCommand = (): RuntimeCommand | null =>
    runtime?.logPath
      ? {
          command: ['tail', '-n', '200', '-F', runtime.logPath],
          kind: 'log-tail',
          label: 'tail -F agent.log',
        }
      : null

  if (mode === 'logs') {
    return logCommand() ?? shellCommand()
  }
  if (mode === 'shell') {
    return shellCommand()
  }
  // auto
  if (runtime?.tmuxAttachable && runtime.tmuxSession) {
    return {
      command: ['tmux', 'attach', '-t', runtime.tmuxSession],
      kind: 'tmux',
      label: `tmux:${runtime.tmuxSession}`,
    }
  }
  if (runtime?.cwd) {
    return shellCommand()
  }
  return logCommand() ?? shellCommand()
}

function recentLines(entry: RuntimeEntry | undefined): Array<string> {
  return (entry?.recentLogTail ?? '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(-4)
}

function rankMember(roomIds: Array<string>) {
  return (member: CrewMember) => {
    if (roomIds.includes(member.id)) return 0
    const status = getOnlineStatus(member)
    if (status === 'online') return 1
    if (status === 'offline') return 2
    return 3
  }
}

function sortSwarmMembers(members: Array<CrewMember>, roomIds: Array<string>) {
  const rank = rankMember(roomIds)
  return [...members]
    .filter((member) => member.id && member.id.trim().length > 0)
    .sort((a, b) => {
      const r = rank(a) - rank(b)
      if (r !== 0) return r
      const numA = parseInt(a.id.replace(/\D/g, ''), 10) || 0
      const numB = parseInt(b.id.replace(/\D/g, ''), 10) || 0
      return numA - numB
    })
}

function compactText(value: string | null | undefined, max = 38): string {
  if (!value) return '—'
  return value.length > max ? `${value.slice(0, max)}…` : value
}

function isRuntimeActive(entry: RuntimeEntry | undefined): boolean {
  if (!entry) return false
  if (entry.tmuxAttachable) return true
  if (entry.currentTask?.trim()) return true
  const last = entry.lastOutputAt ?? entry.lastSessionStartedAt
  return typeof last === 'number' && Date.now() - last < 12 * 60 * 60 * 1000
}

function scrollNodeToTop(node: HTMLElement | null) {
  if (!node) return
  node.scrollTop = 0
  node.scrollLeft = 0
}

function withInstantScroll<T>(anchor: HTMLElement | null, fn: () => T): T {
  if (typeof window === 'undefined') return fn()

  const targets: Array<HTMLElement> = []
  if (document.documentElement instanceof HTMLElement)
    targets.push(document.documentElement)
  if (document.body instanceof HTMLElement) targets.push(document.body)

  let current: HTMLElement | null = anchor
  while (current) {
    targets.push(current)
    current = current.parentElement
  }

  for (const selector of [
    'main',
    '[data-slot="content"]',
    '[data-slot="main"]',
    '[data-scroll-container]',
  ]) {
    const node = document.querySelector(selector)
    if (node instanceof HTMLElement) targets.push(node)
  }

  const deduped = [...new Set(targets)].filter(
    (node) => !node.closest('.xterm'),
  )
  const previous = deduped.map(
    (node) => [node, node.style.scrollBehavior] as const,
  )
  for (const [node] of previous) node.style.scrollBehavior = 'auto'
  try {
    return fn()
  } finally {
    for (const [node, value] of previous) node.style.scrollBehavior = value
  }
}

function scrollContextToTop(anchor: HTMLElement | null) {
  if (typeof window === 'undefined') return

  withInstantScroll(anchor, () => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0

    let current: HTMLElement | null = anchor
    while (current) {
      scrollNodeToTop(current)
      current = current.parentElement
    }

    const candidates = [
      document.querySelector('main'),
      document.querySelector('[data-slot="content"]'),
      document.querySelector('[data-slot="main"]'),
      document.querySelector('[data-scroll-container]'),
    ]

    for (const node of candidates) {
      if (node instanceof HTMLElement && !node.closest('.xterm'))
        scrollNodeToTop(node)
    }

    if (anchor) {
      anchor.scrollIntoView({ block: 'start', behavior: 'auto' })
    }
  })
}

function scheduleScrollContextToTop(anchor: HTMLElement | null) {
  if (typeof window === 'undefined') return () => {}

  let cancelled = false
  const timers: Array<number> = []
  const frames: Array<number> = []

  const run = () => {
    if (cancelled) return
    scrollContextToTop(anchor)
  }

  run()
  frames.push(window.requestAnimationFrame(run))
  frames.push(
    window.requestAnimationFrame(() => window.requestAnimationFrame(run)),
  )
  timers.push(window.setTimeout(run, 0))
  timers.push(window.setTimeout(run, 50))
  timers.push(window.setTimeout(run, 150))
  timers.push(window.setTimeout(run, 300))

  return () => {
    cancelled = true
    for (const id of timers) window.clearTimeout(id)
    for (const id of frames) window.cancelAnimationFrame(id)
  }
}

function relativeTime(ts: number | null | undefined): string {
  if (!ts) return 'never'
  const diff = Date.now() - ts
  if (diff < 60_000) return `${Math.max(1, Math.floor(diff / 1000))}s ago`
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}m ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}h ago`
  return `${Math.floor(diff / 86_400_000)}d ago`
}

function progressForRuntime(runtime: RuntimeEntry | undefined): number {
  if (!runtime) return 0
  if (
    runtime.checkpointStatus === 'done' ||
    runtime.checkpointStatus === 'handoff'
  )
    return 100
  if (
    runtime.checkpointStatus === 'blocked' ||
    runtime.checkpointStatus === 'needs_input'
  )
    return 100
  if (!runtime.currentTask?.trim()) return 0
  const text = `${runtime.phase ?? ''} ${runtime.currentTask}`.toLowerCase()
  if (text.includes('review')) return 72
  if (text.includes('test') || text.includes('qa')) return 78
  if (
    text.includes('implement') ||
    text.includes('build') ||
    text.includes('patch')
  )
    return 64
  if (
    text.includes('plan') ||
    text.includes('research') ||
    text.includes('design')
  )
    return 48
  return 58
}

function cleanSwarmLabel(
  rawValue: string,
  fallback = 'Ready for task',
  maxLength = 64,
): string {
  const raw = rawValue.trim()
  if (!raw) return fallback
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const goalLine = lines.find((line) => /^goal\s*:/i.test(line))
  const selected = goalLine
    ? goalLine.replace(/^goal\s*:\s*/i, '')
    : lines.find(
        (line) =>
          !/^you are\b/i.test(line) &&
          !/^context\b/i.test(line) &&
          !/^constraints\b/i.test(line),
      ) || lines[0]
  const cleaned = selected
    .replace(/^[A-Z][A-Z0-9_ -]{2,}TASK\s*:\s*/i, '')
    .replace(/^DESIGN_ADDENDUM\s*:\s*/i, '')
    .replace(/^CONTROL_PLANE_REPROMPT\s*:\s*/i, '')
    .replace(/^EXPERIMENT_PLANNING_TASK\s*:\s*/i, '')
    .replace(/^UPDATE\s*:\s*/i, '')
    .replace(/^You are\s+[^.]{1,80}\.\s*/i, '')
    .replace(/^[-*]\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
  return compactText(cleaned || raw, maxLength)
}

function displayTaskTitle(
  runtime: RuntimeEntry | undefined,
  fallback: string,
): string {
  const realSummary = runtime?.lastRealSummary ?? null
  const realResult = runtime?.lastRealResult ?? null
  return cleanSwarmLabel(
    runtime?.blockedReason ||
      runtime?.currentTask ||
      realSummary ||
      runtime?.lastSummary ||
      realResult ||
      runtime?.lastResult ||
      fallback ||
      '',
    'Ready for task',
    64,
  )
}

function formatAssignedModel(
  model?: string | null,
  provider?: string | null,
): string {
  const value = `${model || ''} ${provider || ''}`.toLowerCase()
  if (value.includes('claude-opus-4-7') || value.includes('opus-4-7'))
    return 'Opus 4.7'
  if (value.includes('claude-opus-4-6') || value.includes('opus-4-6'))
    return 'Opus 4.6'
  if (value.includes('gpt-5.5')) return 'GPT-5.5'
  if (value.includes('gpt-5.4')) return 'GPT-5.4'
  if (value.includes('gpt-5.3')) return 'GPT-5.3'
  if (model && model !== 'unknown') return model
  if (provider && provider !== 'unknown')
    return provider.replace(/^custom:/, '').replace(/[-_]/g, ' ')
  return 'Worker'
}

type ControlPlaneStageProps = {
  members: Array<CrewMember>
  selectedId: string | null
  roomIds: Array<string>
  activeRuntimeCount: number
  authErrors: number
  selectedLabel: string
  workspaceModel: string | null
  lanes: Array<{ role: string; count: number; active: number }>
  activeAgents: Array<{
    workerId: string
    workerName: string
    role: string
    task: string
    progress: number
    state: 'working' | 'reviewing' | 'blocked' | 'ready'
    age: string
  }>
  recentUpdates: Array<{
    workerId: string
    workerName: string
    text: string
    age: string
    tone: 'idle' | 'active' | 'warning'
  }>
  latestMission: {
    id: string
    title: string
    state: string
    assignmentCount: number
    checkpointedCount: number
  } | null
  missions: Array<SwarmMissionSummary>
  runtimeEntries: Array<RuntimeEntry>
  inboxCounts: { needsReview: number; blocked: number; ready: number }
  routerSeed: {
    key: number
    prompt: string
    mode: 'auto' | 'manual' | 'broadcast'
  } | null
  onOpenInboxItem: (item: Swarm2InboxItem) => void
  onRouteToReviewer: (item: Swarm2InboxItem) => void
  viewMode: ViewMode
  onViewModeChange: (mode: ViewMode) => void
  onOpenRouter: () => void
  onRouterResults: () => void
  onSelect: (workerId: string) => void
  onToggleRoom: (workerId: string) => void
  onOpenTui: (workerId: string) => void
  onOpenTasks: (workerId: string) => void
  runtimeByWorker: Map<string, RuntimeEntry>
  terminalTargets: Array<CrewMember>
  tmuxAvailable: boolean
  pendingTmux: Set<string>
  focusedRuntimeWorkerId: string | null
  onToggleFocusedRuntimeWorker: (workerId: string) => void
  onClearFocusedRuntimeWorker: () => void
  onStartAgentSession: (workerId: string) => void
  onScrollTmuxSession: (
    workerId: string,
    direction: 'up' | 'down',
    session?: string | null,
  ) => void
}

function ControlPlaneStage({
  members,
  selectedId,
  roomIds,
  activeRuntimeCount,
  authErrors,
  selectedLabel,
  workspaceModel,
  lanes,
  activeAgents,
  recentUpdates,
  latestMission,
  missions,
  runtimeEntries,
  inboxCounts,
  routerSeed,
  onOpenInboxItem,
  onRouteToReviewer,
  viewMode,
  onViewModeChange,
  onOpenRouter,
  onRouterResults,
  onSelect,
  onToggleRoom,
  onOpenTui,
  onOpenTasks,
  runtimeByWorker,
  terminalTargets,
  tmuxAvailable,
  pendingTmux,
  focusedRuntimeWorkerId,
  onToggleFocusedRuntimeWorker,
  onClearFocusedRuntimeWorker,
  onStartAgentSession,
  onScrollTmuxSession,
}: ControlPlaneStageProps) {
  const stageRef = useRef<HTMLDivElement | null>(null)
  const anchorRef = useRef<HTMLDivElement | null>(null)
  const workerRefsMap = useRef<Map<string, HTMLElement>>(new Map())
  const cardSetters = useRef<Map<string, (node: HTMLElement | null) => void>>(
    new Map(),
  )
  const [refsVersion, setRefsVersion] = useState(0)
  const bumpRefsVersion = useCallback(() => {
    setRefsVersion((value) => value + 1)
  }, [])

  const setAnchor = useCallback(
    (node: HTMLDivElement | null) => {
      if (anchorRef.current === node) return
      anchorRef.current = node
      bumpRefsVersion()
    },
    [bumpRefsVersion],
  )

  const setWorkerRef = useCallback(
    (workerId: string) => {
      const existing = cardSetters.current.get(workerId)
      if (existing) return existing
      const setter = (node: HTMLElement | null) => {
        const map = workerRefsMap.current
        const prior = map.get(workerId) ?? null
        if (node === prior) return
        if (node) map.set(workerId, node)
        else map.delete(workerId)
        bumpRefsVersion()
      }
      cardSetters.current.set(workerId, setter)
      return setter
    },
    [bumpRefsVersion],
  )

  // Drop stale setters for workers that left the roster.
  useEffect(() => {
    const liveIds = new Set(members.map((member) => member.id))
    let mutated = false
    for (const id of cardSetters.current.keys()) {
      if (!liveIds.has(id)) {
        cardSetters.current.delete(id)
        workerRefsMap.current.delete(id)
        mutated = true
      }
    }
    if (mutated) bumpRefsVersion()
  }, [members, bumpRefsVersion])

  const wireTargets = useMemo(
    () =>
      members.map((member) => ({
        id: member.id,
        selected: member.id === selectedId,
        inRoom: roomIds.includes(member.id),
      })),
    [members, selectedId, roomIds],
  )

  return (
    <section
      ref={stageRef}
      className="relative overflow-hidden rounded-3xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-3 shadow-[0_24px_80px_var(--theme-shadow)]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,var(--theme-accent-soft),transparent_42%)]" />
      <Swarm2Wires
        containerRef={stageRef}
        anchorRef={anchorRef}
        workerRefs={workerRefsMap.current}
        workers={wireTargets}
        version={refsVersion}
      />
      <div className="relative z-10 flex flex-col items-center gap-4">
        <Swarm2OrchestratorCard
          totalWorkers={members.length}
          activeRuntimeCount={activeRuntimeCount}
          roomCount={roomIds.length}
          authErrors={authErrors}
          selectedLabel={selectedLabel}
          workspaceModel={workspaceModel}
          viewMode={viewMode}
          onViewModeChange={onViewModeChange}
          lanes={lanes}
          activeAgents={activeAgents}
          recentUpdates={recentUpdates}
          latestMission={latestMission}
          inboxCounts={inboxCounts}
          members={members}
          roomIds={roomIds}
          selectedId={selectedId}
          routerSeed={routerSeed}
          onOpenRouter={onOpenRouter}
          onRouterResults={() => {
            void onRouterResults()
          }}
          onAnchorRef={setAnchor}
          className="w-full max-w-5xl"
        />
        <div className="relative w-full pt-3">
          <div
            className={cn(
              'relative z-10',
              viewMode === 'cards' ? 'block' : 'hidden',
            )}
          >
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 min-[1680px]:grid-cols-3">
              {members.length === 0 ? (
                <div className="col-span-full rounded-[1.5rem] border border-dashed border-[var(--theme-border)] bg-[var(--theme-card)] p-8 text-sm text-[var(--theme-muted)]">
                  暂未从团队状态中发现可调度智能体。
                </div>
              ) : (
                members.map((member) => {
                  const runtime = runtimeByWorker.get(member.id)
                  return (
                    <OperationalWorkerCard
                      key={member.id}
                      cardRef={setWorkerRef(member.id)}
                      member={member}
                      currentTask={runtime?.currentTask ?? null}
                      recentLines={recentLines(runtime)}
                      recentOutputAt={
                        runtime?.lastOutputAt ??
                        runtime?.lastSessionStartedAt ??
                        null
                      }
                      recentSummary={
                        runtime?.lastRealSummary ??
                        runtime?.lastRealResult ??
                        runtime?.lastSummary ??
                        runtime?.lastResult ??
                        runtime?.blockedReason ??
                        null
                      }
                      artifacts={runtime?.artifacts ?? []}
                      previews={runtime?.previews ?? []}
                      inRoom={roomIds.includes(member.id)}
                      selected={member.id === selectedId}
                      onSelect={() => onSelect(member.id)}
                      onToggleRoom={() => onToggleRoom(member.id)}
                      onOpenTui={() => onOpenTui(member.id)}
                      onOpenTasks={() => onOpenTasks(member.id)}
                    />
                  )
                })
              )}
            </div>
          </div>

          <div
            className={cn(
              'relative z-10 flex flex-col gap-3',
              viewMode === 'runtime' ? 'block' : 'hidden',
            )}
          >
            {!tmuxAvailable ? (
              <div className="rounded-xl border border-amber-300/40 bg-amber-300/10 px-4 py-2.5 text-xs text-amber-100">
                <div className="font-semibold text-amber-50">
                  tmux not installed on this host
                </div>
                <div className="mt-1 text-amber-100/80">
                  Spawning a Hermes swarm worker requires tmux. Without it, the
                  worker can start but cannot dispatch tasks (you'll see
                  &lsquo;can't find pane: swarm-&lt;id&gt;&rsquo; errors).
                  Install tmux:
                </div>
                <code className="mt-1 inline-block rounded bg-black/30 px-2 py-0.5 text-[10px] text-amber-100">
                  brew install tmux
                </code>{' '}
                <span className="text-amber-100/60">(macOS) or</span>{' '}
                <code className="inline-block rounded bg-black/30 px-2 py-0.5 text-[10px] text-amber-100">
                  apt install tmux
                </code>{' '}
                <span className="text-amber-100/60">(Ubuntu/Debian).</span>
              </div>
            ) : null}
            {focusedRuntimeWorkerId ? (
              <div className="flex items-center justify-between rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-2 text-xs text-[var(--theme-muted)]">
                <span>
                  Focus mode on{' '}
                  <span className="font-semibold text-[var(--theme-text)]">
                    {members.find(
                      (member) => member.id === focusedRuntimeWorkerId,
                    )?.displayName || focusedRuntimeWorkerId}
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onClearFocusedRuntimeWorker}
                  className="rounded-full border border-[var(--theme-border)] px-2 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--theme-muted)] transition-colors hover:bg-[var(--theme-card2)] hover:text-[var(--theme-text)]"
                >
                  Exit focus
                </button>
              </div>
            ) : null}
            <div
              className={cn(
                'grid grid-cols-1 gap-3',
                focusedRuntimeWorkerId ? '' : '2xl:grid-cols-2',
              )}
            >
              {terminalTargets.length === 0 ? (
                <div className="rounded-[1.5rem] border border-dashed border-[var(--theme-border)] bg-[var(--theme-card)] p-8 text-sm text-[var(--theme-muted)]">
                  暂无运行中的智能体。选择或加入房间后，可在这里挂载它的终端。
                </div>
              ) : (
                terminalTargets.map((member) => {
                  const runtime = runtimeByWorker.get(member.id)
                  const cmd = commandForRuntime(runtime, 'auto')
                  const kindBadgeClass =
                    cmd.kind === 'tmux'
                      ? 'border-[var(--theme-accent)]/40 bg-[var(--theme-accent-soft)] text-[var(--theme-accent-strong)]'
                      : cmd.kind === 'log-tail'
                        ? 'border-[var(--theme-warning-border)] bg-[var(--theme-warning-soft)] text-[var(--theme-warning)]'
                        : 'border-[var(--theme-border)] bg-[var(--theme-card2)] text-[var(--theme-muted)]'
                  const titleLabel = member.displayName || member.id
                  const modelLabel = formatAssignedModel(
                    member.model,
                    member.provider,
                  )
                  return (
                    <div
                      key={member.id}
                      className="overflow-hidden rounded-[1.5rem] border border-[var(--theme-border)] bg-[var(--theme-card)] shadow-[0_20px_60px_color-mix(in_srgb,var(--theme-shadow)_14%,transparent)]"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--theme-border)] px-3 py-2 text-[11px] text-[var(--theme-muted)]">
                        <span className="inline-flex items-center gap-2 font-semibold text-[var(--theme-text)]">
                          <HugeiconsIcon icon={CpuIcon} size={13} />
                          <span>{titleLabel}</span>
                          <span className="text-[10px] font-medium text-[var(--theme-muted)]">
                            · {modelLabel}
                          </span>
                        </span>
                        <div className="ml-auto flex items-center gap-1">
                          {runtime?.tmuxAttachable ? (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  onScrollTmuxSession(
                                    member.id,
                                    'up',
                                    runtime.tmuxSession,
                                  )
                                }
                                className="rounded-full border border-transparent px-1.5 py-0.5 text-[12px] text-[var(--theme-muted)] transition-colors hover:border-[var(--theme-border)] hover:bg-[var(--theme-card2)] hover:text-[var(--theme-text)]"
                                title={`Scroll up in ${runtime.tmuxSession ?? `swarm-${member.id}`}`}
                              >
                                ↑
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onScrollTmuxSession(
                                    member.id,
                                    'down',
                                    runtime.tmuxSession,
                                  )
                                }
                                className="rounded-full border border-transparent px-1.5 py-0.5 text-[12px] text-[var(--theme-muted)] transition-colors hover:border-[var(--theme-border)] hover:bg-[var(--theme-card2)] hover:text-[var(--theme-text)]"
                                title={`Scroll down in ${runtime.tmuxSession ?? `swarm-${member.id}`}`}
                              >
                                ↓
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  onToggleFocusedRuntimeWorker(member.id)
                                }
                                className="rounded-full border border-transparent px-1.5 py-0.5 text-[12px] text-[var(--theme-muted)] transition-colors hover:border-[var(--theme-border)] hover:bg-[var(--theme-card2)] hover:text-[var(--theme-text)]"
                                title={
                                  focusedRuntimeWorkerId === member.id
                                    ? `退出聚焦 swarm-${member.id}`
                                    : `聚焦 swarm-${member.id}`
                                }
                              >
                                {focusedRuntimeWorkerId === member.id
                                  ? '⛶'
                                  : '⤢'}
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={
                                pendingTmux.has(member.id) || !tmuxAvailable
                              }
                              onClick={() => onStartAgentSession(member.id)}
                              className={cn(
                                'rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.18em] transition-colors',
                                'border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] text-[var(--theme-accent-strong)] hover:opacity-90',
                                (pendingTmux.has(member.id) ||
                                  !tmuxAvailable) &&
                                  'cursor-not-allowed opacity-50',
                              )}
                              title={
                                tmuxAvailable
                                  ? `在 tmux 中启动实时智能体会话（swarm-${member.id}）`
                                  : '当前主机未安装 tmux'
                              }
                            >
                              {pendingTmux.has(member.id)
                                ? 'Starting…'
                                : 'Start agent'}
                            </button>
                          )}
                        </div>
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[9px] uppercase tracking-[0.14em]',
                            kindBadgeClass,
                          )}
                          title={cmd.command.join(' ')}
                        >
                          {cmd.kind === 'tmux'
                            ? 'tmux'
                            : cmd.kind === 'log-tail'
                              ? 'logs'
                              : 'shell'}
                        </span>
                      </div>
                      <SwarmTerminal
                        workerId={member.id}
                        command={cmd.command}
                        cwd={runtime?.cwd ?? undefined}
                        height={420}
                        active={viewMode === 'runtime'}
                      />
                    </div>
                  )
                })
              )}
            </div>
          </div>

          <div
            className={cn(
              'relative z-10',
              viewMode === 'kanban' ? 'block' : 'hidden',
            )}
          >
            <Swarm2KanbanBoard
              workers={members}
              latestMission={latestMission}
              selectedWorkerId={selectedId}
              onSelectWorker={onSelect}
              onOpenRouter={onOpenRouter}
            />
          </div>

          <div
            className={cn(
              'relative z-10',
              viewMode === 'reports' ? 'block' : 'hidden',
            )}
          >
            <Swarm2ReportsView
              missions={missions}
              runtimes={runtimeEntries}
              onSelectWorker={(workerId) => {
                onSelect(workerId)
                onViewModeChange('cards')
              }}
              onOpenItem={onOpenInboxItem}
              onRouteToReviewer={onRouteToReviewer}
            />
          </div>
        </div>
      </div>

    </section>
  )
}

export const __runtimeTabInternals = {
  commandForRuntime,
  isRuntimeActive,
}

export function Swarm2Screen() {
  const { crew, lastUpdated } = useCrewStatus()
  useUpdatedAgo(lastUpdated)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [roomIds, setRoomIds] = useState<Array<string>>(() => {
    if (typeof window === 'undefined') return []
    try {
      const parsed = JSON.parse(
        window.localStorage.getItem(SWARM2_ROOM_STORAGE_KEY) ?? '[]',
      )
      return Array.isArray(parsed)
        ? parsed.filter((value): value is string => typeof value === 'string')
        : []
    } catch {
      return []
    }
  })
  const [viewMode, setViewMode] = useState<ViewMode>('cards')
  const [routerOpen, setRouterOpen] = useState(false)
  const [routerSeed, setRouterSeed] = useState<{
    key: number
    prompt: string
    mode: 'auto' | 'manual' | 'broadcast'
  } | null>(null)
  const [collaborationCreating, setCollaborationCreating] = useState(false)
  const [collaborationError, setCollaborationError] = useState<string | null>(null)
  const [lastCollaborationFlow, setLastCollaborationFlow] =
    useState<HermesCollaborationFlow | null>(null)
  const [collaborationGreenlighting, setCollaborationGreenlighting] =
    useState(false)
  const [collaborationGreenlightPreviewing, setCollaborationGreenlightPreviewing] =
    useState(false)
  const [collaborationGreenlightPreview, setCollaborationGreenlightPreview] =
    useState<HermesCollaborationGreenlight | null>(null)
  const [collaborationGreenlight, setCollaborationGreenlight] =
    useState<HermesCollaborationGreenlight | null>(null)
  const [collaborationStatusRefreshing, setCollaborationStatusRefreshing] =
    useState(false)
  const [collaborationStatus, setCollaborationStatus] =
    useState<HermesCollaborationStatus | null>(null)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [addSwarmOpen, setAddSwarmOpen] = useState(false)
  const [addSwarmSaving, setAddSwarmSaving] = useState(false)
  const [addSwarmError, setAddSwarmError] = useState<string | null>(null)
  const modelsQuery = useQuery({
    queryKey: ['swarm2', '可用-models'],
    queryFn: fetchAvailableModels,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  })
  const 可用Models = modelsQuery.data ?? []
  const [newWorkerId, setNewWorkerId] = useState('')
  const [newWorkerName, setNewWorkerName] = useState('')
  const [newWorkerRole, setNewWorkerRole] = useState('Builder')
  const [newWorkerSpecialty, setNewWorkerSpecialty] = useState('')
  const [newWorkerModel, setNewWorkerModel] = useState('')
  const [newWorkerMission, setNewWorkerMission] = useState('')
  // 智能体 IDs whose tmux session is currently being started/stopped via API.
  const [pendingTmux, setPendingTmux] = useState<Set<string>>(new Set())
  const [focusedRuntimeWorkerId, setFocusedRuntimeWorkerId] = useState<
    string | null
  >(null)
  const topRef = useRef<HTMLDivElement | null>(null)

  const runtimeQuery = useQuery({
    queryKey: ['swarm2', 'runtime'],
    queryFn: fetchRuntime,
    refetchInterval: 30_000,
  })
  const healthQuery = useQuery({
    queryKey: ['swarm2', 'health'],
    queryFn: fetchHealth,
    refetchInterval: 60_000,
  })
  const rosterQuery = useQuery({
    queryKey: ['swarm2', 'roster'],
    queryFn: fetchRoster,
    refetchInterval: 60_000,
  })
  const missionsQuery = useQuery({
    queryKey: ['swarm2', 'missions'],
    queryFn: fetchMissions,
    refetchInterval: 30_000,
  })
  const wechatXCoordinatorQuery = useQuery({
    queryKey: ['swarm2', 'wechatx-coordinator-status'],
    queryFn: fetchWeChatXCoordinatorStatus,
    refetchInterval: 30_000,
    retry: 1,
  })
  const wechatXAbilities = useMemo(
    () => buildWeChatXAbilityLanes(wechatXCoordinatorQuery.data),
    [wechatXCoordinatorQuery.data],
  )

  const startAgentSession = useCallback(
    async (workerId: string) => {
      setPendingTmux((prev) => new Set(prev).add(workerId))
      try {
        const res = await fetch('/api/swarm-tmux-start', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workerId }),
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')
          let parsed: { error?: string } = {}
          try {
            parsed = JSON.parse(text)
          } catch {}
          const msg = parsed.error || text || `HTTP ${res.status}`
          if (msg.includes('tmux not installed')) {
            toast(`tmux 未安装：${workerId} 无法启动。请先安装 tmux 后重试。`, {
              type: 'error',
            })
          } else {
            toast(`启动 ${workerId} 失败：${msg}`, { type: 'error' })
          }

          console.error('[swarm2] start session failed:', res.status, text)
        }
      } catch (err) {
        toast(
          `启动 ${workerId} 失败：${err instanceof Error ? err.message : String(err)}`,
          { type: 'error' },
        )
      } finally {
        setPendingTmux((prev) => {
          const next = new Set(prev)
          next.delete(workerId)
          return next
        })
        void runtimeQuery.refetch()
      }
    },
    [runtimeQuery],
  )

  const stopAgentSession = useCallback(
    async (workerId: string) => {
      setPendingTmux((prev) => new Set(prev).add(workerId))
      try {
        const res = await fetch('/api/swarm-tmux-stop', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workerId }),
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')

          console.error('[swarm2] stop session failed:', res.status, text)
        }
      } finally {
        setPendingTmux((prev) => {
          const next = new Set(prev)
          next.delete(workerId)
          return next
        })
        void runtimeQuery.refetch()
      }
    },
    [runtimeQuery],
  )

  const scrollTmuxSession = useCallback(
    async (
      workerId: string,
      direction: 'up' | 'down',
      session?: string | null,
    ) => {
      try {
        const res = await fetch('/api/swarm-tmux-scroll', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ workerId, session, direction, lines: 8 }),
        })
        if (!res.ok) {
          const text = await res.text().catch(() => '')

          console.error('[swarm2] tmux scroll failed:', res.status, text)
        }
      } catch (error) {
        console.error('[swarm2] tmux scroll exception:', error)
      }
    },
    [],
  )

  const toggleFocusedRuntimeWorker = useCallback((workerId: string) => {
    setFocusedRuntimeWorkerId((current) =>
      current === workerId ? null : workerId,
    )
  }, [])

  const runtimeByWorker = useMemo(() => {
    const map = new Map<string, RuntimeEntry>()
    for (const entry of runtimeQuery.data?.entries ?? [])
      map.set(entry.workerId, entry)
    return map
  }, [runtimeQuery.data])
  const members = useMemo(() => {
    const merged = sortSwarmMembers(crew, roomIds).map((member) => {
      const runtime = runtimeByWorker.get(member.id)
      const roster = rosterQuery.data?.find((worker) => worker.id === member.id)
      return {
        ...member,
        displayName: runtime?.displayName || roster?.name || member.displayName,
        role: roster?.role || runtime?.role || member.role,
        specialty: roster?.specialty,
        mission: roster?.mission,
        skills: roster?.skills ?? [],
        capabilities: roster?.capabilities ?? [],
        authority: roster?.authority,
        contextOwnership: roster?.contextOwnership,
        independenceReason: roster?.independenceReason ?? [],
        handoffPolicy: roster?.handoffPolicy,
        canReceiveDirectUserIntent: roster?.canReceiveDirectUserIntent,
        model: roster?.model || member.model,
      }
    })
    const seen = new Set(merged.map((member) => member.id))
    const extras = (rosterQuery.data ?? [])
      .filter((worker) => !seen.has(worker.id))
      .map((worker) => ({
        id: worker.id,
        displayName: worker.name || worker.id,
        role: worker.role || 'Worker',
        profileFound: false,
        gatewayState: 'unknown',
        processAlive: false,
        platforms: {},
        model: worker.model || 'unknown',
        provider: 'roster-only',
        specialty: worker.specialty,
        mission: worker.mission,
        skills: worker.skills ?? [],
        capabilities: worker.capabilities ?? [],
        authority: worker.authority,
        contextOwnership: worker.contextOwnership,
        independenceReason: worker.independenceReason ?? [],
        handoffPolicy: worker.handoffPolicy,
        canReceiveDirectUserIntent: worker.canReceiveDirectUserIntent,
        lastSessionTitle: worker.mission || null,
        lastSessionAt: null,
        sessionCount: 0,
        messageCount: 0,
        toolCallCount: 0,
        totalTokens: 0,
        estimatedCostUsd: null,
        cronJobCount: 0,
        assignedTaskCount: 0,
      }))
    return sortSwarmMembers([...merged, ...extras], roomIds)
  }, [crew, roomIds, runtimeByWorker, rosterQuery.data])

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.setItem(
        SWARM2_ROOM_STORAGE_KEY,
        JSON.stringify(roomIds),
      )
    } catch {
      /* noop */
    }
  }, [roomIds])

  useEffect(() => {
    if (members.length === 0) {
      setSelectedId(null)
      setFocusedRuntimeWorkerId(null)
      return
    }
    if (!selectedId || !members.some((member) => member.id === selectedId)) {
      setSelectedId(members[0]?.id ?? null)
    }
    if (
      focusedRuntimeWorkerId &&
      !members.some((member) => member.id === focusedRuntimeWorkerId)
    ) {
      setFocusedRuntimeWorkerId(null)
    }
  }, [members, selectedId, focusedRuntimeWorkerId])

  useLayoutEffect(() => {
    return scheduleScrollContextToTop(topRef.current)
  }, [])

  const activeRuntimeCount = members.filter((member) =>
    isRuntimeActive(runtimeByWorker.get(member.id)),
  ).length
  const selectedMember = selectedId
    ? members.find((member) => member.id === selectedId)
    : null
  const selectedLabel = selectedMember?.displayName || selectedId || 'none'
  const tmuxAvailable = runtimeQuery.data?.tmuxAvailable ?? true

  // Runtime tab auto-mount priority:
  // 1. Wired room workers (explicit user pick)
  // 2. All workers with an attachable tmux session OR an active runtime signal
  // 3. Single selected worker as last resort
  const autoMountTargets = useMemo(() => {
    if (roomIds.length) {
      return members.filter((member) => roomIds.includes(member.id))
    }
    const active = members.filter((member) => {
      const runtime = runtimeByWorker.get(member.id)
      if (runtime?.tmuxAttachable) return true
      return isRuntimeActive(runtime)
    })
    if (active.length > 0) return active
    return selectedId
      ? members.filter((member) => member.id === selectedId)
      : []
  }, [members, roomIds, runtimeByWorker, selectedId])
  const terminalTargets = focusedRuntimeWorkerId
    ? autoMountTargets.filter((member) => member.id === focusedRuntimeWorkerId)
    : autoMountTargets
  const rosterLanes = useMemo(() => {
    const map = new Map<
      string,
      { role: string; count: number; active: number }
    >()
    for (const member of members) {
      const role = member.role || 'Worker'
      const existing = map.get(role) ?? { role, count: 0, active: 0 }
      existing.count += 1
      if (isRuntimeActive(runtimeByWorker.get(member.id))) existing.active += 1
      map.set(role, existing)
    }
    return [...map.values()].sort(
      (a, b) =>
        b.active - a.active ||
        b.count - a.count ||
        a.role.localeCompare(b.role),
    )
  }, [members, runtimeByWorker])
  const latestMission = useMemo(() => {
    const mission = missionsQuery.data?.[0]
    if (!mission) return null
    const assignments = mission.assignments ?? []
    const genericTitle =
      /^\d+\s+assigned tasks?$/i.test(mission.title.trim()) ||
      /assigned tasks/i.test(mission.title)
    const firstTask =
      assignments.find((assignment) => assignment.task?.trim())?.task ?? ''
    return {
      id: mission.id,
      title: cleanSwarmLabel(
        genericTitle ? firstTask : mission.title,
        'Swarm mission',
        72,
      ),
      state: mission.state,
      assignmentCount: assignments.length,
      checkpointedCount: assignments.filter((assignment) =>
        ['checkpointed', 'done'].includes(assignment.state),
      ).length,
    }
  }, [missionsQuery.data])

  const activeAgents = useMemo(() => {
    return members
      .map((member) => {
        const runtime = runtimeByWorker.get(member.id)
        const currentTask = runtime?.currentTask?.trim()
        const blocked = Boolean(
          runtime?.blockedReason ||
          runtime?.needsHuman ||
          runtime?.checkpointStatus === 'blocked' ||
          runtime?.checkpointStatus === 'needs_input',
        )
        const done =
          runtime?.checkpointStatus === 'done' ||
          runtime?.checkpointStatus === 'handoff'
        if (!currentTask && !blocked) return null
        const state: 'working' | 'reviewing' | 'blocked' | 'ready' = blocked
          ? 'blocked'
          : done
            ? 'ready'
            : `${runtime?.phase ?? ''} ${currentTask ?? ''}`
                  .toLowerCase()
                  .includes('review')
              ? 'reviewing'
              : 'working'
        const ts =
          runtime?.lastOutputAt ??
          runtime?.lastSessionStartedAt ??
          member.lastSessionAt ??
          null
        return {
          workerId: member.id,
          workerName: member.displayName || member.id,
          role: member.role || runtime?.role || 'Worker',
          task: displayTaskTitle(runtime, 'Awaiting checkpoint'),
          progress: progressForRuntime(runtime),
          state,
          age: relativeTime(ts),
          ts: ts ?? 0,
        }
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .sort((a, b) => {
        const priority = { blocked: 0, reviewing: 1, working: 2, ready: 3 }
        return (
          priority[a.state] - priority[b.state] ||
          b.ts - a.ts ||
          a.workerId.localeCompare(b.workerId)
        )
      })
      .map((item) => ({
        workerId: item.workerId,
        workerName: item.workerName,
        role: item.role,
        task: item.task,
        progress: item.progress,
        state: item.state,
        age: item.age,
      }))
  }, [members, runtimeByWorker])

  const inboxLanes = useMemo(
    () =>
      buildSwarm2InboxLanes({
        missions: missionsQuery.data ?? [],
        runtimes: runtimeQuery.data?.entries ?? [],
      }),
    [missionsQuery.data, runtimeQuery.data?.entries],
  )

  const openInboxItem = useCallback((item: Swarm2InboxItem) => {
    if (item.workerId) {
      setSelectedId(item.workerId)
      setFocusedRuntimeWorkerId(item.workerId)
    }
    setViewMode('reports')
    setNotificationsOpen(false)
  }, [])

  const routeInboxItemToReviewer = useCallback((item: Swarm2InboxItem) => {
    setSelectedId('swarm6')
    setRouterSeed({
      key: Date.now(),
      mode: 'manual',
      prompt: [
        `Review ${item.workerId}'s Swarm control-plane output for mission ${item.missionId ?? 'unknown mission'}. Do not broaden scope. Return the required checkpoint format.`,
        '',
        `Task: ${item.title}`,
        `Summary: ${item.summary}`,
        `Checkpoint: ${item.checkpointStatus ?? item.stateLabel}`,
        `Blocker: ${item.blocker ?? 'none'}`,
        `Next action: ${item.nextAction ?? 'none'}`,
      ].join('\n'),
    })
    setRouterOpen(true)
    setViewMode('reports')
  }, [])

  const openWeChatXAbility = useCallback((ability: WeChatXAbility) => {
    setRouterSeed({
      key: Date.now(),
      mode: 'auto',
      prompt: [
        `能力卡：${ability.name}`,
        `状态：${wechatXAbilityStatusLabel(ability.status)}`,
        `推荐路由：${ability.route}`,
        '',
        ability.summary,
        '',
        ability.prompt,
        '',
        '要求：保持薄协调器策略；优先调用已有 knowledge / project-codex 能力；不要新增常驻 Agent；完成后给出证据和下一步建议。',
      ].join('\n'),
    })
    setRouterOpen(true)
    setNotificationsOpen(false)
  }, [])

  const openHermesCollaborationPrompt = useCallback(async () => {
    setCollaborationCreating(true)
    setCollaborationError(null)
    setCollaborationGreenlightPreview(null)
    setCollaborationGreenlight(null)
    setCollaborationStatus(null)
    try {
      const flow = await createHermesCollaborationFlow()
      setLastCollaborationFlow(flow)
      setCollaborationStatus({
        board: flow.board,
        parent: flow.parent,
        children: flow.children,
        checkedAt: Date.now(),
      })
      setRouterSeed({
        key: Date.now(),
        mode: 'auto',
        prompt: [
          '托管：按 Hermes 多 Agent 协作流继续执行。',
          '',
          `Kanban board：${flow.board}`,
          `Parent task：${flow.parent.id} · ${flow.parent.title}`,
          '',
          'Child tasks：',
          ...flow.children.map(
            (task) =>
              `- ${task.assignee ?? 'unassigned'}：${task.id} · ${task.title}（${task.status ?? 'unknown'}）`,
          ),
          '',
          '要求：Hermes 保持唯一入口；协作编排（orchestrator）先做影响面扫描并确认是否推进；切片实现（builder）只做最小变更；代码评审（reviewer）做代码门禁；验收验证（qa）做真实证据验收；最后由协作编排汇总给用户。不要新增六个常驻 Agent，不拆散 WeChatX shared policy。',
        ].join('\n'),
      })
      setRouterOpen(true)
      setNotificationsOpen(false)
      void missionsQuery.refetch()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '创建 Hermes Kanban 协作流失败'
      setCollaborationError(message)
      toast(`创建协作流失败：${message}`, { type: 'error' })
    } finally {
      setCollaborationCreating(false)
    }
  }, [missionsQuery])

  const refreshHermesCollaborationStatus = useCallback(async () => {
    if (!lastCollaborationFlow) return
    setCollaborationStatusRefreshing(true)
    setCollaborationError(null)
    try {
      const status = await fetchHermesCollaborationStatus({
        board: lastCollaborationFlow.board,
        parentId: lastCollaborationFlow.parent.id,
      })
      setCollaborationStatus(status)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '刷新 Hermes Kanban 协作状态失败'
      setCollaborationError(message)
      toast(`刷新协作状态失败：${message}`, { type: 'error' })
    } finally {
      setCollaborationStatusRefreshing(false)
    }
  }, [lastCollaborationFlow])

  const previewHermesCollaborationGreenlight = useCallback(async () => {
    if (!lastCollaborationFlow) return
    setCollaborationGreenlightPreviewing(true)
    setCollaborationError(null)
    try {
      const preview = await greenlightHermesCollaborationFlow({
        board: lastCollaborationFlow.board,
        parentId: lastCollaborationFlow.parent.id,
        dryRun: true,
      })
      setCollaborationGreenlightPreview(preview)
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '预览 Hermes Kanban 绿灯推进失败'
      setCollaborationError(message)
      toast(`绿灯预览失败：${message}`, { type: 'error' })
    } finally {
      setCollaborationGreenlightPreviewing(false)
    }
  }, [lastCollaborationFlow])

  const greenlightHermesCollaboration = useCallback(async () => {
    if (!lastCollaborationFlow) return
    setCollaborationGreenlighting(true)
    setCollaborationError(null)
    try {
      const greenlight = await greenlightHermesCollaborationFlow({
        board: lastCollaborationFlow.board,
        parentId: lastCollaborationFlow.parent.id,
      })
      setCollaborationGreenlight(greenlight)
      setCollaborationStatus({
        board: greenlight.board,
        parent: greenlight.parent,
        children: greenlight.children,
        checkedAt: Date.now(),
      })
      setCollaborationGreenlightPreview(null)
      setRouterSeed({
        key: Date.now(),
        mode: 'auto',
        prompt: [
          '托管：Hermes 多 Agent 协作流已通过显式绿灯门禁。',
          '',
          `Kanban board：${greenlight.board}`,
          `Parent task：${greenlight.parent.id} · ${greenlight.parent.title}（${greenlight.parent.status ?? 'unknown'}）`,
          '',
          'Greenlight updates：',
          ...greenlight.updates.map((update) => `- ${update.id}: ${update.from} → ${update.to}`),
          '',
          '要求：只执行已进入 ready/todo 的协作任务；保持 Hermes 唯一入口；每个 worker 必须写回证据和残余风险。',
        ].join('\n'),
      })
      setRouterOpen(true)
      setNotificationsOpen(false)
      void runtimeQuery.refetch()
      void missionsQuery.refetch()
    } catch (error) {
      const message =
        error instanceof Error ? error.message : '绿灯推进 Hermes Kanban 协作流失败'
      setCollaborationError(message)
      toast(`绿灯推进失败：${message}`, { type: 'error' })
    } finally {
      setCollaborationGreenlighting(false)
    }
  }, [lastCollaborationFlow, missionsQuery, runtimeQuery])

  const openHermesWorkerPrompt = useCallback(
    (worker: HermesCoreWorkerIntegration) => {
      setSelectedId(worker.id)
      setRouterSeed({
        key: Date.now(),
        mode: 'manual',
        prompt: [
          `核心 worker：${worker.label}（${worker.id}）`,
          `吸收能力：${worker.absorbed}`,
          `职责：${worker.responsibility}`,
          `契约：${worker.contract}`,
          `风险：${worker.risk}`,
          '',
          '托管：围绕这个 worker 检查当前任务是否需要它参与；如果需要，请通过 Hermes Kanban/RouterChat 形成最小 handoff，不要新增常驻 Agent。',
        ].join('\n'),
      })
      setRouterOpen(true)
      setNotificationsOpen(false)
    },
    [],
  )

  const swarmNotifications = useMemo(() => {
    const laneItems = [
      ...inboxLanes.needs_review.map((item) => ({
        id: `review-${item.id}`,
        workerId: item.workerId,
        title: `${item.workerName} · Needs review`,
        body: item.summary,
        age: relativeTime(item.updatedAt),
        actionable: true,
      })),
      ...inboxLanes.blocked.map((item) => ({
        id: `blocked-${item.id}`,
        workerId: item.workerId,
        title: `${item.workerName} · Needs input`,
        body: item.blocker ?? item.summary,
        age: relativeTime(item.updatedAt),
        actionable: true,
      })),
      ...inboxLanes.ready.map((item) => ({
        id: `ready-${item.id}`,
        workerId: item.workerId,
        title: `${item.workerName} · Ready`,
        body: item.summary,
        age: relativeTime(item.updatedAt),
        actionable: true,
      })),
    ]
    if (latestMission) {
      laneItems.unshift({
        id: `mission-${latestMission.id}`,
        workerId: '',
        title: `Mission ${latestMission.state}`,
        body: `${latestMission.checkpointedCount}/${latestMission.assignmentCount} checkpointed · ${latestMission.title}`,
        age: latestMission.id,
        actionable:
          latestMission.checkpointedCount < latestMission.assignmentCount,
      })
    }
    return laneItems.slice(0, 8)
  }, [inboxLanes, latestMission])
  const actionableNotificationCount = swarmNotifications.filter(
    (item) => item.actionable,
  ).length

  const recentUpdates = useMemo(() => {
    return members
      .map((member) => {
        const runtime = runtimeByWorker.get(member.id)
        const ts =
          runtime?.lastOutputAt ??
          runtime?.lastSessionStartedAt ??
          member.lastSessionAt ??
          null
        const rawText =
          runtime?.lastRealSummary ??
          runtime?.lastRealResult ??
          runtime?.lastSummary ??
          runtime?.lastResult ??
          runtime?.blockedReason ??
          runtime?.currentTask ??
          member.lastSessionTitle ??
          `Ready in ${member.role || 'worker'} lane`
        const state = (
          runtime?.phase ||
          runtime?.currentTask ||
          ''
        ).toLowerCase()
        const tone: 'idle' | 'active' | 'warning' = runtime?.blockedReason
          ? 'warning'
          : state.includes('review') ||
              state.includes('write') ||
              state.includes('build') ||
              state.includes('implement') ||
              state.includes('active')
            ? 'active'
            : 'idle'
        return {
          workerId: member.id,
          workerName: member.displayName || member.id,
          text: compactText(rawText, 72),
          age: relativeTime(ts),
          ts: ts ?? 0,
          tone,
        }
      })
      .sort((a, b) => b.ts - a.ts || a.workerId.localeCompare(b.workerId))
      .slice(0, 3)
      .map(({ workerId, workerName, text, age, tone }) => ({
        workerId,
        workerName,
        text,
        age,
        tone,
      }))
  }, [members, runtimeByWorker])

  function toggleRoom(id: string) {
    setRoomIds((current) =>
      current.includes(id)
        ? current.filter((value) => value !== id)
        : [...current, id],
    )
  }

  function openAddSwarm() {
    const existingIds = new Set(
      (rosterQuery.data ?? []).map((worker) => worker.id),
    )
    let next = 13
    while (existingIds.has(`swarm${next}`)) next += 1
    setNewWorkerId(`swarm${next}`)
    setNewWorkerName(`Swarm${next}`)
    setNewWorkerRole('Builder')
    setNewWorkerSpecialty('')
    setNewWorkerModel('')
    setNewWorkerMission('')
    setAddSwarmError(null)
    setAddSwarmOpen(true)
  }

  async function saveAddSwarm() {
    setAddSwarmSaving(true)
    setAddSwarmError(null)
    try {
      const preset = ROLE_PRESETS.find((p) => p.role === newWorkerRole)
      const res = await fetch('/api/swarm-roster', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: newWorkerId.trim(),
          name: newWorkerName.trim(),
          role: newWorkerRole.trim(),
          specialty: newWorkerSpecialty.trim() || preset?.specialty || '',
          model: newWorkerModel.trim(),
          mission:
            newWorkerMission.trim() || preset?.mission || '等待主智能体调度。',
          systemPrompt: preset?.systemPrompt ?? null,
          skills: preset?.skills ?? [],
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok || data?.ok === false) {
        throw new Error(data?.error || `HTTP ${res.status}`)
      }
      await rosterQuery.refetch()
      setAddSwarmOpen(false)
    } catch (error) {
      setAddSwarmError(
        error instanceof Error ? error.message : '保存智能体失败',
      )
    } finally {
      setAddSwarmSaving(false)
    }
  }

  return (
    <div
      ref={topRef}
      data-testid="swarm-workbench"
      className="min-h-full bg-surface text-primary-900"
      style={SWARM2_OPERATION_THEME}
    >
      <div
        className={cn(
          'mx-auto flex min-h-full max-w-[1680px] flex-col gap-3 px-3 pt-3 sm:px-4 lg:px-5',
          routerOpen ? 'pb-[30rem]' : 'pb-24',
        )}
      >
        <header className="rounded-xl border border-primary-200 bg-primary-50/80 px-5 py-3 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] text-[var(--theme-accent)] shadow-sm">
                <HugeiconsIcon icon={UserMultipleIcon} size={22} />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-semibold text-primary-900">
                  多智能体团队
                </h1>
                <p className="truncate text-xs text-[var(--theme-muted-2)]">
                  {members.length > 0
                    ? `已接入 ${members.length} 个智能体，用于规划、分派、执行报告和审核流转。`
                    : '连接 Hermes 配置和团队名册后，这里会显示可调度的智能体团队。'}
                </p>
              </div>
            </div>

            <div className="relative flex shrink-0 items-center gap-2 text-sm text-[var(--theme-muted)]">
              <WorkflowHelpModal
                compact
                eyebrow="多智能体团队"
                title="多智能体团队如何工作"
                sections={[
                  {
                    title: '这个页面做什么',
                    bullets: [
                      '把多个智能体收拢成一个可观察、可调度的执行台。',
                      '用于分派任务、观察状态、处理阻塞，并让并行工作不丢上下文。',
                    ],
                  },
                  {
                    title: '推荐流程',
                    bullets: [
                      '先看团队状态，再从调度控件分派或改派任务。',
                      '通过执行报告、待处理队列和运行信号发现阻塞，把智能体拉回主线。',
                    ],
                  },
                  {
                    title: 'FAQ',
                    bullets: [
                      '如果智能体缺少模型或运行配置，先到执行台修复。',
                      '这里是协同执行层，不是首次安装配置页。',
                    ],
                  },
                ]}
              />
              <button
                type="button"
                onClick={() => setNotificationsOpen((open) => !open)}
                className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--theme-border)] bg-[var(--theme-card)] text-base shadow-sm hover:bg-[var(--theme-card2)]"
                aria-label="团队通知"
                title="团队通知"
              >
                <HugeiconsIcon
                  icon={AlarmClockIcon}
                  size={17}
                  strokeWidth={1.8}
                />
                {actionableNotificationCount > 0 ? (
                  <span className="absolute -right-1 -top-1 inline-flex min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {actionableNotificationCount}
                  </span>
                ) : null}
              </button>
              {notificationsOpen ? (
                <div className="absolute right-0 top-12 z-40 w-[min(28rem,calc(100vw-2rem))] rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-3 text-left shadow-[0_24px_80px_var(--theme-shadow)]">
                  <div className="mb-2 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-muted)]">
                        团队动态
                      </div>
                      <div className="text-xs text-[var(--theme-muted-2)]">
                        来自任务检查点和执行报告的可处理状态。
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setNotificationsOpen(false)}
                      className="rounded-lg px-2 py-1 text-xs hover:bg-[var(--theme-card2)]"
                    >
                      关闭
                    </button>
                  </div>
                  <div className="max-h-80 space-y-2 overflow-y-auto">
                    {swarmNotifications.length ? (
                      swarmNotifications.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            if (item.workerId) {
                              setViewMode('reports')
                              setSelectedId(item.workerId)
                              setFocusedRuntimeWorkerId(item.workerId)
                            }
                            setNotificationsOpen(false)
                          }}
                          className="block w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-left hover:border-[var(--theme-accent)]"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <span className="truncate text-sm font-medium text-[var(--theme-text)]">
                              {item.title}
                            </span>
                            <span className="shrink-0 text-[10px] text-[var(--theme-muted)]">
                              {item.age}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-xs text-[var(--theme-muted-2)]">
                            {item.body}
                          </div>
                        </button>
                      ))
                    ) : (
                      <div className="rounded-xl border border-dashed border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-3 text-xs text-[var(--theme-muted)]">
                        暂无需要处理的团队动态。
                      </div>
                    )}
                  </div>
                </div>
              ) : null}
              <button
                type="button"
                onClick={openAddSwarm}
                className="inline-flex items-center gap-2 rounded-lg bg-[var(--theme-accent)] px-4 py-2 text-sm font-medium text-primary-950 shadow-sm hover:bg-[var(--theme-accent-strong)]"
              >
                <HugeiconsIcon icon={MessageMultiple01Icon} size={13} />
                添加智能体
              </button>
            </div>
          </div>
        </header>

        <HermesCollaborationRuntime
          members={members}
          runtimeByWorker={runtimeByWorker}
          isCreating={collaborationCreating}
          isGreenlighting={collaborationGreenlighting}
          isGreenlightPreviewing={collaborationGreenlightPreviewing}
          isStatusRefreshing={collaborationStatusRefreshing}
          error={collaborationError}
          lastFlow={lastCollaborationFlow}
          status={collaborationStatus}
          greenlightPreview={collaborationGreenlightPreview}
          greenlight={collaborationGreenlight}
          onStartCollaboration={() => {
            void openHermesCollaborationPrompt()
          }}
          onPreviewGreenlight={() => {
            void previewHermesCollaborationGreenlight()
          }}
          onCancelGreenlightPreview={() => {
            setCollaborationGreenlightPreview(null)
          }}
          onRefreshStatus={() => {
            void refreshHermesCollaborationStatus()
          }}
          onGreenlightCollaboration={() => {
            void greenlightHermesCollaboration()
          }}
          onWorkerSelect={openHermesWorkerPrompt}
        />

        <div className="grid min-h-0 grid-cols-1 gap-3">
          <WeChatXCoordinatorMap
            abilities={wechatXAbilities}
            coordinatorStatus={wechatXCoordinatorQuery.data}
            isLoading={wechatXCoordinatorQuery.isLoading}
            isError={wechatXCoordinatorQuery.isError}
            onRefresh={() => void wechatXCoordinatorQuery.refetch()}
            onAbilitySelect={openWeChatXAbility}
          />

          <ControlPlaneStage
            members={members}
            selectedId={selectedId}
            roomIds={roomIds}
            activeRuntimeCount={activeRuntimeCount}
            authErrors={healthQuery.data?.summary.totalAuthErrors24h ?? 0}
            selectedLabel={selectedLabel}
            workspaceModel={healthQuery.data?.workspaceModel ?? null}
            lanes={rosterLanes}
            activeAgents={activeAgents}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onOpenRouter={() => setRouterOpen(true)}
            onRouterResults={() => {
              void runtimeQuery.refetch()
              void missionsQuery.refetch()
            }}
            onSelect={(workerId) => setSelectedId(workerId)}
            onToggleRoom={(workerId) => toggleRoom(workerId)}
            onOpenTui={(workerId) => {
              setSelectedId(workerId)
              setViewMode('runtime')
            }}
            onOpenTasks={(workerId) => {
              setSelectedId(workerId)
              setRouterOpen(true)
            }}
            runtimeByWorker={runtimeByWorker}
            recentUpdates={recentUpdates}
            latestMission={latestMission}
            missions={missionsQuery.data ?? []}
            runtimeEntries={runtimeQuery.data?.entries ?? []}
            inboxCounts={{
              needsReview: inboxLanes.needs_review.length,
              blocked: inboxLanes.blocked.length,
              ready: inboxLanes.ready.length,
            }}
            routerSeed={routerSeed}
            onOpenInboxItem={openInboxItem}
            onRouteToReviewer={routeInboxItemToReviewer}
            terminalTargets={terminalTargets}
            tmuxAvailable={tmuxAvailable}
            pendingTmux={pendingTmux}
            focusedRuntimeWorkerId={focusedRuntimeWorkerId}
            onToggleFocusedRuntimeWorker={toggleFocusedRuntimeWorker}
            onClearFocusedRuntimeWorker={() => setFocusedRuntimeWorkerId(null)}
            onStartAgentSession={(workerId) => {
              void startAgentSession(workerId)
            }}
            onScrollTmuxSession={(workerId, direction, session) => {
              void scrollTmuxSession(workerId, direction, session)
            }}
          />
        </div>

        {viewMode === 'cards' && members.length > 0 ? (
          <Swarm2ActivityFeed
            members={members}
            runtimeByWorker={runtimeByWorker}
            selectedId={selectedId}
            onSelect={(workerId) => setSelectedId(workerId)}
          />
        ) : null}
      </div>

      {addSwarmOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 px-4 py-6 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-3xl border border-[var(--theme-border2)] bg-[var(--theme-card)] p-6 shadow-[0_30px_100px_var(--theme-shadow)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-[var(--theme-text)]">
                  添加智能体 Agent
                </h2>
                <p className="mt-1 text-sm text-[var(--theme-muted-2)]">
                  新建一个团队成员，并配置它的身份与职责。
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddSwarmOpen(false)}
                className="rounded-lg border border-[var(--theme-border)] bg-[var(--theme-card2)] px-3 py-1.5 text-[var(--theme-muted)] hover:text-[var(--theme-text)]"
              >
                关闭
              </button>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-sm md:col-span-2">
                <span className="mb-1 block text-[var(--theme-muted)]">
                  角色预设
                </span>
                <select
                  value={newWorkerRole}
                  onChange={(e) => {
                    const role = e.target.value
                    setNewWorkerRole(role)
                    const preset = ROLE_PRESETS.find((p) => p.role === role)
                    if (preset && role !== 'Custom') {
                      if (!newWorkerSpecialty.trim())
                        setNewWorkerSpecialty(preset.specialty)
                      if (!newWorkerMission.trim())
                        setNewWorkerMission(preset.mission)
                      if (preset.defaultModel && !newWorkerModel.trim())
                        setNewWorkerModel(preset.defaultModel)
                    }
                  }}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                >
                  {ROLE_NAMES.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-[var(--theme-muted-2)]">
                  预设会自动填写专长、任务、系统提示词和技能栈；选择 “Custom”
                  可从空白开始。
                </p>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--theme-muted)]">
                  智能体 ID
                </span>
                <input
                  value={newWorkerId}
                  onChange={(e) => setNewWorkerId(e.target.value)}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                  placeholder="swarmN"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-[var(--theme-muted)]">
                  显示名称
                </span>
                <input
                  value={newWorkerName}
                  onChange={(e) => setNewWorkerName(e.target.value)}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                  placeholder="e.g. Mirror, Builder"
                />
              </label>
              <label className="block text-sm md:col-span-2">
                <span className="mb-1 flex items-center justify-between text-[var(--theme-muted)]">
                  <span>模型</span>
                  <span className="text-[10px] text-[var(--theme-muted-2)]">
                    {可用Models.length > 0
                      ? `${可用Models.length} 可用`
                      : modelsQuery.isLoading
                        ? '加载中…'
                        : '0 找到'}
                  </span>
                </span>
                <input
                  value={newWorkerModel}
                  onChange={(e) => setNewWorkerModel(e.target.value)}
                  list="swarm-add-models"
                  placeholder={
                    可用Models.length
                      ? 'Search or pick a detected model…'
                      : modelsQuery.isLoading
                        ? 'Loading detected models…'
                        : 'No models detected'
                  }
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                />
                <datalist id="swarm-add-models">
                  {可用Models.map((m) => (
                    <option key={m.id} value={m.name}>
                      {m.provider}
                    </option>
                  ))}
                </datalist>
                <p className="mt-1 text-xs text-[var(--theme-muted-2)]">
                  Searchable picker backed by /api/models, the same source as
                  chat.{' '}
                  {modelsQuery.isError
                    ? 'Model discovery errored, so this is empty until refresh.'
                    : 'Start typing to see every detected model from the user’s Hermes config and local providers.'}
                </p>
              </label>
              <label className="block text-sm md:col-span-2">
                <span className="mb-1 block text-[var(--theme-muted)]">
                  Specialty
                </span>
                <input
                  value={newWorkerSpecialty}
                  onChange={(e) => setNewWorkerSpecialty(e.target.value)}
                  className="w-full rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                  placeholder={
                    ROLE_PRESETS.find((p) => p.role === newWorkerRole)
                      ?.specialty || 'short focus area'
                  }
                />
              </label>
              <label className="block text-sm md:col-span-2">
                <span className="mb-1 block text-[var(--theme-muted)]">
                  Mission
                </span>
                <textarea
                  value={newWorkerMission}
                  onChange={(e) => setNewWorkerMission(e.target.value)}
                  rows={3}
                  className="w-full resize-none rounded-xl border border-[var(--theme-border)] bg-[var(--theme-bg)] px-3 py-2 text-[var(--theme-text)] outline-none"
                  placeholder={
                    ROLE_PRESETS.find((p) => p.role === newWorkerRole)
                      ?.mission || 'standing mission for this worker'
                  }
                />
              </label>
              {ROLE_PRESETS.find((p) => p.role === newWorkerRole)
                ?.systemPrompt ? (
                <div className="md:col-span-2 rounded-xl border border-[var(--theme-border)] bg-[var(--theme-card2)] px-3 py-2 text-xs text-[var(--theme-muted-2)]">
                  <div className="mb-1 font-semibold text-[var(--theme-muted)]">
                    System prompt (embedded with role)
                  </div>
                  <div className="whitespace-pre-wrap leading-relaxed">
                    {
                      ROLE_PRESETS.find((p) => p.role === newWorkerRole)
                        ?.systemPrompt
                    }
                  </div>
                  <div className="mt-2 font-semibold text-[var(--theme-muted)]">
                    Skills loaded
                  </div>
                  <div className="font-mono">
                    {(
                      ROLE_PRESETS.find((p) => p.role === newWorkerRole)
                        ?.skills ?? []
                    ).join(', ') || '—'}
                  </div>
                </div>
              ) : null}
            </div>
            {addSwarmError ? (
              <div className="mt-3 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-sm text-red-200">
                {addSwarmError}
              </div>
            ) : null}
            <div className="mt-4 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setAddSwarmOpen(false)}
                className="rounded-lg border border-[var(--theme-border)] bg-[var(--theme-card)] px-4 py-2 text-sm text-[var(--theme-muted)] hover:text-[var(--theme-text)]"
              >
                取消
              </button>
              <button
                type="button"
                disabled={
                  addSwarmSaving || !newWorkerId.trim() || !newWorkerName.trim()
                }
                onClick={() => void saveAddSwarm()}
                className="rounded-lg bg-[var(--theme-accent)] px-4 py-2 text-sm font-medium text-primary-950 disabled:opacity-50"
              >
                {addSwarmSaving ? '保存中…' : '保存智能体'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      <RouterChat
        members={members}
        roomIds={roomIds}
        selectedId={selectedId}
        open={routerOpen}
        showClosedDock={false}
        seedPrompt={routerSeed?.prompt ?? null}
        seedMode={routerSeed?.mode}
        seedKey={routerSeed?.key ?? null}
        onOpen={() => setRouterOpen(true)}
        onClose={() => setRouterOpen(false)}
        onResults={() => {
          void runtimeQuery.refetch()
          void missionsQuery.refetch()
        }}
      />
    </div>
  )
}


function HermesCollaborationRuntime({
  members,
  runtimeByWorker,
  isCreating,
  isGreenlighting,
  isGreenlightPreviewing,
  isStatusRefreshing,
  error,
  lastFlow,
  status,
  greenlightPreview,
  greenlight,
  onStartCollaboration,
  onPreviewGreenlight,
  onCancelGreenlightPreview,
  onRefreshStatus,
  onGreenlightCollaboration,
  onWorkerSelect,
}: {
  members: Array<CrewMember>
  runtimeByWorker: Map<string, RuntimeEntry>
  isCreating: boolean
  isGreenlighting: boolean
  isGreenlightPreviewing: boolean
  isStatusRefreshing: boolean
  error: string | null
  lastFlow: HermesCollaborationFlow | null
  status: HermesCollaborationStatus | null
  greenlightPreview: HermesCollaborationGreenlight | null
  greenlight: HermesCollaborationGreenlight | null
  onStartCollaboration: () => void
  onPreviewGreenlight: () => void
  onCancelGreenlightPreview: () => void
  onRefreshStatus: () => void
  onGreenlightCollaboration: () => void
  onWorkerSelect: (worker: HermesCoreWorkerIntegration) => void
}) {
  const memberById = new Map(members.map((member) => [member.id, member]))
  const materializedCount = HERMES_CORE_WORKER_INTEGRATIONS.filter((worker) => {
    const member = memberById.get(worker.id)
    return Boolean(member?.profileFound)
  }).length
  const wrapperReadyCount = HERMES_CORE_WORKER_INTEGRATIONS.filter((worker) =>
    Boolean(runtimeByWorker.get(worker.id)?.wrapperPath),
  ).length
  const assignedCount = HERMES_CORE_WORKER_INTEGRATIONS.reduce((sum, worker) => {
    const member = memberById.get(worker.id)
    const runtime = runtimeByWorker.get(worker.id)
    return sum + (runtime?.assignedTaskCount ?? member?.assignedTaskCount ?? 0)
  }, 0)
  const supportMaterializedCount = HERMES_SUPPORT_WORKER_INTEGRATIONS.filter(
    (worker) => Boolean(memberById.get(worker.id)?.profileFound),
  ).length

  return (
    <section className="rounded-2xl border border-[var(--theme-border)] bg-primary-50/80 p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-muted)]">
            Multi-Agent Runtime
          </div>
          <h2 className="mt-1 text-lg font-semibold text-primary-900">
            Hermes：唯一入口 + profile worker + Kanban 协作
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-[var(--theme-muted-2)]">
            独立 Agent 不是新增六个平行人格，而是物化现有 Hermes worker；六个精选 Agent 作为能力契约被吸收到核心 worker。
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            disabled={isCreating}
            onClick={onStartCollaboration}
            className={cn(
              'rounded-full border border-[var(--theme-accent)] bg-[var(--theme-accent-soft)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-accent-strong)] shadow-sm transition-colors hover:bg-[var(--theme-accent-soft-strong)]',
              isCreating && 'cursor-not-allowed opacity-60',
            )}
          >
            {isCreating ? '写入 Kanban…' : '启动协作流'}
          </button>
          <a
            href="/docs/agent-architecture/hermes-multi-agent-collaboration.html"
            className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)] shadow-sm transition-colors hover:border-[var(--theme-border2)] hover:text-primary-900"
          >
            协作文档
          </a>
          <a
            href="/docs/agent-architecture/hermes-agent-integration-map.html"
            className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)] shadow-sm transition-colors hover:border-[var(--theme-border2)] hover:text-primary-900"
          >
            整合矩阵
          </a>
        </div>
      </div>

      <div className="mb-3 grid gap-2 md:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-emerald-700">
            Profiles
          </div>
          <div className="mt-1 text-sm font-semibold text-emerald-950">
            {materializedCount}/4 核心 worker 已物化
          </div>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-cyan-700">
            Dispatch
          </div>
          <div className="mt-1 text-sm font-semibold text-cyan-950">
            {wrapperReadyCount}/4 wrapper 已对齐
          </div>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-amber-700">
            Kanban
          </div>
          <div className="mt-1 text-sm font-semibold text-amber-950">
            {assignedCount > 0 ? `${assignedCount} 个任务关联` : '可写入协作板'}
          </div>
        </div>
        <div className="rounded-2xl border border-violet-200 bg-violet-50/70 px-3 py-2">
          <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-violet-700">
            Next wave
          </div>
          <div className="mt-1 text-sm font-semibold text-violet-950">
            {supportMaterializedCount}/6 支撑 worker 已物化
          </div>
        </div>
      </div>

      <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[11px] text-primary-600">
        {HERMES_COLLABORATION_FLOW.map((step, index) => (
          <span key={step} className="inline-flex items-center gap-1">
            <span className="rounded-full border border-[var(--theme-border)] bg-white/75 px-2 py-1 font-medium text-primary-700">
              {step}
            </span>
            {index < HERMES_COLLABORATION_FLOW.length - 1 ? (
              <span className="text-primary-300">→</span>
            ) : null}
          </span>
        ))}
      </div>

      {lastFlow || error ? (
        <div
          className={cn(
            'mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-xs',
            error
              ? 'border-red-200 bg-red-50 text-red-700'
              : 'border-emerald-200 bg-emerald-50 text-emerald-800',
          )}
        >
          <div className="min-w-0">
            {error ? (
              <span>Kanban 操作失败：{error}</span>
            ) : greenlight ? (
              <span>
                已通过绿灯门禁：{greenlight.board} · {greenlight.updates.length} 个任务已推进 · parent {greenlight.parent.status ?? 'unknown'}
              </span>
            ) : lastFlow ? (
              <span>
                已写入 Hermes Kanban：{lastFlow.board} · parent {lastFlow.parent.id} · {lastFlow.children.length} 个 child tasks（等待绿灯）
              </span>
            ) : null}
          </div>
          {lastFlow && !error ? (
            <button
              type="button"
              disabled={isGreenlightPreviewing || isGreenlighting}
              onClick={onPreviewGreenlight}
              className={cn(
                'shrink-0 rounded-full border border-emerald-300 bg-white/85 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-800 shadow-sm transition-colors hover:bg-emerald-100',
                (isGreenlightPreviewing || isGreenlighting) && 'cursor-not-allowed opacity-60',
              )}
              title="先预览将要改变的 Kanban 状态，再确认推进，避免误触发 worker 执行。"
            >
              {isGreenlightPreviewing ? '预览中…' : greenlight ? '重新预览' : '预览绿灯'}
            </button>
          ) : null}
        </div>
      ) : null}

      {greenlightPreview ? (
        <div className="mb-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-3 py-2 text-xs text-amber-900">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <div className="font-semibold">绿灯预览：确认后才会写入 Kanban</div>
              <div className="mt-1 text-amber-800">
                {greenlightPreview.updates.length > 0
                  ? greenlightPreview.updates.map((update) => `${update.id}: ${update.from} → ${update.to}`).join('；')
                  : '没有需要推进的 triage 任务'}
              </div>
            </div>
            <div className="flex shrink-0 flex-wrap gap-2">
              <button
                type="button"
                disabled={isGreenlighting}
                onClick={onCancelGreenlightPreview}
                className="rounded-full border border-amber-200 bg-white/70 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-700 shadow-sm transition-colors hover:bg-amber-100"
              >
                取消
              </button>
              <button
                type="button"
                disabled={isGreenlighting}
                onClick={onGreenlightCollaboration}
                className={cn(
                  'rounded-full border border-amber-300 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-amber-900 shadow-sm transition-colors hover:bg-amber-100',
                  isGreenlighting && 'cursor-not-allowed opacity-60',
                )}
              >
                {isGreenlighting ? '推进中…' : '确认绿灯推进'}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {status ? (
        <div className="mb-3 rounded-2xl border border-sky-200 bg-sky-50/80 px-3 py-2 text-xs text-sky-950">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">Kanban 状态 Inspector</div>
              <div className="mt-0.5 text-sky-700">
                {status.board} · parent {status.parent.id}
                {status.checkedAt ? ` · ${new Date(status.checkedAt).toLocaleTimeString()}` : ''}
              </div>
            </div>
            <button
              type="button"
              disabled={isStatusRefreshing}
              onClick={onRefreshStatus}
              className={cn(
                'rounded-full border border-sky-300 bg-white px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-sky-800 shadow-sm transition-colors hover:bg-sky-100',
                isStatusRefreshing && 'cursor-not-allowed opacity-60',
              )}
            >
              {isStatusRefreshing ? '刷新中…' : '刷新状态'}
            </button>
          </div>
          <div className="grid gap-1.5 md:grid-cols-2 xl:grid-cols-5">
            {[status.parent, ...status.children].map((task, index) => {
              const activity = latestKanbanActivity(task)
              return (
                <div
                  key={task.id}
                  className="rounded-xl border border-sky-100 bg-white/75 px-2.5 py-2 shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-primary-950">
                        {index === 0 ? 'Parent' : task.assignee ?? 'child'}
                      </div>
                      <div className="mt-0.5 truncate font-mono text-[10px] text-primary-400">
                        {task.id}
                      </div>
                    </div>
                    <span
                      className={cn(
                        'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                        task.status === 'triage' &&
                          'border-slate-200 bg-slate-50 text-slate-700',
                        task.status === 'todo' &&
                          'border-amber-200 bg-amber-50 text-amber-700',
                        task.status === 'ready' &&
                          'border-emerald-200 bg-emerald-50 text-emerald-700',
                        task.status === 'running' &&
                          'border-blue-200 bg-blue-50 text-blue-700',
                        task.status === 'done' &&
                          'border-violet-200 bg-violet-50 text-violet-700',
                      )}
                    >
                      {task.status ?? 'unknown'}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-primary-500">
                    {task.title}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1 text-[10px] font-semibold text-sky-700">
                    <span className="rounded-full bg-sky-100 px-2 py-0.5">
                      events {task.event_count ?? 0}
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-indigo-700">
                      runs {task.run_count ?? 0}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">
                      comments {task.comment_count ?? 0}
                    </span>
                  </div>
                  {activity ? (
                    <div className="mt-2 rounded-lg border border-sky-100 bg-sky-50/70 px-2 py-1.5 text-[10px] leading-relaxed text-sky-800">
                      <div className="font-semibold">
                        {activity.label}
                        {activity.seconds
                          ? ` · ${formatKanbanEventTime(activity.seconds)}`
                          : ''}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-sky-700">
                        {activity.detail}
                      </div>
                    </div>
                  ) : (
                    <div className="mt-2 rounded-lg border border-slate-100 bg-slate-50/70 px-2 py-1.5 text-[10px] text-slate-500">
                      暂无事件 / run / comment 证据
                    </div>
                  )}
                  {task.latest_summary ? (
                    <div className="mt-1.5 line-clamp-2 text-[10px] leading-relaxed text-primary-500">
                      摘要：{task.latest_summary}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      ) : null}

      <div className="grid gap-2 lg:grid-cols-4">
        {HERMES_CORE_WORKER_INTEGRATIONS.map((worker) => {
          const member = memberById.get(worker.id)
          const runtime = runtimeByWorker.get(worker.id)
          const profileReady = Boolean(member?.profileFound)
          const wrapperReady = Boolean(runtime?.wrapperPath)
          const gateway = member?.gatewayState ?? 'unknown'
          return (
            <button
              key={worker.id}
              type="button"
              onClick={() => onWorkerSelect(worker)}
              className="group rounded-2xl border border-[var(--theme-border)] bg-white/75 p-3 text-left shadow-sm transition-colors hover:border-[var(--theme-border2)] hover:bg-white focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent-soft-strong)]"
              title="点击后打开底部智能体调度，并预填该 worker 的协作提示"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-primary-950">
                    {worker.label}
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] text-primary-400">
                    {worker.id}
                  </div>
                  <div className="mt-1 text-[11px] text-primary-600">
                    {worker.absorbed}
                  </div>
                </div>
                <span
                  className={cn(
                    'shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-medium',
                    profileReady
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : 'border-slate-200 bg-slate-50 text-slate-600',
                  )}
                >
                  {profileReady ? '已物化' : '待物化'}
                </span>
              </div>
              <p className="mt-2 line-clamp-3 text-[11px] leading-relaxed text-primary-500 group-hover:text-primary-700">
                {worker.responsibility}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5 text-[10px] text-primary-500">
                <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5">
                  {wrapperReady ? 'wrapper ready' : 'wrapper pending'}
                </span>
                <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5">
                  gateway {gateway}
                </span>
              </div>
            </button>
          )
        })}
      </div>

      <div className="mt-3 rounded-2xl border border-violet-200 bg-violet-50/60 p-3">
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="text-xs font-semibold text-violet-950">
            第二批支撑 worker（已物化，不自动启动）
          </div>
          <div className="text-[11px] text-violet-700">
            外部研判 / 架构研判 / 知识归档 / 运行巡检 / 仓库维护 / 入口分流
          </div>
        </div>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
          {HERMES_SUPPORT_WORKER_INTEGRATIONS.map((worker) => {
            const member = memberById.get(worker.id)
            const runtime = runtimeByWorker.get(worker.id)
            const profileReady = Boolean(member?.profileFound)
            const wrapperReady = Boolean(runtime?.wrapperPath)
            return (
              <div
                key={worker.id}
                className="rounded-xl border border-violet-100 bg-white/75 px-3 py-2 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-primary-950">
                      {worker.label}
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-primary-400">
                      {worker.id}
                    </div>
                  </div>
                  <span className="rounded-full border border-violet-200 bg-violet-50 px-2 py-0.5 text-[10px] font-medium text-violet-700">
                    {worker.wave}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-primary-500">
                  {worker.responsibility}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] text-primary-500">
                  <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5">
                    {profileReady ? 'profile ready' : 'profile pending'}
                  </span>
                  <span className="rounded-full border border-primary-200 bg-primary-50 px-2 py-0.5">
                    {wrapperReady ? 'wrapper ready' : 'wrapper pending'}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}

function WeChatXCoordinatorMap({
  abilities,
  coordinatorStatus,
  isLoading,
  isError,
  onRefresh,
  onAbilitySelect,
}: {
  abilities: Array<WeChatXAbility>
  coordinatorStatus?: WeChatXCoordinatorStatus
  isLoading: boolean
  isError: boolean
  onRefresh: () => void
  onAbilitySelect: (ability: WeChatXAbility) => void
}) {
  const status = coordinatorStatus?.data?.status
  const liveLabel = isLoading
    ? '正在读取 doctor/API'
    : isError
      ? 'doctor/API 不可用'
      : status?.health?.ok
        ? 'doctor/API 已接入'
        : 'doctor/API 需检查'
  const liveMeta = status
    ? `当前错误 ${status.errorCount ?? 0} · agent runs ${Object.values(status.agentRunDistribution ?? {}).reduce((sum, count) => sum + count, 0)}`
    : '读取 WeChatX coordinator status'

  return (
    <section className="rounded-2xl border border-[var(--theme-border)] bg-primary-50/80 p-4 shadow-sm">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--theme-muted)]">
            Coordinator map
          </div>
          <h2 className="mt-1 text-lg font-semibold text-primary-900">
            WeChatX：薄协调器 + 专职 Agent
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-[var(--theme-muted-2)]">
            共享策略层继续集中，避免路由、审批、上下文和稳定门禁分裂；knowledge
            / project-codex 作为可替换专职能力接入 Hermes。
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <button
            type="button"
            onClick={onRefresh}
            className={cn(
              'rounded-full border px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] shadow-sm transition-colors',
              isError
                ? 'border-amber-200 bg-amber-50 text-amber-700 hover:border-amber-300'
                : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:border-emerald-300',
            )}
            title={liveMeta}
          >
            {liveLabel}
          </button>
          <a
            href="/docs/agent-architecture/wechatx-thin-coordinator.html"
            className="rounded-full border border-[var(--theme-border)] bg-[var(--theme-card)] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--theme-muted)] shadow-sm transition-colors hover:border-[var(--theme-border2)] hover:text-primary-900"
          >
            查看决策文档
          </a>
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3">
          <div className="mb-2 text-xs font-semibold text-emerald-900">
            保留在协调器里的共享策略层
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {WECHATX_COORDINATOR_LANES.map((item) => (
              <WeChatXLaneCard key={item.id} item={item} />
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-cyan-200 bg-cyan-50/70 p-3">
          <div className="mb-2 text-xs font-semibold text-cyan-900">
            可独立但不急拆的专职 Agent
          </div>
          <div className="space-y-2">
            {WECHATX_SPECIALIST_LANES.map((item) => (
              <WeChatXLaneCard key={item.id} item={item} />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {abilities.map((ability) => (
          <WeChatXAbilityButton
            key={ability.id}
            ability={ability}
            onSelect={onAbilitySelect}
          />
        ))}
      </div>
      <div className="mt-2 text-[11px] text-primary-500">
        {liveMeta}
        {status?.phaseReadiness?.ok ? ' · phase readiness ok' : ''}
        {status?.stabilityGate?.ok ? ' · stability gate ok' : ''}
      </div>
    </section>
  )
}

function wechatXAbilityStatusLabel(status: WeChatXAbilityStatus) {
  if (status === 'ready') return '可调用'
  if (status === 'advisory') return '只读建议'
  return '需配置'
}

function WeChatXAbilityButton({
  ability,
  onSelect,
}: {
  ability: WeChatXAbility
  onSelect: (ability: WeChatXAbility) => void
}) {
  const statusLabel = wechatXAbilityStatusLabel(ability.status)
  return (
    <button
      type="button"
      onClick={() => onSelect(ability)}
      className="group flex min-w-[13.5rem] flex-col rounded-2xl border border-[var(--theme-border)] bg-white/75 px-3 py-2 text-left shadow-sm transition-colors hover:border-[var(--theme-border2)] hover:bg-white hover:text-primary-900 focus:outline-none focus:ring-2 focus:ring-[var(--theme-accent-soft-strong)]"
      title="点击后会打开底部智能体调度，并预填托管提示"
    >
      <span className="flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-primary-900">
          能力卡 · {ability.name}
        </span>
        <span
          className={cn(
            'rounded-full border px-2 py-0.5 text-[10px] font-medium',
            ability.status === 'ready'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
              : ability.status === 'advisory'
                ? 'border-amber-200 bg-amber-50 text-amber-700'
                : 'border-slate-200 bg-slate-50 text-slate-600',
          )}
        >
          {statusLabel}
        </span>
      </span>
      <span className="mt-1 text-[11px] text-primary-600">
        路由：{ability.route}
      </span>
      <span className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-primary-500 group-hover:text-primary-700">
        {ability.summary}
      </span>
    </button>
  )
}

function WeChatXLaneCard({
  item,
}: {
  item: {
    id: string
    name: string
    role: string
    policy: string
    evidence: string
    tone: 'policy' | 'specialist' | 'fallback'
  }
}) {
  return (
    <div
      className={cn(
        'rounded-xl border bg-white/80 px-3 py-2.5 shadow-sm',
        item.tone === 'specialist'
          ? 'border-cyan-200 text-cyan-950'
          : item.tone === 'fallback'
            ? 'border-amber-200 text-amber-950'
            : 'border-emerald-200 text-emerald-950',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="font-semibold text-primary-950">{item.name}</div>
        <span className="rounded-full border border-black/10 px-2 py-0.5 text-[10px] text-primary-700">
          {item.policy}
        </span>
      </div>
      <div className="mt-1 text-xs text-primary-700">{item.role}</div>
      <div className="mt-2 text-[11px] text-primary-500">
        证据：{item.evidence}
      </div>
    </div>
  )
}
