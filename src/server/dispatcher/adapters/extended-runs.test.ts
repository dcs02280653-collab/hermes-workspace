import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { createDispatcherExtendedRuns } from './extended-runs'

let tempRoot = ''

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-extended-'))
})

afterEach(async () => {
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher extended adapter runs', () => {
  it('creates browser, finder, memory, and trae-cn boundary evidence', async () => {
    const projectPath = path.join(tempRoot, 'project')
    await fs.mkdir(projectPath, { recursive: true })

    const result = await createDispatcherExtendedRuns({
      missionId: 'mission-extended',
      objective: 'verify extended adapters',
      projectId: 'project-extended',
      projectName: 'Project Extended',
      projectPath,
      url: 'https://example.com/',
    })

    expect(result.runs.map((run) => run.adapterId)).toEqual([
      'browser',
      'finder',
      'memory',
      'trae-cn',
    ])
    expect(result.evidence.map((entry) => entry.kind)).toEqual([
      'browser',
      'file',
      'memory',
      'decision',
    ])
    expect(result.evidence[0].summary).toContain('requires visible user approval')
    await expect(fs.realpath(result.evidence[1].uri!)).resolves.toBe(
      await fs.realpath(projectPath),
    )
  })
})
