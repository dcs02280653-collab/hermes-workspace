import {
  BubbleChatAddIcon,
  Chat01Icon,
  CheckmarkCircle02Icon,
  CommandLineIcon,
  ConsoleIcon,
  Edit02Icon,
  File01Icon,
  Moon02Icon,
  PuzzleIcon,
  Settings02Icon,
  Sun02Icon,
} from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useQuery } from '@tanstack/react-query'
import { useNavigate, useRouterState } from '@tanstack/react-router'
import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { AchievementsCard } from './components/achievements-card'
import { ActiveModelKpi } from './components/active-model-kpi'
import { AnalyticsChartCard } from './components/analytics-chart-card'
import { AttentionMarquee } from './components/attention-marquee'
import { CacheEfficiencyCard } from './components/cache-efficiency-card'
import { CostLedgerCard } from './components/cost-ledger-card'
import { EditModePanel } from './components/edit-mode-panel'
import { HeroMetrics } from './components/hero-metrics'
import { LogsTailCard } from './components/logs-tail-card'
import { OperatorTipCard } from './components/operator-tip-card'
import { OpsStrip } from './components/ops-strip'
import { ProviderMixCard } from './components/provider-mix-card'
import { SessionsIntelligenceCard } from './components/sessions-intelligence-card'
import { SkillsUsageCard } from './components/skills-usage-card'
import { TokenMixHourCard } from './components/token-mix-hour-card'
import { TopModelsCard } from './components/top-models-card'
import { VelocityCard } from './components/velocity-card'
import { WidgetShell } from './components/widget-shell'
import { normalizeDashboardSessionsPayload } from './lib/sessions-query'
import { useDashboardLayout } from './lib/use-dashboard-layout'
import type { SessionRowData } from './components/sessions-intelligence-card'
import type { AnalyticsPeriod } from './components/analytics-chart-card'
import type { ReactNode } from 'react'
import type { ClaudeSession } from '@/server/claude-api'
import type { DashboardOverview } from '@/server/dashboard-aggregator'
import { getUnavailableReason } from '@/lib/feature-gates'
import { cn } from '@/lib/utils'
import { applyTheme, useSettingsStore } from '@/hooks/use-settings'
import { openHamburgerMenu } from '@/components/mobile-hamburger-menu'
import { useFeatureAvailable } from '@/hooks/use-feature-available'
import { toast } from '@/components/ui/toast'

// `IconSvgObject` isn't exported from @hugeicons/react; reuse the
// inferred type from a real icon import for prop typing.
type HugeIcon = typeof Settings02Icon

// ── Helpers ──────────────────────────────────────────────────────

function timeAgo(ts: number): string {
  const diff = Date.now() / 1000 - ts
  if (diff < 60) return 'just now'
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`
  return `${Math.floor(diff / 86400)}d ago`
}

function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`
  return String(n)
}

function themeColor(name: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue(name)
    .trim()
  return value || fallback
}

function alpha(color: string, amount: number): string {
  const pct = Math.max(0, Math.min(100, Math.round(amount * 100)))
  return `color-mix(in srgb, ${color} ${pct}%, transparent)`
}

function readDashboardPalette() {
  return {
    accent: themeColor('--theme-accent', '#6366f1'),
    accentSecondary: themeColor('--theme-accent-secondary', '#8b5cf6'),
    success: themeColor('--theme-success', '#22c55e'),
    warning: themeColor('--theme-warning', '#f59e0b'),
    danger: themeColor('--theme-danger', '#ef4444'),
    muted: themeColor('--theme-muted', '#6b7280'),
    border: themeColor('--theme-border', '#333333'),
    card: themeColor('--theme-card', '#1a1a2e'),
    text: themeColor('--theme-text', '#e5e7eb'),
  }
}

function useDashboardPalette() {
  const [palette, setPalette] = useState(readDashboardPalette)

  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    const refresh = () => setPalette(readDashboardPalette())
    refresh()
    const observer = new MutationObserver(refresh)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'style', 'class'],
    })
    return () => observer.disconnect()
  }, [])

  return palette
}

// ── Glass Card ───────────────────────────────────────────────────

function GlassCard({
  title,
  titleRight,
  accentColor,
  noPadding,
  className,
  children,
}: {
  title?: string
  titleRight?: ReactNode
  accentColor?: string
  noPadding?: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <div
      className={cn(
        'relative flex flex-col overflow-hidden rounded-xl border transition-colors',
        className,
      )}
      style={{
        background: 'var(--theme-card)',
        borderColor: 'var(--theme-border)',
      }}
    >
      {accentColor && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
          style={{
            background: `linear-gradient(90deg, ${accentColor}, ${accentColor}50, transparent)`,
          }}
        />
      )}
      {title && (
        <div className="flex items-center justify-between px-5 pt-4 pb-0">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted">
            {title}
          </h3>
          {titleRight}
        </div>
      )}
      <div className={cn('flex-1', noPadding ? '' : 'px-5 pb-4 pt-3')}>
        {children}
      </div>
    </div>
  )
}

function EnhancedBadge({ label = 'Enhanced API' }: { label?: string }) {
  return (
    <span
      className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
      style={{
        border: `1px solid ${themeColor('--theme-accent-border', 'rgba(245, 158, 11, 0.28)')}`,
        background: themeColor(
          '--theme-accent-subtle',
          'rgba(245, 158, 11, 0.12)',
        ),
        color: themeColor('--theme-accent', '#f59e0b'),
      }}
    >
      {label}
    </span>
  )
}

function UnavailableWidget({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <GlassCard
      title={title}
      titleRight={<EnhancedBadge />}
      accentColor={themeColor('--theme-warning', '#f59e0b')}
      className="h-full"
    >
      <div className="flex h-full min-h-[180px] items-center justify-center rounded-lg border border-dashed border-[var(--theme-border)] bg-[var(--theme-card2)] px-4 text-center">
        <p className="text-sm text-muted">{description}</p>
      </div>
    </GlassCard>
  )
}

// ── Metric Tile ──────────────────────────────────────────────────

function MetricTile({
  label,
  value,
  sub,
  icon,
  accentColor,
}: {
  label: string
  value: string
  sub?: string
  icon: string
  accentColor: string
}) {
  return (
    <GlassCard accentColor={accentColor}>
      <div className="flex items-start justify-between">
        <div className="flex flex-col gap-0.5">
          <div className="text-[10px] font-semibold uppercase tracking-[0.15em] text-muted">
            {label}
          </div>
          <div className="text-2xl font-bold tabular-nums text-ink">
            {value}
          </div>
          {sub && <div className="text-[11px] text-muted">{sub}</div>}
        </div>
        <div
          className="flex size-8 items-center justify-center rounded-lg text-base"
          style={{ background: `${accentColor}15` }}
        >
          {icon}
        </div>
      </div>
    </GlassCard>
  )
}

// ── Activity Chart ───────────────────────────────────────────────

function ActivityChart({
  sessions,
  palette,
}: {
  sessions: Array<ClaudeSession>
  palette: ReturnType<typeof readDashboardPalette>
}) {
  const chartData = useMemo(() => {
    const dayMap = new Map<string, { sessions: number; messages: number }>()
    const now = Date.now() / 1000
    for (let i = 13; i >= 0; i--) {
      const d = new Date((now - i * 86400) * 1000)
      const key = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
      dayMap.set(key, { sessions: 0, messages: 0 })
    }
    for (const s of sessions) {
      if (!s.started_at) continue
      const d = new Date(s.started_at * 1000)
      const key = d.toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
      })
      const entry = dayMap.get(key)
      if (entry) {
        entry.sessions += 1
        entry.messages += s.message_count ?? 0
      }
    }
    const all = Array.from(dayMap.entries()).map(([date, data]) => ({
      date,
      ...data,
    }))
    let firstActive = all.findIndex((d) => d.sessions > 0 || d.messages > 0)
    if (firstActive > 0) firstActive = Math.max(0, firstActive - 1)
    return firstActive > 0 ? all.slice(firstActive) : all
  }, [sessions])

  return (
    <GlassCard
      title="Activity"
      titleRight={<span className="text-[10px] text-muted">14 days</span>}
      accentColor={palette.accent}
      className="h-full"
    >
      <div className="h-[200px] w-full -ml-2">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={chartData}
            margin={{ top: 8, right: 32, left: -16, bottom: 0 }}
          >
            <defs>
              <linearGradient id="g-sessions" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={palette.accent}
                  stopOpacity={0.3}
                />
                <stop
                  offset="100%"
                  stopColor={palette.accent}
                  stopOpacity={0}
                />
              </linearGradient>
              <linearGradient id="g-messages" x1="0" y1="0" x2="0" y2="1">
                <stop
                  offset="0%"
                  stopColor={palette.success}
                  stopOpacity={0.2}
                />
                <stop
                  offset="100%"
                  stopColor={palette.success}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              strokeDasharray="3 3"
              stroke={palette.border}
              opacity={0.45}
            />
            <XAxis
              dataKey="date"
              tick={{ fontSize: 10, fill: palette.muted }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              yAxisId="left"
              tick={{ fontSize: 10, fill: palette.success }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={28}
            />
            <YAxis
              yAxisId="right"
              orientation="right"
              tick={{ fontSize: 10, fill: palette.accent }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
              width={28}
            />
            <Tooltip
              contentStyle={{
                background: palette.card,
                border: `1px solid ${palette.border}`,
                borderRadius: '8px',
                fontSize: '11px',
              }}
              labelStyle={{ color: palette.muted, fontSize: '10px' }}
            />
            <Area
              yAxisId="left"
              type="monotone"
              dataKey="messages"
              stroke={palette.success}
              fill="url(#g-messages)"
              strokeWidth={1.5}
              dot={false}
            />
            <Area
              yAxisId="right"
              type="monotone"
              dataKey="sessions"
              stroke={palette.accent}
              fill="url(#g-sessions)"
              strokeWidth={2}
              dot={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center gap-5 text-[10px] text-muted">
        <span className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full"
            style={{ background: palette.accent }}
          />
          Sessions
        </span>
        <span className="flex items-center gap-1.5">
          <span
            className="size-2 rounded-full"
            style={{ background: palette.success }}
          />
          Messages
        </span>
      </div>
    </GlassCard>
  )
}

// ── Skills Widget ────────────────────────────────────────────────

function SkillsWidget({
  palette,
  onOpen,
  usage,
}: {
  palette: ReturnType<typeof readDashboardPalette>
  onOpen: () => void
  usage: DashboardOverview['skillsUsage']
}) {
  const skillsAvailable = useFeatureAvailable('skills')
  const skillsQuery = useQuery({
    queryKey: ['claude-skills'],
    queryFn: async () => {
      const res = await fetch(
        '/api/skills?tab=installed&limit=200&summary=search',
      )
      if (!res.ok) return []
      const data = await res.json()
      return (data?.skills ?? []) as Array<Record<string, unknown>>
    },
    staleTime: 30_000,
    enabled: skillsAvailable,
  })

  const skills = skillsQuery.data ?? []

  if (!skillsAvailable) {
    return (
      <UnavailableWidget
        title="Skills"
        description={getUnavailableReason('skills')}
      />
    )
  }

  // Summary view per Hermes Agent feedback: 'don’t enumerate, summarise.'
  // Prefer real usage signal from /api/analytics/usage when present
  // (counts what the agent *actually used*, not just what's installed).
  const installed = skills.length
  const enabled = skills.filter((s) => s.enabled !== false).length
  const usedThisWindow = usage?.distinctSkills ?? null
  const topUsed = usage?.topSkills[0]
  const topInstalled = skills.find((s) => s.enabled !== false) ?? skills.at(0)
  const topName = topUsed?.skill ?? String(topInstalled?.name ?? '—')

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group relative flex w-full flex-col gap-1.5 overflow-hidden rounded-xl border px-4 py-3 text-left transition-colors hover:bg-[var(--theme-card)]/80"
      style={{
        background: 'var(--theme-card)',
        borderColor: 'var(--theme-border)',
      }}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, ${palette.warning}, ${palette.warning}50, transparent)`,
        }}
      />
      <div className="flex items-center justify-between">
        <h3
          className="text-[10px] font-semibold uppercase tracking-[0.18em]"
          style={{ color: 'var(--theme-muted)' }}
        >
          Skills
        </h3>
        <span
          className="font-mono text-[9px] uppercase tracking-[0.15em]"
          style={{ color: 'var(--theme-muted)' }}
        >
          manage →
        </span>
      </div>
      <div
        className="font-mono text-2xl font-bold tabular-nums leading-none"
        style={{ color: 'var(--theme-text)' }}
      >
        {installed}
      </div>
      <div
        className="font-mono text-[10px] uppercase tracking-[0.1em]"
        style={{ color: 'var(--theme-muted)' }}
      >
        {installed === 0
          ? 'no skills installed'
          : usedThisWindow !== null && usedThisWindow > 0
            ? `${enabled} enabled · ${usedThisWindow} used · top: ${topName}`
            : `${enabled} enabled · top: ${topName}`}
      </div>
    </button>
  )
}

type DesktopBootstrapStatus = {
  hermesInstalled: boolean
  gatewayReachable: boolean
  dashboardReachable: boolean
  installerRunning: boolean
  localServerReady: boolean
  localServerPort: number
  openAtLogin: boolean
}

type HermesDesktopAPI = {
  bootstrap: {
    status: () => Promise<DesktopBootstrapStatus>
    startBackend: () => Promise<unknown>
    openLogs: () => Promise<unknown>
    showWindow: (pathname?: string) => Promise<unknown>
    openRoute: (pathname?: string) => Promise<unknown>
    setOpenAtLogin: (enabled: boolean) => Promise<unknown>
  }
}


type SwarmMissionDashboardSummary = {
  id: string
  title: string
  state: string
  updatedAt: number
  assignments?: Array<{
    id?: string
    workerId?: string
    task?: string
    state?: string
    reviewRequired?: boolean
    reviewedAt?: number | null
  }>
}

type SwarmMissionListResponse = {
  ok?: boolean
  missions?: Array<SwarmMissionDashboardSummary>
}

type KnowledgeDashboardPage = {
  path: string
  title: string
  status?: string
  updated?: string
  modified: string
}

type KnowledgeDashboardResponse = {
  pages?: Array<KnowledgeDashboardPage>
  exists?: boolean
}


function getHermesDesktopAPI(): HermesDesktopAPI | null {
  if (typeof window === 'undefined') return null
  return (
    (window as Window & { hermesDesktop?: HermesDesktopAPI }).hermesDesktop ??
    null
  )
}

function DesktopHealthCard({
  palette,
}: {
  palette: ReturnType<typeof readDashboardPalette>
}) {
  const desktop = useMemo(() => getHermesDesktopAPI(), [])
  const [status, setStatus] = useState<DesktopBootstrapStatus | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  const refresh = useCallback(async () => {
    if (!desktop) return
    setRefreshing(true)
    setError(null)
    try {
      const next = await desktop.bootstrap.status()
      setStatus(next)
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRefreshing(false)
    }
  }, [desktop])

  useEffect(() => {
    void refresh()
    if (!desktop) return undefined
    const timer = window.setInterval(() => {
      void refresh()
    }, 5_000)
    return () => window.clearInterval(timer)
  }, [desktop, refresh])

  const repair = useCallback(async () => {
    if (!desktop) return
    setRefreshing(true)
    setError(null)
    try {
      await desktop.bootstrap.startBackend()
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRefreshing(false)
    }
  }, [desktop, refresh])

  const openLogs = useCallback(async () => {
    await desktop?.bootstrap.openLogs()
  }, [desktop])

  const openSwarm = useCallback(async () => {
    if (!desktop) return
    await desktop.bootstrap.openRoute('/swarm')
  }, [desktop])

  const openRoot = useCallback(async () => {
    if (!desktop) return
    await desktop.bootstrap.showWindow('/')
  }, [desktop])

  const toggleOpenAtLogin = useCallback(async () => {
    if (!desktop || !status) return
    setRefreshing(true)
    setError(null)
    try {
      await desktop.bootstrap.setOpenAtLogin(!status.openAtLogin)
      await refresh()
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setRefreshing(false)
    }
  }, [desktop, refresh, status])

  if (!desktop) return null

  const renderStatus = (
    label: string,
    ok: boolean,
    detail?: string,
  ): ReactNode => (
    <div
      className="flex items-center justify-between rounded-lg border px-3 py-2 text-xs"
      style={{
        borderColor: palette.border,
        background: alpha(palette.card, 0.75),
      }}
    >
      <div className="flex flex-col gap-0.5">
        <span className="font-semibold text-ink">{label}</span>
        {detail ? <span className="text-[10px] text-muted">{detail}</span> : null}
      </div>
      <span
        className="rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em]"
        style={{
          background: ok
            ? alpha(palette.success, 0.18)
            : alpha(palette.danger, 0.18),
          color: ok ? palette.success : palette.danger,
        }}
      >
        {ok ? 'ready' : 'offline'}
      </span>
    </div>
  )

  return (
    <GlassCard
      title="Desktop health"
      titleRight={
        <span className="text-[10px] text-muted">
          {refreshing ? 'refreshing…' : 'live bridge'}
        </span>
      }
      accentColor={palette.success}
    >
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        {renderStatus(
          'Workspace server',
          Boolean(status?.localServerReady),
          `port ${status?.localServerPort ?? '—'}`,
        )}
        {renderStatus(
          'Hermes gateway',
          Boolean(status?.gatewayReachable),
          status?.hermesInstalled ? 'backend reachable' : 'not installed yet',
        )}
        {renderStatus(
          'Dashboard backend',
          Boolean(status?.dashboardReachable),
          status?.dashboardReachable ? 'dashboard ready' : 'waiting for dashboard',
        )}
        {renderStatus(
          'Installer',
          !status?.installerRunning,
          status?.installerRunning ? 'bootstrap in progress' : 'idle',
        )}
        {renderStatus(
          'Launch at login',
          Boolean(status?.openAtLogin),
          status?.openAtLogin ? 'enabled' : 'disabled',
        )}
      </div>

      {error ? (
        <div
          className="mt-3 rounded-lg border px-3 py-2 text-xs"
          style={{
            borderColor: alpha(palette.danger, 0.35),
            background: alpha(palette.danger, 0.08),
            color: palette.danger,
          }}
        >
          {error}
        </div>
      ) : null}

      <div className="mt-3 flex flex-wrap gap-2">
        <SecondaryAction
          label={refreshing ? 'Refreshing' : 'Refresh'}
          icon={Settings02Icon}
          onClick={() => void refresh()}
          disabled={refreshing}
        />
        <SecondaryAction
          label="Repair backend"
          icon={PuzzleIcon}
          onClick={() => void repair()}
          disabled={refreshing}
        />
        <SecondaryAction
          label="Open logs"
          icon={ConsoleIcon}
          onClick={() => void openLogs()}
          disabled={refreshing}
        />
        <SecondaryAction
          label="Open Swarm"
          icon={BubbleChatAddIcon}
          onClick={() => void openSwarm()}
          disabled={refreshing}
        />
        <SecondaryAction
          label={status?.openAtLogin ? 'Disable launch at login' : 'Enable launch at login'}
          icon={CheckmarkCircle02Icon}
          onClick={() => void toggleOpenAtLogin()}
          disabled={refreshing}
        />
        <SecondaryAction
          label="Open home"
          icon={Edit02Icon}
          onClick={() => void openRoot()}
          disabled={refreshing}
        />
      </div>
    </GlassCard>
  )
}

function TodayContextCard({
  palette,
  overview,
  sessionRows,

  missions,
  knowledge,
  onOpenLatestSession,
  onOpenSwarm,
  onOpenLogs,
  onOpenTasks,
  onOpenKnowledge,

}: {
  palette: ReturnType<typeof readDashboardPalette>
  overview: DashboardOverview | null
  sessionRows: Array<SessionRowData>

  missions: Array<SwarmMissionDashboardSummary>
  knowledge: KnowledgeDashboardResponse | null
  onOpenLatestSession: (sessionKey: string) => void
  onOpenSwarm: () => void
  onOpenLogs: () => void
  onOpenTasks: () => void
  onOpenKnowledge: () => void

}) {
  const latestSession: SessionRowData | null =
    sessionRows.length > 0 ? sessionRows[0] : null
  const hasLatestSession = latestSession !== null
  const incident = overview?.incidents[0] ?? null
  const cronFailure = overview?.cron?.recentFailures[0] ?? null
  const topSkill = overview?.skillsUsage?.topSkills[0]?.skill ?? null
  const activeAgents = overview?.status?.activeAgents ?? null
  const gatewayState = overview?.status?.gatewayState ?? 'unknown'
  const nextRunAt = overview?.cron?.nextRunAt ?? null


  const missionAssignments = missions.flatMap((mission) => mission.assignments ?? [])
  const openAssignments = missionAssignments.filter((assignment) => {
    const state = assignment.state ?? ''
    return state !== 'done' && state !== 'cancelled'
  })
  const reviewAssignments = openAssignments.filter((assignment) => {
    const state = assignment.state ?? ''
    return state === 'reviewing' || (assignment.reviewRequired && state === 'checkpointed')
  })
  const blockedAssignments = openAssignments.filter((assignment) => {
    const state = assignment.state ?? ''
    return state === 'blocked' || state === 'needs_input'
  })
  const latestMissionTitle = missions.length > 0 ? missions[0].title : null

  const knowledgePages = knowledge?.pages ?? []
  const reviewLikePages = knowledgePages.filter((page) => {
    const status = (page.status ?? '').toLowerCase()
    return status.includes('review') || status.includes('pending') || status.includes('todo')
  })
  const recentlyUpdatedKnowledgeTitle = knowledgePages.length > 0
    ? [...knowledgePages]
        .sort((a, b) => Date.parse(b.updated ?? b.modified) - Date.parse(a.updated ?? a.modified))[0]
        .title
    : null

  const recommendation = blockedAssignments.length > 0
    ? {
        label: 'Resolve blocked work',
        reason: `${blockedAssignments.length} swarm assignment${blockedAssignments.length === 1 ? '' : 's'} blocked`,
        onSelect: onOpenTasks,
      }
    : incident
      ? {
          label: 'Check logs',
          reason: incident.label,
          onSelect: onOpenLogs,
        }
      : cronFailure
        ? {
            label: 'Inspect failed cron',
            reason: cronFailure.name,
            onSelect: onOpenLogs,
          }
        : reviewAssignments.length > 0
          ? {
              label: 'Review queued work',
              reason: `${reviewAssignments.length} assignment${reviewAssignments.length === 1 ? '' : 's'} waiting for review`,
              onSelect: onOpenSwarm,
            }
          : hasLatestSession
            ? {
                label: 'Continue latest session',
                reason: latestSession.title,
                onSelect: () => onOpenLatestSession(latestSession.key),
              }
            : reviewLikePages.length > 0
              ? {
                  label: 'Open knowledge inbox',
                  reason: `${reviewLikePages.length} knowledge page${reviewLikePages.length === 1 ? '' : 's'} pending/review`,
                  onSelect: onOpenKnowledge,
                }
              : {
                  label: 'Open Swarm',
                  reason: 'No recent session yet',
                  onSelect: onOpenSwarm,
                }


  return (
    <GlassCard
      title="Today’s context"
      titleRight={<span className="text-[10px] text-muted">auto summary</span>}
      accentColor={palette.accentSecondary}
    >
      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
        <div className="rounded-lg border px-3 py-2" style={{ borderColor: palette.border }}>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted">
            Gateway
          </div>
          <div className="mt-1 text-sm font-semibold text-ink">{gatewayState}</div>
        </div>
        <div className="rounded-lg border px-3 py-2" style={{ borderColor: palette.border }}>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted">
            Active agents
          </div>
          <div className="mt-1 text-sm font-semibold text-ink">
            {activeAgents === null ? '—' : String(activeAgents)}
          </div>
        </div>
        <div className="rounded-lg border px-3 py-2" style={{ borderColor: palette.border }}>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted">

            Open work
          </div>
          <div className="mt-1 text-sm font-semibold text-ink">
            {openAssignments.length > 0 ? `${openAssignments.length} active` : 'none'}
          </div>
          {latestMissionTitle ? (
            <div className="mt-1 line-clamp-1 text-[11px] text-muted">{latestMissionTitle}</div>
          ) : null}
        </div>
        <div className="rounded-lg border px-3 py-2" style={{ borderColor: palette.border }}>
          <div className="text-[10px] uppercase tracking-[0.14em] text-muted">
            Knowledge pulse
          </div>
          <div className="mt-1 text-sm font-semibold text-ink">
            {reviewLikePages.length > 0 ? `${reviewLikePages.length} review` : recentlyUpdatedKnowledgeTitle ? 'updated' : 'none'}
          </div>
          <div className="mt-1 line-clamp-1 text-[11px] text-muted">
            {recentlyUpdatedKnowledgeTitle ? recentlyUpdatedKnowledgeTitle : nextRunAt ? `next cron ${new Date(nextRunAt).toLocaleString()}` : 'no recent knowledge update'}

          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-[10px]">
        {incident ? (
          <span
            className="rounded-full border px-2 py-1 font-semibold uppercase tracking-[0.12em]"
            style={{
              borderColor: alpha(palette.danger, 0.3),
              background: alpha(palette.danger, 0.1),
              color: palette.danger,
            }}
          >
            Incident: {incident.label}
          </span>
        ) : null}
        {cronFailure ? (
          <span
            className="rounded-full border px-2 py-1 font-semibold uppercase tracking-[0.12em]"
            style={{
              borderColor: alpha(palette.warning, 0.3),
              background: alpha(palette.warning, 0.1),
              color: palette.warning,
            }}
          >
            Cron: {cronFailure.name}
          </span>
        ) : null}
        {topSkill ? (
          <span
            className="rounded-full border px-2 py-1 font-semibold uppercase tracking-[0.12em]"
            style={{
              borderColor: alpha(palette.accent, 0.3),
              background: alpha(palette.accent, 0.1),
              color: palette.accent,
            }}
          >
            Top skill: {topSkill}
          </span>
        ) : null}

        {reviewAssignments.length > 0 ? (
          <span
            className="rounded-full border px-2 py-1 font-semibold uppercase tracking-[0.12em]"
            style={{
              borderColor: alpha(palette.accentSecondary, 0.3),
              background: alpha(palette.accentSecondary, 0.1),
              color: palette.accentSecondary,
            }}
          >
            Review: {reviewAssignments.length}
          </span>
        ) : null}
        {reviewLikePages.length > 0 ? (
          <span
            className="rounded-full border px-2 py-1 font-semibold uppercase tracking-[0.12em]"
            style={{
              borderColor: alpha(palette.success, 0.3),
              background: alpha(palette.success, 0.1),
              color: palette.success,
            }}
          >
            Knowledge: {reviewLikePages.length}
          </span>
        ) : null}

      </div>

      <div
        className="mt-3 rounded-lg border px-3 py-2"
        style={{
          borderColor: alpha(palette.accentSecondary, 0.25),
          background: alpha(palette.accentSecondary, 0.08),
        }}
      >
        <div className="text-[10px] uppercase tracking-[0.14em] text-muted">
          Recommended next step
        </div>
        <div className="mt-1 text-sm font-semibold text-ink">
          {recommendation.label}
        </div>
        <div className="mt-0.5 text-xs text-muted">{recommendation.reason}</div>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <SecondaryAction
          label={recommendation.label}
          icon={Chat01Icon}
          onClick={() => recommendation.onSelect()}
        />
        <SecondaryAction
          label="Open Swarm"
          icon={CommandLineIcon}
          onClick={onOpenSwarm}
        />
        <SecondaryAction

          label="Open tasks"
          icon={CheckmarkCircle02Icon}
          onClick={onOpenTasks}
        />
        <SecondaryAction
          label="Open knowledge"
          icon={File01Icon}
          onClick={onOpenKnowledge}
        />
        <SecondaryAction
          label="Open logs"
          icon={ConsoleIcon}

          onClick={onOpenLogs}
        />
        {hasLatestSession ? (
          <SecondaryAction
            label="Open latest"
            icon={Chat01Icon}
            onClick={() => onOpenLatestSession(latestSession.key)}
          />
        ) : null}
      </div>
    </GlassCard>
  )
}

// ── Secondary action (smaller, monochrome) ─────────────────────

function SecondaryAction({
  label,
  icon,
  onClick,
  disabled,
}: {
  label: string
  icon: HugeIcon
  onClick: () => void
  disabled?: boolean
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="group inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold uppercase tracking-[0.05em] transition-all hover:scale-[1.015] hover:bg-[var(--theme-card)]/70 hover:text-[var(--theme-text)] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
      style={{
        borderColor: 'var(--theme-border)',
        color: 'var(--theme-muted)',
        background:
          'linear-gradient(135deg, color-mix(in srgb, var(--theme-card) 80%, transparent), transparent)',
      }}
    >
      <HugeiconsIcon
        icon={icon}
        size={14}
        strokeWidth={1.6}
        className="transition-colors group-hover:text-[var(--theme-accent)]"
      />
      <span>{label}</span>
    </button>
  )
}

// ── Quick Action ─────────────────────────────────────────────────

function QuickAction({
  label,
  icon,
  onClick,
  accentColor,
  disabled,
  badge,
}: {
  label: string
  icon: string
  onClick: () => void
  accentColor: string
  disabled?: boolean
  badge?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'relative overflow-hidden flex min-h-12 w-full items-center gap-3 rounded-xl border px-4 py-3 text-sm font-medium transition-all',
        'border-[var(--theme-border)] bg-[var(--theme-card)] text-left',
        disabled
          ? 'cursor-not-allowed opacity-60'
          : 'hover:border-[var(--theme-accent-border)] hover:scale-[1.01] active:scale-[0.99]',
      )}
    >
      <div
        className="flex size-7 shrink-0 items-center justify-center rounded-md text-sm"
        style={{ background: `${accentColor}18` }}
      >
        {icon}
      </div>
      <span
        className="min-w-0 flex-1 text-xs font-semibold"
        style={{ color: 'var(--theme-text)' }}
      >
        {label}
      </span>
      {badge ? (
        <span className="ml-auto shrink-0 rounded-full border border-amber-300 bg-amber-100 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-amber-700">
          {badge}
        </span>
      ) : null}
      <div
        className="absolute bottom-0 left-0 right-0 h-[2px]"
        style={{
          background: `linear-gradient(90deg, ${accentColor}, transparent)`,
        }}
      />
    </button>
  )
}

// ── Session Row (minimal) ────────────────────────────────────────

function SessionRow({
  session,
  maxTokens,
  onClick,
  palette,
}: {
  session: ClaudeSession
  maxTokens: number
  onClick: () => void
  palette: ReturnType<typeof readDashboardPalette>
}) {
  const tokens = (session.input_tokens ?? 0) + (session.output_tokens ?? 0)
  const msgs = session.message_count ?? 0
  const tools = session.tool_call_count ?? 0
  const barWidth = maxTokens > 0 ? Math.max(1, (tokens / maxTokens) * 100) : 0

  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full text-left px-4 py-2.5 rounded-lg hover:bg-[var(--theme-card2)] transition-colors group"
    >
      <div className="flex items-center gap-2 mb-1">
        <span className="text-[13px] font-medium text-ink truncate flex-1 group-hover:text-ink">
          {session.title || session.id}
        </span>
        <span className="text-[10px] tabular-nums text-muted shrink-0">
          {session.started_at ? timeAgo(session.started_at) : ''}
        </span>
      </div>
      <div className="mb-1.5 flex items-center gap-2 text-[10px] text-neutral-500">
        {session.model && (
          <span
            className="rounded px-1.5 py-0.5 font-mono text-[9px] font-medium"
            style={{
              background: alpha(palette.accent, 0.1),
              color: palette.accent,
            }}
          >
            {session.model}
          </span>
        )}
        <span>{msgs} msgs</span>
        {tools > 0 && <span>{tools} tools</span>}
        {tokens > 0 && <span>{formatNumber(tokens)} tok</span>}
      </div>
      <div className="h-[3px] rounded-full w-full bg-[var(--theme-border)] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{
            width: `${barWidth}%`,
            background: `linear-gradient(90deg, ${palette.accent}, ${palette.accentSecondary})`,
          }}
        />
      </div>
    </button>
  )
}

function WorkbenchHero({
  sessions,
  sessionsUnavailable,
  onContinueMainline,
  onNewChat,
  onOpenBlocks,
  onTodayAudit,
  isContinueMainlinePending,
}: {
  sessions: Array<SessionRowData>
  sessionsUnavailable: boolean
  onContinueMainline: () => void
  onNewChat: () => void
  onOpenBlocks: () => void
  onTodayAudit: () => void
  isContinueMainlinePending: boolean
}) {
  const activeCount = sessions.filter((session) =>
    /running|active|executing|thinking|pending|queued/i.test(
      `${session.status} ${session.kind}`,
    ),
  ).length
  const recentCount = sessions.filter((session) => {
    if (!session.updatedAt) return false
    return Date.now() - session.updatedAt < 1000 * 60 * 60 * 24
  }).length
  const lastTitle = sessions[0]?.title || '暂无最近任务'

  return (
    <section data-testid="dashboard-workbench-hero" className="relative overflow-hidden rounded-[1.5rem] border border-[var(--theme-border)] bg-[linear-gradient(135deg,color-mix(in_srgb,var(--theme-card)_92%,transparent),color-mix(in_srgb,var(--theme-accent)_10%,var(--theme-card2)))] p-5 shadow-[var(--theme-shadow-2)] md:p-6">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-16 -top-20 size-64 rounded-full opacity-60 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, color-mix(in srgb, var(--theme-accent) 34%, transparent), transparent 70%)',
        }}
      />
      <div className="relative z-10 grid gap-5 lg:grid-cols-[1.35fr_0.65fr] lg:items-end">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full border border-[var(--theme-accent-border)] bg-[var(--theme-accent-subtle)] px-3 py-1 text-xs font-semibold text-[var(--theme-accent)]">
            <span className="size-1.5 rounded-full bg-[var(--theme-success)]" />
            托管工作台 · 中文 Agent 入口
          </div>
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[var(--theme-text)] md:text-4xl">
              今天让 Hermes 帮你推进什么？
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-[var(--theme-muted)] md:text-base">
              从自然语言发起任务，把多智能体执行、任务看板、运行结果和系统健康收拢到一个工作台。
            </p>
          </div>
          <div className="grid gap-2 sm:grid-cols-2" aria-label="今日入口">
            <button
              type="button"
              onClick={onContinueMainline}
              disabled={isContinueMainlinePending}
              className="group rounded-2xl border border-[var(--theme-accent-border)] bg-[var(--theme-accent-subtle)] p-3 text-left transition hover:-translate-y-0.5 hover:bg-[color-mix(in_srgb,var(--theme-accent)_18%,var(--theme-card))] disabled:cursor-wait disabled:opacity-80"
            >
              <span className="flex items-center gap-2 text-sm font-semibold text-[var(--theme-text)]">
                {isContinueMainlinePending ? (
                  <span
                    aria-hidden="true"
                    className="inline-block size-3 rounded-full border-2 border-current border-r-transparent animate-spin"
                  />
                ) : null}
                {isContinueMainlinePending ? '正在打开主线…' : '继续上次主线'}
              </span>
              <span className="mt-1 block text-xs leading-5 text-[var(--theme-muted)]">
                {isContinueMainlinePending
                  ? '已开始切换到对话入口，正在准备上下文'
                  : '自动带入“托管 + 影响面扫描 + 自审计”'}
              </span>
            </button>
            <button
              type="button"
              onClick={onNewChat}
              className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--theme-accent-border)]"
            >
              <span className="text-sm font-semibold text-[var(--theme-text)]">
                新建托管任务
              </span>
              <span className="mt-1 block text-xs leading-5 text-[var(--theme-muted)]">
                打开空白输入框，直接说你想完成什么
              </span>
            </button>
            <button
              type="button"
              onClick={onOpenBlocks}
              className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--theme-accent-border)]"
            >
              <span className="text-sm font-semibold text-[var(--theme-text)]">
                查看阻塞与任务
              </span>
              <span className="mt-1 block text-xs leading-5 text-[var(--theme-muted)]">
                进入任务看板，优先处理卡点
              </span>
            </button>
            <button
              type="button"
              onClick={onTodayAudit}
              className="rounded-2xl border border-[var(--theme-border)] bg-[var(--theme-card)] p-3 text-left transition hover:-translate-y-0.5 hover:border-[var(--theme-accent-border)]"
            >
              <span className="text-sm font-semibold text-[var(--theme-text)]">
                今日自审计
              </span>
              <span className="mt-1 block text-xs leading-5 text-[var(--theme-muted)]">
                生成检查清单，发现还需改进的地方
              </span>
            </button>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-3 lg:grid-cols-1">
          <WorkbenchStat
            label="进行中"
            value={sessionsUnavailable ? '—' : String(activeCount)}
          />
          <WorkbenchStat
            label="24h 更新"
            value={sessionsUnavailable ? '—' : String(recentCount)}
          />
          <WorkbenchStat label="最近任务" value={lastTitle} compact />
        </div>
      </div>
    </section>
  )
}

function WorkbenchStat({
  label,
  value,
  compact,
}: {
  label: string
  value: string
  compact?: boolean
}) {
  return (
    <div className="rounded-2xl border border-[var(--theme-border)] bg-[color-mix(in_srgb,var(--theme-card)_86%,transparent)] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--theme-muted)]">
        {label}
      </div>
      <div
        className={cn(
          'mt-1 font-semibold text-[var(--theme-text)]',
          compact ? 'line-clamp-2 text-sm leading-5' : 'text-2xl tabular-nums',
        )}
      >
        {value}
      </div>
    </div>
  )
}

// ── Main Dashboard ───────────────────────────────────────────────

export function DashboardScreen() {
  const navigate = useNavigate()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const skillsAvailable = useFeatureAvailable('skills')
  const sessionsQuery = useQuery({
    // Use a dedicated query key — NOT chatQueryKeys.sessions — to avoid
    // cache collisions with the chat sidebar which fetches fewer sessions
    // and overwrites the dashboard's larger dataset.
    // Also use the workspace proxy (/api/sessions) rather than the server-side
    // listSessions() — the latter calls the gateway via CLAUDE_API which is
    // only available server-side and returns nothing when called from the client.
    // Do not gate this direct proof behind /api/gateway-status. That probe can
    // be stale/loading while /api/sessions already works, which made the
    // dashboard show a bogus “Enhanced API required” warning even though
    // sessions were healthy.
    queryKey: ['dashboard', 'sessions'],
    queryFn: async () => {
      const res = await fetch('/api/sessions?limit=200&offset=0')
      if (!res.ok) {
        throw new Error(`Sessions API returned HTTP ${res.status}`)
      }
      const data = await res.json()
      return normalizeDashboardSessionsPayload(data)
    },
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: 1,
  })

  const sessionsResult = sessionsQuery.data

  // Raw rows from the sessions endpoint. Used both for hero stats
  // (count/tokens) and for the SessionsIntelligenceCard below.
  const rawSessions = sessionsResult?.sessions ?? []
  const sessionsUnavailable = Boolean(sessionsResult?.unavailable)
  const sessionsUnavailableMessage =
    sessionsResult?.message ?? getUnavailableReason('sessions')

  // Adapter shape kept for the legacy fallbacks that still reference
  // ClaudeSession (HeroMetrics fallback path, etc.).
  const sessions = useMemo(
    () =>
      rawSessions.map((s) => ({
        id: (s.key ?? s.id) as string,
        started_at: s.startedAt ? (s.startedAt as number) / 1000 : undefined,
        message_count: (s.message_count as number | undefined) ?? 0,
        tool_call_count: (s.tool_call_count as number | undefined) ?? 0,
        input_tokens: (s.tokenCount as number | undefined) ?? 0,
        output_tokens: 0,
      })) as Array<ClaudeSession>,
    [rawSessions],
  )

  // Enriched rows for the Sessions Intelligence card. Keeps the rich
  // fields (`derivedTitle`, `kind`, `status`, `source`, `updatedAt`,
  // etc.) the legacy adapter dropped.
  const sessionRows: Array<SessionRowData> = useMemo(
    () =>
      [...rawSessions]
        .sort(
          (a, b) =>
            ((b.updatedAt as number | undefined) ??
              (b.startedAt as number | undefined) ??
              0) -
            ((a.updatedAt as number | undefined) ??
              (a.startedAt as number | undefined) ??
              0),
        )
        .slice(0, 12)
        .map((s) => ({
          key: String(s.key ?? s.id ?? ''),
          title:
            (s.derivedTitle as string | undefined) ||
            (s.title as string | undefined) ||
            (s.preview as string | undefined) ||
            String(s.key ?? ''),
          kind: String(s.kind ?? 'chat'),
          status: String(s.status ?? ''),
          source: (s.source as string | undefined) ?? null,
          model: (s.model as string | undefined) ?? null,
          messageCount:
            (s.messageCount as number | undefined) ??
            (s.message_count as number | undefined) ??
            0,
          toolCallCount:
            (s.toolCallCount as number | undefined) ??
            (s.tool_call_count as number | undefined) ??
            0,
          tokenCount:
            (s.tokenCount as number | undefined) ??
            (s.totalTokens as number | undefined) ??
            0,
          startedAt: (s.startedAt as number | undefined) ?? null,
          updatedAt: (s.updatedAt as number | undefined) ?? null,
        })),
    [rawSessions],
  )

  const stats = useMemo(() => {
    let totalMessages = 0,
      totalToolCalls = 0,
      totalTokens = 0
    for (const s of sessions) {
      totalMessages += s.message_count ?? 0
      totalToolCalls += s.tool_call_count ?? 0
      totalTokens += (s.input_tokens ?? 0) + (s.output_tokens ?? 0)
    }
    return {
      totalSessions: sessions.length,
      totalMessages,
      totalToolCalls,
      totalTokens,
    }
  }, [sessions])

  const recentSessions = useMemo(
    () =>
      [...sessions]
        .sort((a, b) => (b.started_at ?? 0) - (a.started_at ?? 0))
        .slice(0, 6),
    [sessions],
  )

  const maxTokens = useMemo(() => {
    let max = 0
    for (const s of recentSessions) {
      const t = (s.input_tokens ?? 0) + (s.output_tokens ?? 0)
      if (t > max) max = t
    }
    return max
  }, [recentSessions])

  // Skills count for the SkillsUsageCard sub-text. Cheap query, used
  // only for the "X of Y used" microcopy.
  const skillsCountQuery = useQuery({
    queryKey: ['dashboard', 'skills-count'],
    queryFn: async () => {
      const res = await fetch(
        '/api/skills?tab=installed&limit=200&summary=search',
      )
      if (!res.ok) return 0
      const data = (await res.json()) as {
        skills?: Array<unknown>
      }
      return data.skills?.length ?? 0
    },
    staleTime: 60_000,
    enabled: skillsAvailable,
  })
  const skillsInstalled = skillsCountQuery.data ?? 0

  // Per-user widget visibility + edit-mode state (localStorage backed).
  const layout = useDashboardLayout()

  // Period selector for analytics; persists across navigation via
  // localStorage so refreshes don't reset the operator's preference.
  const [period, setPeriod] = useState<AnalyticsPeriod>(() => {
    if (typeof window === 'undefined') return 30
    const stored = window.localStorage.getItem('dashboard.analyticsPeriod')
    const n = Number(stored)
    if (n === 7 || n === 14 || n === 30) return n
    return 30
  })
  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem('dashboard.analyticsPeriod', String(period))
    }
  }, [period])

  // Aggregate dashboard overview — surfaces the data the native
  // Hermes dashboard exposes (status, platforms, cron, achievements,
  // model info, analytics) in a single round trip with per-section
  // graceful fallbacks. Each card renders only when its slice resolves.
  const overviewQuery = useQuery<DashboardOverview>({
    queryKey: ['dashboard', 'overview', period],
    queryFn: async () => {
      // achievements=5 (instead of 3) gives the Achievements rail
      // card enough vertical mass to fill the gap below Top Models.
      const res = await fetch(
        `/api/dashboard/overview?days=${period}&achievements=5`,
      )
      if (!res.ok) throw new Error(`overview ${res.status}`)
      return (await res.json()) as DashboardOverview
    },
    staleTime: 5_000,
    refetchInterval: 30_000,
  })

  const missionsQuery = useQuery<Array<SwarmMissionDashboardSummary>>({
    queryKey: ['dashboard', 'swarm-missions'],
    queryFn: async () => {
      const res = await fetch('/api/swarm-missions?limit=20')
      if (!res.ok) throw new Error(`swarm missions ${res.status}`)
      const data = (await res.json()) as SwarmMissionListResponse
      return Array.isArray(data.missions) ? data.missions : []
    },
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: 1,
  })

  const knowledgeQuery = useQuery<KnowledgeDashboardResponse | null>({
    queryKey: ['dashboard', 'knowledge-list'],
    queryFn: async () => {
      const res = await fetch('/api/knowledge/list')
      if (!res.ok) throw new Error(`knowledge list ${res.status}`)
      return (await res.json()) as KnowledgeDashboardResponse
    },
    staleTime: 60_000,
    refetchInterval: 120_000,
    retry: 1,
  })

  const overview = overviewQuery.data ?? null

  const palette = useDashboardPalette()
  const desktopApi = useMemo(() => getHermesDesktopAPI(), [])

  const updateSettings = useSettingsStore((state) => state.updateSettings)
  const [isContinueMainlinePending, setIsContinueMainlinePending] =
    useState(false)
  const [isDark, setIsDark] = useState(() => {
    if (typeof document === 'undefined') return true
    const dt = document.documentElement.getAttribute('data-theme') || ''
    return !dt.endsWith('-light')
  })

  useEffect(() => {
    if (!isContinueMainlinePending) return
    if (pathname.startsWith('/chat')) {
      setIsContinueMainlinePending(false)
      return
    }
    const timeout = window.setTimeout(() => {
      setIsContinueMainlinePending(false)
    }, 10_000)
    return () => window.clearTimeout(timeout)
  }, [isContinueMainlinePending, pathname])

  const openNewChat = useCallback(
    (draft?: string) => {
      if (typeof window !== 'undefined') {
        const key = 'claude-draft-new'
        if (draft?.trim()) window.sessionStorage.setItem(key, draft.trim())
        else window.sessionStorage.removeItem(key)
      }
      void navigate({
        to: '/chat/$sessionKey',
        params: { sessionKey: 'new' },
      })
    },
    [navigate],
  )

  const continueMainline = useCallback(() => {
    setIsContinueMainlinePending(true)
    toast('正在打开主线对话，已带入影响面扫描提示…', {
      type: 'info',
      duration: 6000,
    })
    window.setTimeout(() => {
      openNewChat(
        '托管，继续当前项目的主线任务。先做影响面扫描，合理切片，完成后自审计并给我结论。',
      )
    }, 250)
  }, [openNewChat])

  const startTodayAudit = useCallback(() => {
    openNewChat(
      '托管，检查今天 Hermes Workspace 还有哪些卡点。先做影响面扫描，只做低风险修复，完成后自审计。',
    )
  }, [openNewChat])


  return (
    <div className="min-h-full">
      {/* Floating mobile nav: hamburger left, theme toggle right */}
      <div
        className="md:hidden fixed top-0 left-0 right-0 z-50 flex items-center justify-between px-2 h-12"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <button
          type="button"
          aria-label="打开导航菜单"
          onClick={openHamburgerMenu}
          className="flex items-center justify-center w-11 h-11 rounded-xl active:bg-white/10 transition-colors touch-manipulation"
        >
          <svg
            width="20"
            height="16"
            viewBox="0 0 20 16"
            fill="none"
            className="opacity-70"
            style={{ color: 'var(--color-ink, #111)' }}
          >
            <path
              d="M1 1.5H19M1 8H19M1 14.5H13"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </button>
        <button
          type="button"
          aria-label="切换主题"
          onClick={() => {
            const LIGHT_DARK_PAIRS: Record<string, string> = {
              'claude-nous': 'claude-nous-light',
              'claude-nous-light': 'claude-nous',
              'claude-official': 'claude-official-light',
              'claude-official-light': 'claude-official',
              'claude-classic': 'claude-classic-light',
              'claude-classic-light': 'claude-classic',
              'claude-slate': 'claude-slate-light',
              'claude-slate-light': 'claude-slate',
            }
            const cur =
              document.documentElement.getAttribute('data-theme') ||
              'claude-official'
            const nextDataTheme =
              LIGHT_DARK_PAIRS[cur] ||
              (isDark ? 'claude-official-light' : 'claude-official')
            import('@/lib/theme').then(({ setTheme }) => {
              setTheme(nextDataTheme as any)
            })
            const nextMode = nextDataTheme.endsWith('-light') ? 'light' : 'dark'
            applyTheme(nextMode)
            updateSettings({ theme: nextMode })
            setIsDark(nextMode === 'dark')
          }}
          className="flex items-center justify-center w-11 h-11 rounded-xl active:bg-white/10 transition-colors touch-manipulation"
          style={{ color: 'var(--theme-muted)' }}
        >
          <HugeiconsIcon
            icon={isDark ? Sun02Icon : Moon02Icon}
            size={20}
            strokeWidth={1.5}
          />
        </button>
      </div>
      <div className="px-4 pt-14 md:pt-4 py-4 md:px-8 md:py-6 lg:px-10 space-y-5 pb-28">
        <WorkbenchHero
          sessions={sessionRows}
          sessionsUnavailable={sessionsQuery.isError || sessionsUnavailable}
          onContinueMainline={continueMainline}
          onNewChat={() => openNewChat()}
          onOpenBlocks={() => navigate({ to: '/tasks' })}
          onTodayAudit={startTodayAudit}
          isContinueMainlinePending={isContinueMainlinePending}
        />
        {/* ── Header: brand lockup left, action cluster right.
           Iteration 010: dropped redundant "Dashboard" eyebrow (the
           page IS the dashboard); promoted "Hermes Workspace" to
           the primary heading at a larger weight. Logo bumped from
           36px → 44px and gets a soft accent glow + ring so the
           lockup commands the left side instead of feeling like
           filler before the action cluster. Kept anchored left
           (not centered) on purpose: ops dashboards put brand left
           + actions right because that's the spatial hierarchy
           operators expect (Linear, Vercel, Datadog all do this). */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-3">
            <span
              className="relative inline-flex shrink-0 items-center justify-center rounded-xl border"
              style={{
                width: 44,
                height: 44,
                borderColor:
                  'color-mix(in srgb, var(--theme-accent) 35%, var(--theme-border))',
                background:
                  'linear-gradient(135deg, color-mix(in srgb, var(--theme-accent) 14%, var(--theme-card)), var(--theme-card))',
                boxShadow:
                  '0 0 0 4px color-mix(in srgb, var(--theme-accent) 6%, transparent)',
              }}
            >
              <img
                src="/claude-avatar.webp"
                alt="Hermes Workspace logo"
                className="size-8 rounded-md"
                style={{ background: 'transparent' }}
              />
            </span>
            {/* Iter 011: dropped the 'Operator console · vX.Y.Z'
              eyebrow. The gateway version is already on the OpsStrip
              (♦ GATEWAY V0.12.0), so the eyebrow was duplicating it.
              Single bold lockup feels cleaner; vertical centering on
              the lockup matches the height of the action cluster on
              the right so they don't visually drift. */}
            <div className="flex flex-col justify-center">
              <h1
                className="text-2xl font-bold tracking-tight"
                style={{
                  color: 'var(--theme-text)',
                  letterSpacing: '-0.015em',
                  lineHeight: 1.1,
                }}
              >
                Hermes Workspace
              </h1>
            </div>
          </div>
          {/* Action row: hierarchy per Hermes Agent review.
           New Chat is primary (full button + accent), Terminal +
           Skills are secondary, Settings collapses to icon-only. */}
          <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:max-w-xl">
            <button
              type="button"
              onClick={() => openNewChat()}
              className="group relative inline-flex items-center gap-2 overflow-hidden rounded-lg px-3.5 py-2 text-sm font-semibold uppercase tracking-[0.05em] transition-all hover:scale-[1.02] active:scale-[0.99]"
              style={{
                background: `linear-gradient(135deg, ${palette.accent}, ${palette.accentSecondary})`,
                color: 'var(--theme-on-accent, white)',
                boxShadow: `0 6px 18px -8px ${palette.accent}aa, inset 0 1px 0 0 rgba(255,255,255,0.18)`,
              }}
            >
              <span
                aria-hidden
                className="pointer-events-none absolute inset-0 opacity-0 transition-opacity group-hover:opacity-100"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.15), transparent 60%)',
                }}
              />
              <HugeiconsIcon
                icon={BubbleChatAddIcon}
                size={16}
                strokeWidth={1.8}
              />
              <span>新建对话</span>
            </button>
            <SecondaryAction
              label="终端"
              icon={ConsoleIcon}
              onClick={() => navigate({ to: '/terminal' })}
            />
            <SecondaryAction
              label="技能"
              icon={PuzzleIcon}
              onClick={() => navigate({ to: '/skills' })}
              disabled={!skillsAvailable}
            />
            {/* Edit toggle: enters "layout edit mode" where each widget
              shows an X button and a banner appears for re-adding
              hidden widgets. Persisted to localStorage. */}
            <button
              type="button"
              aria-label={layout.editMode ? '完成布局编辑' : '编辑布局'}
              title={layout.editMode ? '完成布局编辑' : '编辑布局'}
              onClick={layout.toggleEdit}
              className="inline-flex size-9 items-center justify-center rounded-lg border transition-all hover:scale-[1.05] hover:bg-[var(--theme-card)]/70"
              style={{
                borderColor: layout.editMode
                  ? 'var(--theme-accent)'
                  : 'var(--theme-border)',
                background: layout.editMode
                  ? 'color-mix(in srgb, var(--theme-accent) 14%, transparent)'
                  : 'linear-gradient(135deg, color-mix(in srgb, var(--theme-card) 80%, transparent), transparent)',
                color: layout.editMode
                  ? 'var(--theme-accent)'
                  : 'var(--theme-muted)',
              }}
            >
              <HugeiconsIcon
                icon={layout.editMode ? CheckmarkCircle02Icon : Edit02Icon}
                size={15}
                strokeWidth={1.7}
              />
            </button>
            <button
              type="button"
              aria-label="设置"
              title="设置"
              onClick={() => navigate({ to: '/settings', search: {} })}
              className="inline-flex size-9 items-center justify-center rounded-lg border transition-all hover:scale-[1.05] hover:bg-[var(--theme-card)]/70 hover:text-[var(--theme-text)]"
              style={{
                borderColor: 'var(--theme-border)',
                color: 'var(--theme-muted)',
                background:
                  'linear-gradient(135deg, color-mix(in srgb, var(--theme-card) 80%, transparent), transparent)',
              }}
            >
              <HugeiconsIcon
                icon={Settings02Icon}
                size={15}
                strokeWidth={1.7}
              />
            </button>
          </div>
        </div>

        {/* ── Attention marquee ──
           Iteration 008: lifted *out* of the OpsStrip into its own
           dedicated row above it. Fixed Eric's 'feels cluttered'
           concern by giving the ticker its own visual chamber
           (warning gradient, separated border) so it doesn't blend
           into the gateway/version/cron line below it. */}
        {(overview?.incidents.length ?? 0) > 0 ? (
          <AttentionMarquee overview={overview ?? null} />
        ) : null}

        {/* ── Ops strip (gateway + version drift + platforms + cron pulse). ── */}
        <OpsStrip
          status={overview?.status ?? null}
          cron={overview?.cron ?? null}
          platforms={overview?.platforms ?? []}
        />

        <DesktopHealthCard palette={palette} />
        <TodayContextCard
          palette={palette}
          overview={overview ?? null}
          sessionRows={sessionRows}

          missions={missionsQuery.data ?? []}
          knowledge={knowledgeQuery.data ?? null}

          onOpenLatestSession={(sessionKey) =>
            void navigate({
              to: '/chat/$sessionKey',
              params: { sessionKey },
            })
          }
          onOpenSwarm={() => void navigate({ to: '/swarm' })}
          onOpenLogs={() => {
            void desktopApi?.bootstrap.openLogs()
          }}

          onOpenTasks={() => void navigate({ to: '/tasks' })}
          onOpenKnowledge={() => void navigate({ to: '/memory' })}

        />

        {/* ── Hero Metrics: 3 analytics tiles + Active Model KPI in slot 4 ── */}
        <HeroMetrics
          analytics={overview?.analytics ?? null}
          fallback={{
            sessions: stats.totalSessions,
            messages: stats.totalMessages,
            toolCalls: stats.totalToolCalls,
            tokens: stats.totalTokens,
          }}
          extraTile={
            <ActiveModelKpi
              modelInfo={overview?.modelInfo ?? null}
              analytics={overview?.analytics ?? null}
            />
          }
        />

        {/* ── Edit-mode banner (only renders when toggled). ── */}
        <EditModePanel layout={layout} />

        {/* ── Analytics chart (left) + Top models / Provider mix / Cache
           efficiency stacked on the right. The right-side stack now
           occupies the full vertical of the chart so we don't get the
           floating-card empty-space Eric flagged in iter 008. ── */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {layout.isVisible('analytics_chart') ? (
            <div className="lg:col-span-8">
              <WidgetShell id="analytics_chart" layout={layout}>
                <AnalyticsChartCard
                  analytics={overview?.analytics ?? null}
                  insights={overview?.insights ?? []}
                  period={period}
                  onPeriodChange={setPeriod}
                  loading={overviewQuery.isFetching}
                />
              </WidgetShell>
            </div>
          ) : null}
          {layout.isVisible('top_models') ||
          layout.isVisible('provider_mix') ||
          layout.isVisible('cache_efficiency') ||
          layout.isVisible('velocity') ||
          layout.isVisible('cost_ledger') ? (
            <div
              className={
                layout.isVisible('analytics_chart')
                  ? 'flex flex-col gap-3 lg:col-span-4'
                  : 'flex flex-col gap-3 lg:col-span-12'
              }
            >
              {layout.isVisible('top_models') ? (
                <WidgetShell id="top_models" layout={layout}>
                  <TopModelsCard analytics={overview?.analytics ?? null} />
                </WidgetShell>
              ) : null}
              {layout.isVisible('cache_efficiency') ? (
                <WidgetShell id="cache_efficiency" layout={layout}>
                  <CacheEfficiencyCard
                    analytics={overview?.analytics ?? null}
                  />
                </WidgetShell>
              ) : null}
              {layout.isVisible('provider_mix') ? (
                <WidgetShell id="provider_mix" layout={layout}>
                  <ProviderMixCard analytics={overview?.analytics ?? null} />
                </WidgetShell>
              ) : null}
              {layout.isVisible('velocity') ? (
                <WidgetShell id="velocity" layout={layout}>
                  <VelocityCard analytics={overview?.analytics ?? null} />
                </WidgetShell>
              ) : null}
              {layout.isVisible('cost_ledger') ? (
                <WidgetShell id="cost_ledger" layout={layout}>
                  <CostLedgerCard analytics={overview?.analytics ?? null} />
                </WidgetShell>
              ) : null}
            </div>
          ) : null}
        </div>

        {/* ── Primary content: Sessions Intelligence (replaces 14d Activity) + side rail ──
           Iteration 006 layout per Eric:
           - Attention now rides the OpsStrip marquee, not the rail.
           - Achievements moved up to sit beside Top Models would push the chart out
             of place; instead it now lives at the *top* of the side rail since the
             rail itself is right of the chart, which produces the same visual order.
           - Logs default off; still toggleable from edit mode for power users. */}
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* Iter 013 main column order: Operator Tip first (compact),
            then Sessions Intelligence (the bottom anchor that grows
            to fill the column to match the side rail height), then
            optional Logs Tail at the bottom for power users in edit
            mode. The column itself is `min-h-full flex` so the
            child Sessions card's `flex-1` actually expands. */}
          <div className="flex min-h-full flex-col gap-3 lg:col-span-8">
            {layout.isVisible('operator_tip') ? (
              <WidgetShell id="operator_tip" layout={layout}>
                <OperatorTipCard overview={overview ?? null} />
              </WidgetShell>
            ) : null}
            {layout.isVisible('sessions_intelligence') ? (
              <div className="flex min-h-0 flex-1 flex-col">
                <WidgetShell id="sessions_intelligence" layout={layout}>
                  {sessionsQuery.isError || sessionsUnavailable ? (
                    <UnavailableWidget
                      title="Recent Sessions"
                      description={
                        sessionsQuery.isError
                          ? getUnavailableReason('sessions')
                          : sessionsUnavailableMessage
                      }
                    />
                  ) : (
                    <SessionsIntelligenceCard sessions={sessionRows} />
                  )}
                </WidgetShell>
              </div>
            ) : null}
            {layout.isVisible('logs_tail') ? (
              <WidgetShell id="logs_tail" layout={layout}>
                <LogsTailCard logs={overview?.logs ?? null} />
              </WidgetShell>
            ) : null}
          </div>
          {/* Side rail. Achievements is now first (sits beside Top Models
            visually since the rail is right of the chart row + sessions),
            then Skills, then the rhythm card. Mix & rhythm is the unique
            chart in this column — keeping it.
            `min-h-full` + the trailing `flex-1` rhythm card together
            stretch the rail to match Sessions Intelligence height so
            we don't get the dangling gap Eric flagged in iter 007. */}
          <div className="flex min-h-full flex-col gap-3 lg:col-span-4">
            <WidgetShell id="achievements" layout={layout}>
              <AchievementsCard achievements={overview?.achievements ?? null} />
            </WidgetShell>
            <WidgetShell id="skills_usage" layout={layout}>
              <SkillsUsageCard
                usage={overview?.skillsUsage ?? null}
                installedCount={skillsInstalled}
                onOpen={() => navigate({ to: '/skills' })}
              />
            </WidgetShell>
            {/* `flex-1` here pushes the rhythm card to consume any
              remaining vertical space so the rail's bottom aligns
              with Sessions Intelligence. The card itself uses
              h-full + flex-1 to honor the stretch. */}
            <div className="flex min-h-0 flex-1 flex-col">
              <WidgetShell id="mix_rhythm" layout={layout}>
                <TokenMixHourCard
                  analytics={overview?.analytics ?? null}
                  sessions={sessionRows}
                />
              </WidgetShell>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
