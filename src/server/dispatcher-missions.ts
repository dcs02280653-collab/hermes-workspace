import fs from 'node:fs/promises'
import path from 'node:path'

import { dispatcherMissionDir, dispatcherMissionsDir } from './dispatcher-state'

export type DispatcherMissionStatus =
  | 'draft'
  | 'dispatching'
  | 'running'
  | 'blocked'
  | 'done'
  | 'failed'
  | 'paused'
  | 'cancelled'

export type DispatcherMissionEvent = {
  id: string
  at: string
  type: 'received' | 'dispatch_mode' | 'assignment' | 'poll' | 'note'
  title: string
  detail: string
  data?: Record<string, unknown>
}

export type DispatcherMissionRunStatus =
  | 'queued'
  | 'assigned'
  | 'accepted'
  | 'running'
  | 'blocked'
  | 'done'
  | 'failed'
  | 'cancelled'

export type DispatcherMissionRun = {
  id: string
  adapterId: string
  label: string
  status: DispatcherMissionRunStatus
  task: string
  rationale?: string
  evidence?: string
  startedAt?: string
  finishedAt?: string
  updatedAt: string
}

export type DispatcherMissionEvidence = {
  id: string
  kind:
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
  title: string
  summary: string
  uri?: string
  createdAt: string
  metadata?: Record<string, unknown>
}

export type DispatcherMissionSummary = {
  id: string
  projectId: string
  projectName: string
  projectPath: string
  title: string
  objective: string
  status: DispatcherMissionStatus
  mode?: string
  missionId?: string
  currentRound: number
  createdAt: string
  updatedAt: string
  result?: string
  error?: string
  plan: Array<string>
  agentCount: number
  runCount: number
  evidenceCount: number
}

export type DispatcherMissionRecord = {
  summary: DispatcherMissionSummary
  events: Array<DispatcherMissionEvent>
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
}

export type DispatcherMissionSnapshot = {
  summary: DispatcherMissionSummary
  events?: Array<DispatcherMissionEvent>
  runs?: Array<DispatcherMissionRun>
  evidence?: Array<DispatcherMissionEvidence>
}

type MissionIndexFile = {
  version: 1
  missions: Array<DispatcherMissionSummary>
}

const INDEX_FILE = 'index.json'
const SUMMARY_FILE = 'summary.json'
const SUMMARY_MD_FILE = 'SUMMARY.md'
const EVENTS_FILE = 'events.jsonl'
const RUNS_FILE = 'runs.json'
const EVIDENCE_FILE = 'evidence.json'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function sanitizeId(id: string): string {
  return id.replace(/[^a-zA-Z0-9._-]/g, '_')
}

function ensureIso(value: string | undefined): string {
  if (!value) return new Date().toISOString()
  const parsed = Date.parse(value)
  return Number.isFinite(parsed) ? new Date(parsed).toISOString() : new Date().toISOString()
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function missionDir(missionId: string): string {
  return dispatcherMissionDir(sanitizeId(missionId))
}

async function ensureDir(filePath: string): Promise<void> {
  await fs.mkdir(path.dirname(filePath), { recursive: true })
}

async function writeJsonAtomic(filePath: string, data: unknown): Promise<void> {
  await ensureDir(filePath)
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  await fs.writeFile(tmp, JSON.stringify(data, null, 2) + '\n', 'utf-8')
  await fs.rename(tmp, filePath)
}

async function readJsonFile<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

async function readJsonlFile<T extends { id: string }>(filePath: string): Promise<Array<T>> {
  try {
    const raw = await fs.readFile(filePath, 'utf-8')
    return raw
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .flatMap((line) => {
        try {
          return [JSON.parse(line) as T]
        } catch {
          return []
        }
      })
  } catch {
    return []
  }
}

async function writeJsonlAtomic<T extends { id: string }>(
  filePath: string,
  entries: Array<T>,
): Promise<void> {
  await ensureDir(filePath)
  const deduped = Array.from(new Map(entries.map((entry) => [entry.id, entry])).values())
  const lines =
    deduped.length > 0
      ? `${deduped.map((entry) => JSON.stringify(entry)).join('\n')}\n`
      : ''
  const tmp = `${filePath}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`
  await fs.writeFile(tmp, lines, 'utf-8')
  await fs.rename(tmp, filePath)
}

function buildSummaryMarkdown(summary: DispatcherMissionSummary): string {
  return [
    `# Mission ${summary.id}`,
    '',
    `- Title: ${summary.title}`,
    `- Project: ${summary.projectName}`,
    `- Objective: ${summary.objective}`,
    `- Status: ${summary.status}`,
    `- Mode: ${summary.mode || 'dispatch'}`,
    `- Current round: ${summary.currentRound}`,
    `- Created at: ${summary.createdAt}`,
    `- Updated at: ${summary.updatedAt}`,
    summary.result ? `- Result: ${summary.result}` : null,
    summary.error ? `- Error: ${summary.error}` : null,
    '',
    '## Plan',
    ...summary.plan.map((item) => `- ${item}`),
    '',
    `- Agent count: ${summary.agentCount}`,
    `- Run count: ${summary.runCount}`,
    `- Evidence count: ${summary.evidenceCount}`,
  ]
    .filter((line): line is string => line !== null)
    .join('\n')
    .trimEnd() + '\n'
}

async function readIndex(): Promise<MissionIndexFile> {
  return readJsonFile<MissionIndexFile>(path.join(dispatcherMissionsDir(), INDEX_FILE), {
    version: 1,
    missions: [],
  })
}

async function writeIndex(missions: Array<DispatcherMissionSummary>): Promise<void> {
  await writeJsonAtomic(path.join(dispatcherMissionsDir(), INDEX_FILE), {
    version: 1,
    missions: missions.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  } satisfies MissionIndexFile)
}

function normalizeSummary(input: DispatcherMissionSummary): DispatcherMissionSummary {
  return {
    ...deepClone(input),
    createdAt: ensureIso(input.createdAt),
    updatedAt: ensureIso(input.updatedAt),
    plan: Array.isArray(input.plan) ? [...input.plan] : [],
    currentRound: Number.isFinite(input.currentRound) ? input.currentRound : 1,
    agentCount: Number.isFinite(input.agentCount) ? input.agentCount : 0,
    runCount: Number.isFinite(input.runCount) ? input.runCount : 0,
    evidenceCount: Number.isFinite(input.evidenceCount) ? input.evidenceCount : 0,
  }
}

function sortSummaries(missions: Array<DispatcherMissionSummary>): Array<DispatcherMissionSummary> {
  return missions
    .slice()
    .sort((a, b) => {
      if (a.status === 'running' && b.status !== 'running') return -1
      if (a.status !== 'running' && b.status === 'running') return 1
      return b.updatedAt.localeCompare(a.updatedAt)
    })
}

export async function listDispatcherMissionSummaries(limit = 20): Promise<Array<DispatcherMissionSummary>> {
  const index = await readIndex()
  return sortSummaries(index.missions).slice(0, Math.max(1, Math.min(100, limit)))
}

export async function readDispatcherMissionRecord(missionId: string): Promise<DispatcherMissionRecord | null> {
  const dir = missionDir(missionId)
  const summaryPath = path.join(dir, SUMMARY_FILE)
  try {
    const rawSummary = await readJsonFile<DispatcherMissionSummary | null>(summaryPath, null)
    if (!rawSummary) return null
    const summary = normalizeSummary(rawSummary)
    const events = await readJsonlFile<DispatcherMissionEvent>(path.join(dir, EVENTS_FILE))
    const runs = await readJsonFile<Array<DispatcherMissionRun>>(path.join(dir, RUNS_FILE), [])
    const evidence = await readJsonFile<Array<DispatcherMissionEvidence>>(path.join(dir, EVIDENCE_FILE), [])
    return { summary, events, runs, evidence }
  } catch {
    return null
  }
}

export async function readDispatcherMissionSummary(missionId: string): Promise<DispatcherMissionSummary | null> {
  const record = await readDispatcherMissionRecord(missionId)
  return record?.summary ?? null
}


function mergeEvents(
  existing: Array<DispatcherMissionEvent>,
  incoming: Array<DispatcherMissionEvent>,
): Array<DispatcherMissionEvent> {
  const map = new Map(existing.map((event) => [event.id, event]))
  for (const event of incoming) {
    map.set(event.id, { ...event, at: ensureIso(event.at) })
  }
  return Array.from(map.values()).sort((a, b) => a.at.localeCompare(b.at))
}

function mergeRuns(existing: Array<DispatcherMissionRun>, incoming: Array<DispatcherMissionRun>): Array<DispatcherMissionRun> {
  const map = new Map(existing.map((run) => [run.id, run]))
  for (const run of incoming) {
    map.set(run.id, {
      ...run,
      updatedAt: ensureIso(run.updatedAt),
      startedAt: run.startedAt ? ensureIso(run.startedAt) : undefined,
      finishedAt: run.finishedAt ? ensureIso(run.finishedAt) : undefined,
    })
  }
  return Array.from(map.values())
}

function mergeEvidence(existing: Array<DispatcherMissionEvidence>, incoming: Array<DispatcherMissionEvidence>): Array<DispatcherMissionEvidence> {
  const map = new Map(existing.map((entry) => [entry.id, entry]))
  for (const item of incoming) {
    map.set(item.id, {
      ...item,
      createdAt: ensureIso(item.createdAt),
    })
  }
  return Array.from(map.values())
}

function hasUnresolvedReviewObjection(
  runs: Array<DispatcherMissionRun>,
): boolean {
  return runs.some((run) => {
    if (run.status !== 'blocked') return false
    const owner = `${run.adapterId} ${run.label}`.toLowerCase()
    const task = `${run.id} ${run.task} ${run.rationale ?? ''}`.toLowerCase()
    return (
      (owner.includes('review') || owner.includes('qa')) &&
      task.includes('objection')
    )
  })
}

export async function persistDispatcherMissionSnapshot(snapshot: DispatcherMissionSnapshot): Promise<DispatcherMissionRecord> {
  const summary = normalizeSummary(snapshot.summary)
  const dir = missionDir(summary.id)
  const summaryPath = path.join(dir, SUMMARY_FILE)
  const markdownPath = path.join(dir, SUMMARY_MD_FILE)
  const eventsPath = path.join(dir, EVENTS_FILE)
  const runsPath = path.join(dir, RUNS_FILE)
  const evidencePath = path.join(dir, EVIDENCE_FILE)

  const existing = (await readDispatcherMissionRecord(summary.id)) ?? {
    summary,
    events: [],
    runs: [],
    evidence: [],
  }

  const incomingEvents = Array.isArray(snapshot.events)
    ? snapshot.events.map((event) => ({ ...event, at: ensureIso(event.at) }))
    : []
  const nextEvents = mergeEvents(existing.events, incomingEvents)
  const nextRuns = Array.isArray(snapshot.runs) ? mergeRuns(existing.runs, snapshot.runs) : existing.runs
  const nextEvidence = Array.isArray(snapshot.evidence) ? mergeEvidence(existing.evidence, snapshot.evidence) : existing.evidence

  const nextSummary: DispatcherMissionSummary = {
    ...summary,
    status:
      summary.status === 'done' && hasUnresolvedReviewObjection(nextRuns)
        ? 'blocked'
        : summary.status,
    agentCount: nextSummaryAgentCount(snapshot, existing, nextRuns),
    runCount: nextRuns.length,
    evidenceCount: nextEvidence.length,
    updatedAt: ensureIso(summary.updatedAt),
  }

  await writeJsonAtomic(summaryPath, nextSummary)
  await fs.writeFile(markdownPath, buildSummaryMarkdown(nextSummary), 'utf-8')
  await writeJsonlAtomic(eventsPath, nextEvents)
  await writeJsonAtomic(runsPath, nextRuns)
  await writeJsonAtomic(evidencePath, nextEvidence)

  const index = await readIndex()
  const filtered = index.missions.filter((item) => item.id !== nextSummary.id)
  filtered.push(nextSummary)
  await writeIndex(filtered)

  return {
    summary: nextSummary,
    events: nextEvents,
    runs: nextRuns,
    evidence: nextEvidence,
  }
}

function nextSummaryAgentCount(
  snapshot: DispatcherMissionSnapshot,
  existing: DispatcherMissionRecord,
  runs: Array<DispatcherMissionRun>,
): number {
  if (runs.length > 0) return runs.length
  if (Number.isFinite(snapshot.summary.agentCount) && snapshot.summary.agentCount > 0) {
    return snapshot.summary.agentCount
  }
  if (snapshot.events?.length) {
    const eventAgents = new Set(
      snapshot.events.flatMap((event) => {
        const workerId = readString(event.data?.workerId)
        return workerId ? [workerId] : []
      }),
    )
    if (eventAgents.size > 0) return eventAgents.size
  }
  return existing.summary.agentCount
}

export async function removeDispatcherMission(missionId: string): Promise<void> {
  const index = await readIndex()
  const next = index.missions.filter((item) => item.id !== missionId)
  await writeIndex(next)
}
