import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createDispatcherMvpRuns } from './mvp-runs'

let tempRoot = ''

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-mvp-'))
})

afterEach(async () => {
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher mvp runs', () => {
  it('creates codex draft and terminal evidence without changing codex config', async () => {
    const projectPath = path.join(tempRoot, 'project')
    await fs.mkdir(projectPath, { recursive: true })

    const result = await createDispatcherMvpRuns({
      missionId: 'mission-mvp',
      objective: 'verify dispatcher mvp',
      projectId: 'project-mvp',
      projectName: 'Project MVP',
      projectPath,
    })

    expect(result.runs.map((run) => run.adapterId)).toEqual(['codex', 'terminal'])
    expect(result.runs[0].status).toBe('blocked')
    expect(result.runs[0].id).toContain('codex-goal-runner')
    expect(['done', 'failed']).toContain(result.runs[1].status)
    expect(result.evidence.map((entry) => entry.kind)).toEqual(['decision', 'command'])
    expect(result.evidence[0].summary).toContain('Do not change ~/.codex/config.toml')
  })
})
