import { execFile } from 'node:child_process'
import fs from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'

import type {
  DispatcherMissionEvidence,
  DispatcherMissionRun,
} from '../../dispatcher-missions'

const execFileAsync = promisify(execFile)

export type DispatcherMvpRunsInput = {
  missionId: string
  objective: string
  projectId: string
  projectName: string
  projectPath: string
}

export type DispatcherMvpRunsResult = {
  runs: Array<DispatcherMissionRun>
  evidence: Array<DispatcherMissionEvidence>
}

function nowIso(): string {
  return new Date().toISOString()
}

function clip(value: string, max = 1200): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

async function exists(target: string): Promise<boolean> {
  try {
    await fs.access(target)
    return true
  } catch {
    return false
  }
}

function codexGoalDraft(input: DispatcherMvpRunsInput): string {
  return [
    `codex --full-auto -C ${JSON.stringify(input.projectPath)} "/goal ${input.objective}"`,
    '',
    'Boundary: draft only. Do not change ~/.codex/config.toml; Codex keeps its existing LinkAI proxy configuration.',
  ].join('\n')
}

export async function createDispatcherMvpRuns(
  input: DispatcherMvpRunsInput,
): Promise<DispatcherMvpRunsResult> {
  const checkedAt = nowIso()
  const codexDraft = codexGoalDraft(input)
  const runs: Array<DispatcherMissionRun> = [
    {
      id: `${input.missionId}-codex-goal-runner`,
      adapterId: 'codex',
      label: 'Codex Goal Runner',
      status: 'blocked',
      task: 'Codex goal runner authorization flow',
      rationale: 'Codex 是高风险执行 adapter；执行前必须经过 Dispatcher approval。',
      evidence: 'Codex draft generated; execution requires explicit authorization.',
      startedAt: checkedAt,
      finishedAt: checkedAt,
      updatedAt: checkedAt,
    },
  ]
  const evidence: Array<DispatcherMissionEvidence> = [
    {
      id: `${input.missionId}-codex-draft-evidence`,
      kind: 'decision',
      title: 'Codex goal draft',
      summary: codexDraft,
      createdAt: checkedAt,
      metadata: {
        adapterId: 'codex',
        projectId: input.projectId,
        secretSafe: true,
      },
    },
  ]

  const projectExists = await exists(input.projectPath)
  const gitDir = path.join(input.projectPath, '.git')
  const hasGit = projectExists && (await exists(gitDir))
  const terminalStartedAt = nowIso()
  try {
    if (!projectExists) throw new Error('project path does not exist')
    const command = hasGit ? 'git status --short' : 'path existence check'
    const output = hasGit
      ? await execFileAsync('git', ['-C', input.projectPath, 'status', '--short'], {
          timeout: 5000,
          maxBuffer: 64 * 1024,
        })
      : { stdout: `directory exists: ${input.projectPath}\n`, stderr: '' }
    const terminalFinishedAt = nowIso()
    const summary = clip(`${output.stdout || '(clean)'}${output.stderr ? `\nstderr:\n${output.stderr}` : ''}`)
    runs.push({
      id: `${input.missionId}-terminal-check`,
      adapterId: 'terminal',
      label: 'Terminal',
      status: 'done',
      task: command,
      evidence: summary,
      startedAt: terminalStartedAt,
      finishedAt: terminalFinishedAt,
      updatedAt: terminalFinishedAt,
    })
    evidence.push({
      id: `${input.missionId}-terminal-check-evidence`,
      kind: 'command',
      title: `Terminal ${command}`,
      summary,
      uri: input.projectPath,
      createdAt: terminalFinishedAt,
      metadata: {
        adapterId: 'terminal',
        command,
        projectId: input.projectId,
        secretSafe: true,
      },
    })
  } catch (error) {
    const terminalFinishedAt = nowIso()
    const message = error instanceof Error ? error.message : String(error)
    runs.push({
      id: `${input.missionId}-terminal-check`,
      adapterId: 'terminal',
      label: 'Terminal',
      status: 'failed',
      task: '项目路径/只读 git 状态检查',
      evidence: message,
      startedAt: terminalStartedAt,
      finishedAt: terminalFinishedAt,
      updatedAt: terminalFinishedAt,
    })
    evidence.push({
      id: `${input.missionId}-terminal-check-evidence`,
      kind: 'command',
      title: 'Terminal check failed',
      summary: message,
      uri: input.projectPath,
      createdAt: terminalFinishedAt,
      metadata: {
        adapterId: 'terminal',
        projectId: input.projectId,
        secretSafe: true,
      },
    })
  }

  return { runs, evidence }
}
