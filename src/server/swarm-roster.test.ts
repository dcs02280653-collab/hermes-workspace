import { describe, expect, it } from 'vitest'
import { readSwarmRoster, SwarmRosterSchema, SwarmRosterUpsertSchema, isSwarmWorkerId } from './swarm-roster'

describe('swarm roster semantic workers', () => {
  it('accepts both legacy swarm ids and semantic profile ids for upsert', () => {
    const baseWorker = {
      name: 'Builder',
      role: 'Builder',
      specialty: '',
      model: 'Worker',
      mission: 'Ship focused changes.',
      skills: [],
      capabilities: [],
      preferredTaskTypes: [],
      maxConcurrentTasks: 1,
    }

    expect(SwarmRosterUpsertSchema.parse({ ...baseWorker, id: ' builder ' }).id).toBe('builder')
    expect(SwarmRosterUpsertSchema.safeParse({ ...baseWorker, id: 'swarm13' }).success).toBe(true)
    expect(SwarmRosterUpsertSchema.safeParse({ ...baseWorker, id: 'builder' }).success).toBe(true)
    expect(SwarmRosterUpsertSchema.safeParse({ ...baseWorker, id: 'km-agent' }).success).toBe(true)
    expect(SwarmRosterUpsertSchema.safeParse({ ...baseWorker, id: 'ops-watch' }).success).toBe(true)
    expect(isSwarmWorkerId('builder')).toBe(true)
    expect(isSwarmWorkerId('km-agent')).toBe(true)
    expect(isSwarmWorkerId('../bad')).toBe(false)
  })

  it('preserves semantic roster metadata through parse', () => {
    const parsed = SwarmRosterSchema.parse({
      version: 1,
      workers: [
        {
          id: 'km-agent',
          name: 'KM Agent',
          role: 'Knowledge steward',
          specialty: 'RAZSOC and GBrain stewardship',
          model: 'GPT-5.5',
          mission: 'Keep the operating brain coherent.',
          profile: 'km-agent',
          modes: ['health', 'curate'],
          tools: ['gbrain', 'terminal', 'file'],
          skills: ['km-agent-core'],
          plugins: ['disk-cleanup'],
          pluginToolsets: ['spotify'],
          mcpServers: ['gbrain'],
          wrapper: 'km:health',
          capabilities: ['gbrain', 'obsidian', 'drift-audit'],
          preferredTaskTypes: ['knowledge', 'curation'],
          greenlightRequiredFor: ['delete', 'purge', 'publish'],
          authority: 'scoped-worker',
          contextOwnership: 'bounded',
          independenceReason: ['knowledge-curation'],
          handoffPolicy: 'checkpoint-only',
          canReceiveDirectUserIntent: false,
          maxConcurrentTasks: 1,
        },
      ],
    })

    expect(parsed.workers[0]).toMatchObject({
      id: 'km-agent',
      profile: 'km-agent',
      modes: ['health', 'curate'],
      tools: ['gbrain', 'terminal', 'file'],
      skills: ['km-agent-core'],
      plugins: ['disk-cleanup'],
      pluginToolsets: ['spotify'],
      mcpServers: ['gbrain'],
      wrapper: 'km:health',
      greenlightRequiredFor: ['delete', 'purge', 'publish'],
      authority: 'scoped-worker',
      contextOwnership: 'bounded',
      independenceReason: ['knowledge-curation'],
      handoffPolicy: 'checkpoint-only',
      canReceiveDirectUserIntent: false,
    })
  })

  it('parses the checked-in roster boundary metadata', () => {
    const roster = readSwarmRoster()

    expect(roster.workers.every((worker) => worker.handoffPolicy === 'checkpoint-only')).toBe(true)
    expect(roster.workers.every((worker) => worker.independenceReason.length > 0)).toBe(true)
    expect(roster.workers.find((worker) => worker.id === 'orchestrator')).toMatchObject({
      authority: 'control-plane',
      contextOwnership: 'canonical',
      canReceiveDirectUserIntent: true,
    })
    expect(roster.workers.find((worker) => worker.id === 'reviewer')).toMatchObject({
      authority: 'verification-gate',
      contextOwnership: 'isolated',
      canReceiveDirectUserIntent: false,
    })
  })
})
