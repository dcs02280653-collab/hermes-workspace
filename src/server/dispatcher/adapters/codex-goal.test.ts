import { describe, expect, it } from 'vitest'

import { createDispatcherCodexGoalRun } from './codex-goal'

describe('dispatcher codex goal authorization', () => {
  it('creates an approval-gated dry-run command without executing codex', async () => {
    const result = await createDispatcherCodexGoalRun({
      missionId: 'codex-goal-test',
      objective: 'verify goal runner',
      projectPath: '/tmp/project',
      mode: 'semi-auto',
      approved: false,
    })

    expect(result.approvalRequired).toBe(true)
    expect(result.run.status).toBe('blocked')
    expect(result.evidence.summary).toContain('Codex config is not modified')
    expect(result.command).toContain('--dry-run')
  })
})
