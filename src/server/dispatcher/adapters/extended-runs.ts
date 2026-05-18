import fs from 'node:fs/promises'
import path from 'node:path'

import type {
  DispatcherMissionEvidence,
  DispatcherMissionRun,
} from '../../dispatcher-missions'

export type DispatcherExtendedRunsInput = {
  missionId: string
  objective: string
  projectId: string
  projectName: string
  projectPath: string
  url?: string
}

export type DispatcherExtendedRunsResult = {
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
}

function nowIso(): string {
  return new Date().toISOString()
}

function clip(value: string, max = 1200): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function safeUrl(value: string | undefined): string {
  if (!value) return ''
  try {
    const parsed = new URL(value)
    if (!['http:', 'https:'].includes(parsed.protocol)) return ''
    return parsed.toString()
  } catch {
    return ''
  }
}

async function resolveProjectPath(projectPath: string): Promise<string> {
  try {
    return await fs.realpath(projectPath)
  } catch {
    return projectPath
  }
}

export async function createDispatcherExtendedRuns(
  input: DispatcherExtendedRunsInput,
): Promise<DispatcherExtendedRunsResult> {
  const checkedAt = nowIso()
  const url = safeUrl(input.url)
  const resolvedPath = await resolveProjectPath(input.projectPath)
  const browserSummary = url
    ? `Browser adapter ready to verify ${url}. Submitting forms, purchases, deletes, permission changes, MFA/CAPTCHA handling, or credential access requires visible user approval.`
    : 'Browser adapter registered. Provide a URL or visible authorized browser context before navigation/screenshot; no submit/delete/purchase/permission action may run without confirmation.'
  const finderSummary = `Finder adapter resolved project directory: ${resolvedPath}. Reveal/open is allowed; move/delete remains approval-gated.`
  const memorySummary = `Memory adapter query draft: project=${input.projectName}; objective=${clip(input.objective, 400)}. Durable lessons still go through Engram protocol.`
  const traeSummary = `Trae CN handoff draft prepared for mission ${input.missionId}; send only after reviewing evidence and confirming no secrets are included.`

  const runs: Array<DispatcherMissionRun> = [
    {
      id: `${input.missionId}-browser-boundary`,
      adapterId: 'browser',
      label: 'Browser / Chrome',
      status: url ? 'queued' : 'blocked',
      task: url ? `验证页面 ${url}` : '等待 URL 或授权浏览器上下文',
      rationale: '浏览器自动化必须遵守授权登录态复用边界。',
      evidence: browserSummary,
      updatedAt: checkedAt,
    },
    {
      id: `${input.missionId}-finder-reveal`,
      adapterId: 'finder',
      label: 'Finder / Files',
      status: 'done',
      task: '解析项目目录定位信息',
      rationale: 'Finder MVP 只定位/打开，不移动或删除。',
      evidence: finderSummary,
      startedAt: checkedAt,
      finishedAt: checkedAt,
      updatedAt: checkedAt,
    },
    {
      id: `${input.missionId}-memory-query`,
      adapterId: 'memory',
      label: 'Memory',
      status: 'done',
      task: '生成记忆检索摘要',
      rationale: 'M6 先形成 secret-safe memory query，实际 Engram 保存仍由 Codex 协议执行。',
      evidence: memorySummary,
      startedAt: checkedAt,
      finishedAt: checkedAt,
      updatedAt: checkedAt,
    },
    {
      id: `${input.missionId}-trae-handoff`,
      adapterId: 'trae-cn',
      label: 'Trae CN',
      status: 'queued',
      task: '准备 Trae CN handoff draft',
      rationale: '外部发送必须先经过 secret-safe review 和用户确认。',
      evidence: traeSummary,
      updatedAt: checkedAt,
    },
  ]

  const evidence: Array<DispatcherMissionEvidence> = [
    {
      id: `${input.missionId}-browser-boundary-evidence`,
      kind: 'browser',
      title: 'Browser authorization boundary',
      summary: browserSummary,
      uri: url || undefined,
      createdAt: checkedAt,
      metadata: { adapterId: 'browser', secretSafe: true },
    },
    {
      id: `${input.missionId}-finder-reveal-evidence`,
      kind: 'file',
      title: 'Finder project location',
      summary: finderSummary,
      uri: resolvedPath,
      createdAt: checkedAt,
      metadata: { adapterId: 'finder', secretSafe: true, basename: path.basename(resolvedPath) },
    },
    {
      id: `${input.missionId}-memory-query-evidence`,
      kind: 'memory',
      title: 'Memory query draft',
      summary: memorySummary,
      createdAt: checkedAt,
      metadata: { adapterId: 'memory', projectId: input.projectId, secretSafe: true },
    },
    {
      id: `${input.missionId}-trae-handoff-evidence`,
      kind: 'decision',
      title: 'Trae CN handoff draft',
      summary: traeSummary,
      createdAt: checkedAt,
      metadata: { adapterId: 'trae-cn', projectId: input.projectId, secretSafe: true },
    },
  ]

  return { runs, evidence }
}
