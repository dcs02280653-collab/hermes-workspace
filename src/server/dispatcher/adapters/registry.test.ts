import { describe, expect, it } from 'vitest'

import {
  getDispatcherAdapterManifests,
  listDispatcherAdapters,
} from './registry'

describe('dispatcher adapter registry', () => {
  it('exposes the first dispatcher adapters with risk policies', async () => {
    const manifests = getDispatcherAdapterManifests()
    const ids = manifests.map((adapter) => adapter.id)

    expect(ids).toEqual(
      expect.arrayContaining([
        'swarm',
        'codex',
        'terminal',
        'browser',
        'finder',
        'memory',
        'trae-cn',
        'automation',
        'cloud-code',
      ]),
    )
    expect(
      manifests.map((adapter) => adapter.riskPolicy.secretRedaction),
    ).toEqual(manifests.map(() => 'required'))
    expect(
      manifests.find((adapter) => adapter.id === 'codex')?.riskPolicy
        .requiresApprovalFor,
    ).toContain('git-push')
    expect(
      manifests.find((adapter) => adapter.id === 'automation')?.riskPolicy
        .requiresApprovalFor,
    ).toContain('schedule-create')

    const projections = await listDispatcherAdapters()
    expect(projections).toHaveLength(manifests.length)
    expect(projections.every((adapter) => adapter.health.checkedAt)).toBe(true)
  })
})
