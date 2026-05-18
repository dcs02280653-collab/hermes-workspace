import { execFile } from 'node:child_process'
import { promisify } from 'node:util'

import type {
  DispatcherMissionEvidence,
  DispatcherMissionRun,
} from '../../dispatcher-missions'

const execFileAsync = promisify(execFile)
const GOAL_RUNNER = '/Users/songsong/.codex/scripts/codex-goal-runner.sh'

export type DispatcherCodexGoalInput = {
  missionId: string
  objective: string
  projectPath: string
  mode?: 'semi-auto' | 'full-auto'
  approved?: boolean
  dryRun?: boolean
}

export type DispatcherCodexGoalResult = {
  run: DispatcherMissionRun
  evidence: DispatcherMissionEvidence
  command: Array<string>
  approvalRequired: boolean
}

function nowIso(): string {
  return new Date().toISOString()
}

function clip(value: string, max = 1800): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function modeFlag(mode: DispatcherCodexGoalInput['mode']): 'semi-auto' | 'full-auto' {
  return mode === 'full-auto' ? 'full-auto' : 'semi-auto'
}

function buildCommand(input: DispatcherCodexGoalInput): Array<string> {
  return [
    GOAL_RUNNER,
    '--dry-run',
    modeFlag(input.mode),
    input.projectPath,
    input.objective,
  ]
}

export async function createDispatcherCodexGoalRun(
  input: DispatcherCodexGoalInput,
): Promise<DispatcherCodexGoalResult> {
  const startedAt = nowIso()
  const command = buildCommand(input)
  const approvalRequired = input.approved !== true
  let status: DispatcherMissionRun['status'] = approvalRequired ? 'blocked' : 'done'
  let summary = [
    `Codex goal runner prepared for ${input.projectPath}`,
    `mode=${modeFlag(input.mode)}`,
    `approved=${input.approved === true}`,
    `dryRun=true`,
    `command=${command.map((part) => JSON.stringify(part)).join(' ')}`,
    'Codex config is not modified; existing LinkAI proxy boundary is preserved.',
  ].join('\n')

  if (!approvalRequired) {
    try {
      const output = await execFileAsync(command[0], command.slice(1), {
        timeout: 20_000,
        maxBuffer: 128 * 1024,
      })
      summary = `${summary}\n\nDry-run output:\n${clip(`${output.stdout}${output.stderr ? `\nstderr:\n${output.stderr}` : ''}`)}`
    } catch (error) {
      status = 'failed'
      summary = `${summary}\n\nDry-run failed:\n${error instanceof Error ? error.message : String(error)}`
    }
  }

  const finishedAt = nowIso()
  const run: DispatcherMissionRun = {
    id: `${input.missionId}-codex-goal-runner`,
    adapterId: 'codex',
    label: 'Codex Goal Runner',
    status,
    task: 'Codex goal runner authorization flow',
    rationale: approvalRequired
      ? 'High-risk Codex execution requires explicit approval; generated a dry-run command only.'
      : 'Explicit approval received; verified goal-runner command construction with dry-run.',
    evidence: summary,
    startedAt,
    finishedAt,
    updatedAt: finishedAt,
  }

  const evidence: DispatcherMissionEvidence = {
    id: `${input.missionId}-codex-goal-runner-evidence`,
    kind: 'approval',
    title: 'Codex goal runner authorization',
    summary,
    createdAt: finishedAt,
    metadata: {
      adapterId: 'codex',
      approvalRequired,
      mode: modeFlag(input.mode),
      dryRun: true,
      secretSafe: true,
    },
  }

  return { run, evidence, command, approvalRequired }
}
