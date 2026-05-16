import { useCallback, useEffect, useMemo, useState } from 'react'

const STORAGE_KEY = 'dashboard.layout.v1'

/**
 * Catalog of hideable widgets. The order here is also the *default
 * display order* on the side rail / main column, so adding a new
 * widget = adding it here in the right position.
 *
 * `column` distinguishes main column from side rail so the edit panel
 * can group them sensibly in the picker UI.
 */
export type WidgetId =
  | 'analytics_chart'
  | 'top_models'
  | 'provider_mix'
  | 'cache_efficiency'
  | 'velocity'
  | 'cost_ledger'
  | 'sessions_intelligence'
  | 'logs_tail'
  | 'operator_tip'
  | 'skills_usage'
  | 'achievements'
  | 'mix_rhythm'

export type WidgetMeta = {
  id: WidgetId
  label: string
  description: string
  column: 'main' | 'rail'
  /** Defaults to true; widgets opt-in to being hideable explicitly so
   *  we can keep "Attention" mandatory if we want, etc. */
  hideable: boolean
}

export const WIDGET_CATALOG: ReadonlyArray<WidgetMeta> = [
  {
    id: 'analytics_chart',
    label: '用量趋势',
    description: 'Token、会话、调用趋势和周期切换。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'top_models',
    label: '模型排行',
    description: '分析窗口内各模型的路由占比。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'provider_mix',
    label: 'Provider 分布',
    description:
      '按 Provider 家族展示 Token 占比（anthropic / openai / local 等）。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'cache_efficiency',
    label: '缓存效率',
    description: '缓存命中率和每日趋势，越高通常越省。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'velocity',
    label: '推进速度',
    description: '日均会话、环比变化和趋势线。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'cost_ledger',
    label: '费用账本',
    description: '按模型拆分付费 Provider 与订阅/本地成本。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'sessions_intelligence',
    label: '会话洞察',
    description: '最近会话、Token、工具和状态标签。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'logs_tail',
    label: '实时日志',
    description: 'Gateway 日志尾部流；排障时再打开。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'operator_tip',
    label: '操作建议',
    description: '根据缓存、自动任务、运行状态给出上下文建议。',
    column: 'main',
    hideable: true,
  },
  {
    id: 'skills_usage',
    label: '技能用量',
    description: 'Top-5 技能使用柱状图。',
    column: 'rail',
    hideable: true,
  },
  {
    id: 'achievements',
    label: '成就',
    description: '最近解锁和进度。',
    column: 'rail',
    hideable: true,
  },
  {
    id: 'mix_rhythm',
    label: '结构与节奏',
    description: 'Token 结构和小时级活动节奏。',
    column: 'rail',
    hideable: true,
  },
]

type StoredLayout = {
  hidden: Array<WidgetId>
}

/**
 * Iteration 014 defaults:
 * - Logs Tail off (triage tool, not a default).
 * - Provider Mix off (Eric kept Cache only).
 * - Velocity, Cost Ledger off (live in the menu so the picker
 *   actually has interesting opt-in widgets).
 * - Operator Tip off too — Eric's call after iter 013, the bottom-
 *   of-column gap is better solved by Sessions Intelligence's
 *   flex-1 stretch than by an additional card. Tip stays available
 *   in the edit menu for users who want a contextual nudge.
 * Attention is no longer a widget id at all (it moved into OpsStrip).
 */
const DEFAULT_HIDDEN: ReadonlyArray<WidgetId> = [
  'logs_tail',
  'provider_mix',
  'velocity',
  'cost_ledger',
  'operator_tip',
]

/**
 * Storage schema marker. We bumped from v1 → v2 when iteration 006
 * removed the `attention` widget id and made `logs_tail` default-off,
 * so existing localStorage entries with `attention` get migrated
 * cleanly instead of silently re-hiding stale ids.
 */
const STORAGE_VERSION = 4

function readLayout(): StoredLayout {
  if (typeof window === 'undefined') {
    return { hidden: [...DEFAULT_HIDDEN] }
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return { hidden: [...DEFAULT_HIDDEN] }
    const parsed = JSON.parse(raw) as StoredLayout & {
      version?: number
    }
    const valid = new Set<WidgetId>(WIDGET_CATALOG.map((w) => w.id))
    const incoming = Array.isArray(parsed.hidden) ? parsed.hidden : []
    const filtered = incoming.filter((id): id is WidgetId =>
      valid.has(id as WidgetId),
    )
    // Schema migration: when we introduce new widgets that should be
    // off-by-default, bump STORAGE_VERSION and union the prior user
    // hides with the new defaults so existing installs don't suddenly
    // sprout widgets they never asked for. Returning users keep every
    // explicit hide they had, plus the newly default-hidden widgets
    // become hidden until they opt in via the edit menu.
    const storedVersion = parsed.version ?? 0
    if (storedVersion < STORAGE_VERSION) {
      const merged = new Set<WidgetId>(filtered)
      for (const id of DEFAULT_HIDDEN) merged.add(id)
      return { hidden: Array.from(merged) }
    }
    return { hidden: filtered }
  } catch {
    return { hidden: [...DEFAULT_HIDDEN] }
  }
}

function writeLayout(layout: StoredLayout) {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...layout, version: STORAGE_VERSION }),
    )
  } catch {
    /* quota / disabled storage — non-fatal */
  }
}

/**
 * Dashboard widget layout hook. Owns:
 * - which widgets are hidden (persisted to localStorage)
 * - whether the dashboard is in edit mode
 *
 * Returns helpers for individual widgets to ask "am I visible?" and
 * for the edit panel to flip widgets on/off.
 *
 * Kept as a hook (not a React Context) because the dashboard tree is
 * shallow enough that prop-drilling the result one level is cleaner
 * than threading a provider — and prop-drilling makes it obvious
 * which widgets actually consume the layout.
 */
export function useDashboardLayout() {
  const [editMode, setEditMode] = useState(false)
  const [hidden, setHidden] = useState<Set<WidgetId>>(
    () => new Set(readLayout().hidden),
  )

  // Persist on every change. Cheap; ~1KB max.
  useEffect(() => {
    writeLayout({ hidden: Array.from(hidden) })
  }, [hidden])

  const toggleEdit = useCallback(() => setEditMode((v) => !v), [])

  const hide = useCallback((id: WidgetId) => {
    setHidden((prev) => {
      if (prev.has(id)) return prev
      const next = new Set(prev)
      next.add(id)
      return next
    })
  }, [])

  const show = useCallback((id: WidgetId) => {
    setHidden((prev) => {
      if (!prev.has(id)) return prev
      const next = new Set(prev)
      next.delete(id)
      return next
    })
  }, [])

  // Reset returns to the iteration-006 defaults rather than "show
  // literally everything" so first-time users hitting Reset don't
  // suddenly see Logs they never asked for.
  const reset = useCallback(() => setHidden(new Set(DEFAULT_HIDDEN)), [])

  const isVisible = useCallback((id: WidgetId) => !hidden.has(id), [hidden])

  const counts = useMemo(() => {
    const total = WIDGET_CATALOG.length
    return {
      total,
      visible: total - hidden.size,
      hidden: hidden.size,
    }
  }, [hidden])

  return {
    editMode,
    toggleEdit,
    setEditMode,
    hidden,
    hide,
    show,
    reset,
    isVisible,
    counts,
  }
}

export type DashboardLayout = ReturnType<typeof useDashboardLayout>
