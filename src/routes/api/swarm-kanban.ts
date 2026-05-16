import { execFile } from 'node:child_process'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { z } from 'zod'
import { createKanbanCard, getKanbanBackendMeta, listKanbanCards, updateKanbanCard } from '../../server/kanban-backend'
import { SWARM_CANONICAL_REPO } from '../../server/swarm-environment'


const AcceptanceCriteriaSchema = z.preprocess(
  (value) => {
    if (Array.isArray(value)) return value
    if (typeof value === 'string') {
      return value
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean)
    }
    return []
  },
  z.array(z.string().trim().min(1).max(5000)).default([]),
)

const CreateCardSchema = z.object({
  title: z.string().trim().min(1).max(200),
  spec: z.string().trim().max(5000).optional().default(''),
  acceptanceCriteria: AcceptanceCriteriaSchema,
  assignedWorker: z.string().trim().max(120).optional().nullable(),
  reviewer: z.string().trim().max(120).optional().nullable(),
  status: z.enum(['backlog', 'todo', 'ready', 'running', 'review', 'blocked', 'done']).optional().default('backlog'),
  missionId: z.string().trim().max(200).optional().nullable(),
  reportPath: z.string().trim().max(500).optional().nullable(),
  createdBy: z.string().trim().max(120).optional().default('aurora'),
  parents: z.array(z.string().trim().min(1).max(200)).optional().default([]),
  idempotencyKey: z.string().trim().max(500).optional().nullable(),
})

const UpdateCardSchema = CreateCardSchema.partial().extend({
  id: z.string().trim().min(1),
})

const execFileAsync = promisify(execFile)

const CollaborationFlowSchema = z.object({
  kind: z.literal('collaboration-flow'),
  title: z.string().trim().min(1).max(200).default('Hermes multi-agent collaboration run'),
  objective: z.string().trim().max(5000).optional().default('从 Hermes 唯一入口启动一次多 Agent 协作流。'),
  board: z.string().trim().min(1).max(80).optional().default('hermes-workspace'),
  workspace: z.string().trim().max(1000).optional().default(`dir:${SWARM_CANONICAL_REPO}`),
  idempotencyKey: z.string().trim().max(500).optional().nullable(),
  createdBy: z.string().trim().max(120).optional().default('hermes-workspace'),
  dryRun: z.boolean().optional().default(false),
})

const GreenlightCollaborationFlowSchema = z.object({
  kind: z.literal('greenlight-collaboration-flow'),
  board: z.string().trim().min(1).max(80).optional().default('hermes-workspace'),
  parentId: z.string().trim().regex(/^t_[a-f0-9]+$/),
  createdBy: z.string().trim().max(120).optional().default('swarm-ui'),
  dryRun: z.boolean().optional().default(false),
})

type HermesKanbanTask = {
  id: string
  title: string
  body?: string | null
  assignee?: string | null
  status?: string | null
  workspace_path?: string | null
  latest_summary?: string | null
  event_count?: number
  run_count?: number
  comment_count?: number
  latest_event?: HermesKanbanEvent | null
  latest_run?: HermesKanbanRun | null
}

type HermesKanbanEvent = {
  kind?: string
  payload?: unknown
  created_at?: number
  run_id?: number | null
}

type HermesKanbanRun = {
  id?: number
  status?: string
  outcome?: string | null
  summary?: string | null
  started_at?: number | null
  completed_at?: number | null
}

type HermesKanbanComment = {
  id?: number
  body?: string
  author?: string
  created_at?: number
}

type HermesKanbanBoard = {
  slug?: string
  db_path?: string
}

type HermesKanbanShow = {
  task?: HermesKanbanTask
  latest_summary?: string | null
  children?: Array<string>
  comments?: Array<HermesKanbanComment>
  events?: Array<HermesKanbanEvent>
  runs?: Array<HermesKanbanRun>
}

const HERMES_BIN_CANDIDATES = [
  process.env.HERMES_CLI_BIN,
  join(homedir(), '.hermes', 'hermes-agent', 'venv', 'bin', 'hermes'),
  join(homedir(), '.local', 'bin', 'hermes'),
  'hermes',
].filter((value): value is string => Boolean(value))

function resolveHermesBin(): string {
  return HERMES_BIN_CANDIDATES[0] ?? 'hermes'
}

async function runHermesKanbanJson(args: Array<string>): Promise<unknown> {
  const { stdout } = await execFileAsync(resolveHermesBin(), args, {
    cwd: SWARM_CANONICAL_REPO,
    timeout: 20_000,
    maxBuffer: 1024 * 1024,
  })
  const text = stdout.trim()
  return text ? JSON.parse(text) : null
}

async function ensureHermesBoard(board: string): Promise<void> {
  const boards = (await runHermesKanbanJson(['kanban', 'boards', 'list', '--json'])) as Array<{ slug?: string }>
  if (Array.isArray(boards) && boards.some((entry) => entry.slug === board)) return
  await execFileAsync(
    resolveHermesBin(),
    [
      'kanban',
      'boards',
      'create',
      board,
      '--name',
      'Hermes Workspace',
      '--description',
      'Hermes Workspace multi-agent collaboration board',
      '--icon',
      '🐝',
      '--color',
      '#f59e0b',
    ],
    { cwd: SWARM_CANONICAL_REPO, timeout: 20_000, maxBuffer: 1024 * 1024 },
  )
}

function sqlQuote(value: string): string {
  return `'${value.replaceAll("'", "''")}'`
}

async function resolveHermesBoardDbPath(board: string): Promise<string> {
  const boards = (await runHermesKanbanJson(['kanban', 'boards', 'list', '--json'])) as Array<HermesKanbanBoard>
  const match = Array.isArray(boards) ? boards.find((entry) => entry.slug === board) : undefined
  if (!match?.db_path) throw new Error(`Hermes Kanban board not found: ${board}`)
  return match.db_path
}

async function showHermesTask(board: string, taskId: string): Promise<HermesKanbanShow> {
  return (await runHermesKanbanJson(['kanban', '--board', board, 'show', taskId, '--json'])) as HermesKanbanShow
}

function summarizeHermesTaskView(view: HermesKanbanShow): HermesKanbanTask | null {
  if (!view.task) return null
  const events = view.events ?? []
  const runs = view.runs ?? []
  const comments = view.comments ?? []
  return {
    ...view.task,
    latest_summary: view.latest_summary ?? null,
    event_count: events.length,
    run_count: runs.length,
    comment_count: comments.length,
    latest_event: events.at(-1) ?? null,
    latest_run: runs.at(-1) ?? null,
  }
}

async function createHermesTask(input: {
  board: string
  title: string
  body: string
  assignee: string
  workspace: string
  idempotencyKey: string
  parent?: string
  triage?: boolean
}): Promise<HermesKanbanTask> {
  const args = [
    'kanban',
    '--board',
    input.board,
    'create',
    input.title,
    '--assignee',
    input.assignee,
    '--workspace',
    input.workspace,
    '--idempotency-key',
    input.idempotencyKey,
    '--body',
    input.body,
    '--created-by',
    'hermes-workspace',
    '--json',
  ]
  if (input.parent) args.push('--parent', input.parent)
  if (input.triage) args.push('--triage')
  return (await runHermesKanbanJson(args)) as HermesKanbanTask
}

async function createCollaborationFlow(input: z.infer<typeof CollaborationFlowSchema>) {
  const baseKey = input.idempotencyKey?.trim() || `hermes-collaboration-${new Date().toISOString().slice(0, 13)}`
  const childDefinitions = [
    {
      assignee: 'orchestrator',
      title: 'Impact scan and task routing',
      body: '做影响面扫描，确认真实入口、范围、风险、验收点，并决定是否继续派发 builder/reviewer/qa。',
    },
    {
      assignee: 'builder',
      title: 'Scoped implementation handoff',
      body: '只在明确 scope 内执行最小变更，写回 changed_files、verification 和 residual_risk。',
    },
    {
      assignee: 'reviewer',
      title: 'Independent review gate',
      body: '审查 builder 输出的 diff，给出 APPROVED / CHANGES_REQUESTED / BLOCKED verdict。',
    },
    {
      assignee: 'qa',
      title: 'Evidence verification gate',
      body: '验证真实页面、API、console/page error、截图或等价证据，不凭启动日志宣称完成。',
    },
  ]

  if (input.dryRun) {
    return {
      dryRun: true,
      board: input.board,
      parent: { id: `${baseKey}-parent`, title: input.title, assignee: 'orchestrator', status: 'triage' },
      children: childDefinitions.map((child, index) => ({
        id: `${baseKey}-child-${index + 1}`,
        title: child.title,
        assignee: child.assignee,
        status: 'triage',
      })),
    }
  }

  await ensureHermesBoard(input.board)
  const parent = await createHermesTask({
    board: input.board,
    title: input.title,
    body: [
      input.objective,
      '',
      'Collaboration contract: Hermes Workspace remains the only user-facing entry. Orchestrator decomposes; builder implements minimal diffs; reviewer gates code quality; qa verifies real evidence; final summary returns through orchestrator.',
      '',
      'Safety: this task is created in triage and does not auto-start workers by itself.',
    ].join('\n'),
    assignee: 'orchestrator',
    workspace: input.workspace,
    idempotencyKey: `${baseKey}:parent`,
    triage: true,
  })

  const children: Array<HermesKanbanTask> = []
  for (const [index, child] of childDefinitions.entries()) {
    children.push(
      await createHermesTask({
        board: input.board,
        title: child.title,
        body: [child.body, '', `Parent objective: ${input.objective}`].join('\n'),
        assignee: child.assignee,
        workspace: input.workspace,
        idempotencyKey: `${baseKey}:child:${index + 1}:${child.assignee}`,
        parent: parent.id,
        triage: true,
      }),
    )
  }

  return { dryRun: false, board: input.board, parent, children }
}

async function inspectCollaborationFlow(board: string, parentId: string) {
  const parentView = await showHermesTask(board, parentId)
  if (!parentView.task) throw new Error(`Parent task not found: ${parentId}`)
  const childIds = parentView.children ?? []
  const children = await Promise.all(
    childIds.map(async (childId) => summarizeHermesTaskView(await showHermesTask(board, childId))),
  )
  return {
    board,
    parent: summarizeHermesTaskView(parentView) ?? parentView.task,
    children: children.filter((task): task is HermesKanbanTask => Boolean(task)),
    checkedAt: Date.now(),
  }
}

async function greenlightCollaborationFlow(input: z.infer<typeof GreenlightCollaborationFlowSchema>) {
  const parentView = await showHermesTask(input.board, input.parentId)
  if (!parentView.task) throw new Error(`Parent task not found: ${input.parentId}`)
  const childIds = parentView.children ?? []
  const children = await Promise.all(childIds.map(async (childId) => (await showHermesTask(input.board, childId)).task))
  const presentChildren = children.filter((task): task is HermesKanbanTask => Boolean(task))
  const childTargetStatus = parentView.task.status === 'done' ? 'ready' : 'todo'
  const updates = [
    parentView.task.status === 'triage'
      ? { id: parentView.task.id, from: 'triage', to: 'ready' }
      : null,
    ...presentChildren.map((child) =>
      child.status === 'triage'
        ? { id: child.id, from: 'triage', to: childTargetStatus }
        : null,
    ),
  ].filter((update): update is { id: string; from: string; to: string } => Boolean(update))

  if (!input.dryRun && updates.length > 0) {
    const dbPath = await resolveHermesBoardDbPath(input.board)
    const nowSql = "strftime('%s','now')"
    const statements = updates.flatMap((update) => {
      const payload = JSON.stringify({
        from: update.from,
        to: update.to,
        board: input.board,
        parentId: input.parentId,
        createdBy: input.createdBy,
        source: 'hermes-workspace',
      })
      return [
        `UPDATE tasks SET status = ${sqlQuote(update.to)}, claim_lock = NULL, claim_expires = NULL WHERE id = ${sqlQuote(update.id)} AND status = ${sqlQuote(update.from)};`,
        `INSERT INTO task_events (task_id, kind, payload, created_at) VALUES (${sqlQuote(update.id)}, 'greenlighted', ${sqlQuote(payload)}, ${nowSql});`,
      ]
    })
    await execFileAsync(
      'sqlite3',
      [dbPath, ['BEGIN IMMEDIATE;', ...statements, 'COMMIT;'].join('\n')],
      { cwd: SWARM_CANONICAL_REPO, timeout: 20_000, maxBuffer: 1024 * 1024 },
    )
  }

  const refreshedParent = input.dryRun ? parentView.task : (await showHermesTask(input.board, input.parentId)).task
  const refreshedChildren = input.dryRun
    ? presentChildren
    : await Promise.all(childIds.map(async (childId) => (await showHermesTask(input.board, childId)).task))

  return {
    dryRun: input.dryRun,
    board: input.board,
    parent: refreshedParent ?? parentView.task,
    children: refreshedChildren.filter((task): task is HermesKanbanTask => Boolean(task)),
    updates,
    safety: 'parent triage -> ready; child triage -> todo unless parent is already done',
  }
}


export const Route = createFileRoute('/api/swarm-kanban')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        if (url.searchParams.get('kind') === 'collaboration-flow-status') {
          const parentId = url.searchParams.get('parentId') ?? ''
          const board = url.searchParams.get('board') ?? 'hermes-workspace'
          const parsed = GreenlightCollaborationFlowSchema.pick({ board: true, parentId: true }).safeParse({ board, parentId })
          if (!parsed.success) {
            return json({ ok: false, error: parsed.error.issues.map((issue) => issue.message).join('; ') }, { status: 400 })
          }
          try {
            const status = await inspectCollaborationFlow(parsed.data.board, parsed.data.parentId)
            return json({ ok: true, kind: 'collaboration-flow-status', status })
          } catch (error) {
            return json({ ok: false, error: error instanceof Error ? error.message : 'Failed to inspect Hermes collaboration flow' }, { status: 500 })
          }
        }
        return json({
          ok: true,
          cards: await listKanbanCards(),
          backend: getKanbanBackendMeta(),
        })
      },
      POST: async ({ request }) => {
        let body: unknown
        try {
          body = await request.json()
        } catch {
          return json({ ok: false, error: 'Invalid JSON' }, { status: 400 })
        }
        if (
          body &&
          typeof body === 'object' &&
          'kind' in body &&
          (body as { kind?: unknown }).kind === 'collaboration-flow'
        ) {
          const parsedFlow = CollaborationFlowSchema.safeParse(body)
          if (!parsedFlow.success) {
            return json({ ok: false, error: parsedFlow.error.issues.map((issue) => issue.message).join('; ') }, { status: 400 })
          }
          try {
            const flow = await createCollaborationFlow(parsedFlow.data)
            return json({ ok: true, kind: 'collaboration-flow', flow, createdAt: Date.now() })
          } catch (error) {
            return json({ ok: false, error: error instanceof Error ? error.message : 'Failed to create Hermes collaboration flow' }, { status: 500 })
          }
        }
        if (
          body &&
          typeof body === 'object' &&
          'kind' in body &&
          (body as { kind?: unknown }).kind === 'greenlight-collaboration-flow'
        ) {
          const parsedGreenlight = GreenlightCollaborationFlowSchema.safeParse(body)
          if (!parsedGreenlight.success) {
            return json({ ok: false, error: parsedGreenlight.error.issues.map((issue) => issue.message).join('; ') }, { status: 400 })
          }
          try {
            const greenlight = await greenlightCollaborationFlow(parsedGreenlight.data)
            return json({ ok: true, kind: 'greenlight-collaboration-flow', greenlight, createdAt: Date.now() })
          } catch (error) {
            return json({ ok: false, error: error instanceof Error ? error.message : 'Failed to greenlight Hermes collaboration flow' }, { status: 500 })
          }
        }

        const parsed = CreateCardSchema.safeParse(body)
        if (!parsed.success) {
          return json({ ok: false, error: parsed.error.issues.map((issue) => issue.message).join('; ') }, { status: 400 })
        }
        const data = parsed.data
        const card = await createKanbanCard({
          title: data.title,
          spec: data.spec,
          acceptanceCriteria: data.acceptanceCriteria,
          assignedWorker: data.assignedWorker,
          reviewer: data.reviewer,
          status: data.status,
          missionId: data.missionId,
          reportPath: data.reportPath,
          createdBy: data.createdBy,
          parents: data.parents,
          idempotencyKey: data.idempotencyKey,
        })
        return json({ ok: true, card, backend: getKanbanBackendMeta() })
      },
      PATCH: async ({ request }) => {
        let body: unknown
        try {
          body = await request.json()
        } catch {
          return json({ ok: false, error: 'Invalid JSON' }, { status: 400 })
        }
        const parsed = UpdateCardSchema.safeParse(body)
        if (!parsed.success) {
          return json({ ok: false, error: parsed.error.issues.map((issue) => issue.message).join('; ') }, { status: 400 })
        }
        const { id, ...updates } = parsed.data
        const card = await updateKanbanCard(id, updates)
        if (!card) return json({ ok: false, error: 'Card not found' }, { status: 404 })
        return json({ ok: true, card, backend: getKanbanBackendMeta() })
      },
    },
  },
})
