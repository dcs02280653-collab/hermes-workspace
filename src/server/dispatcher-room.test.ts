import { describe, expect, it } from 'vitest'
import { projectDispatcherMissionRecordToAgentRoom } from './dispatcher-room'
import type { DispatcherMissionRecord } from './dispatcher-missions'

function iso(minutes = 0): string {
  return new Date(Date.UTC(2026, 4, 18, 8, minutes, 0)).toISOString()
}

describe('dispatcher room projection', () => {
  it('projects mission record into roster, transcript, floor state, questions, and decisions', () => {
    const record: DispatcherMissionRecord = {
      summary: {
        id: 'mission-room-1',
        projectId: 'project-a',
        projectName: 'Project A',
        projectPath: '/tmp/project-a',
        title: 'Mission · Room',
        objective: '验证 room projection',
        status: 'blocked',
        mode: 'swarm',
        missionId: 'conductor-1',
        currentRound: 1,
        createdAt: iso(0),
        updatedAt: iso(6),
        result: 'needs approval',
        plan: ['scan', 'review'],
        agentCount: 3,
        runCount: 3,
        evidenceCount: 3,
      },
      events: [
        {
          id: 'evt-1',
          at: iso(0),
          type: 'received',
          title: 'Mission received',
          detail: '验证 room projection',
        },
        {
          id: 'evt-2',
          at: iso(1),
          type: 'assignment',
          title: 'Assigned codex',
          detail: 'Build projection helper',
          data: { workerId: 'codex' },
        },
      ],
      runs: [
        {
          id: 'run-1',
          adapterId: 'swarm',
          label: 'orchestrator',
          status: 'running',
          task: 'Coordinate room',
          rationale: 'Plan the next step',
          evidence: 'Coordinator drafted plan',
          updatedAt: iso(2),
        },
        {
          id: 'run-2',
          adapterId: 'codex',
          label: 'builder',
          status: 'blocked',
          task: 'Implement projection helper',
          rationale: 'Need explicit approval',
          evidence: 'High-risk Codex execution requires explicit approval',
          updatedAt: iso(3),
        },
        {
          id: 'run-3',
          adapterId: 'browser',
          label: 'qa',
          status: 'done',
          task: 'Verify browser smoke',
          evidence: 'Browser smoke passed',
          updatedAt: iso(4),
        },
      ],
      evidence: [
        {
          id: 'ev-1',
          kind: 'approval',
          title: 'Approval required',
          summary: 'Need human approval for Codex execution',
          createdAt: iso(5),
          metadata: { adapterId: 'codex' },
        },
        {
          id: 'ev-2',
          kind: 'decision',
          title: 'Decision',
          summary: 'Proceed with read-only projection only',
          createdAt: iso(6),
          metadata: { adapterId: 'human' },
        },
      ],
    }

    const room = projectDispatcherMissionRecordToAgentRoom(record)

    expect(room.missionId).toBe('mission-room-1')
    expect(room.roster.some((item) => item.id === 'coordinator')).toBe(true)
    expect(room.roster.some((item) => item.id === 'human')).toBe(true)
    expect(room.roster.some((item) => item.role === 'builder')).toBe(true)
    expect(room.roster.some((item) => item.role === 'qa')).toBe(true)
    expect(room.transcript.length).toBeGreaterThanOrEqual(6)
    expect(room.transcript[0].speakerId).toBe('coordinator')
    expect(room.transcript.some((item) => item.kind === 'approval')).toBe(true)
    expect(room.transcript.some((item) => item.kind === 'decision')).toBe(true)
    expect(room.openQuestions).toHaveLength(1)
    expect(room.openQuestions[0].text).toContain('Need explicit approval')
    expect(room.decisions).toHaveLength(2)
    expect(room.floor.waitingFor).toBe('human')
    expect(room.floor.currentSpeakerId).toBe('human')
    expect(room.floor.nextSuggestedAction).toContain('approval')
    expect(room.transcript.every((item) => item.refs.length > 0)).toBe(true)
  })

  it('projects kanban task references from event and evidence metadata', () => {
    const room = projectDispatcherMissionRecordToAgentRoom({
      summary: {
        id: 'mission-room-kanban',
        projectId: 'project-a',
        projectName: 'Project A',
        projectPath: '/tmp/project-a',
        title: 'Mission · Kanban',
        objective: 'link kanban task',
        status: 'running',
        currentRound: 1,
        createdAt: iso(0),
        updatedAt: iso(1),
        plan: [],
        agentCount: 0,
        runCount: 0,
        evidenceCount: 1,
      },
      events: [
        {
          id: 'evt-kanban',
          at: iso(0),
          type: 'note',
          title: 'Kanban link',
          detail: 'Linked task',
          data: { kanbanTaskId: 'KB-42' },
        },
      ],
      runs: [],
      evidence: [
        {
          id: 'ev-kanban',
          kind: 'log',
          title: 'Kanban task reference',
          summary: 'Linked task',
          createdAt: iso(1),
          metadata: { kanbanTaskId: 'KB-42' },
        },
      ],
    })

    expect(
      room.transcript.some((item) =>
        item.refs.some((ref) => ref.kind === 'task' && ref.id === 'KB-42'),
      ),
    ).toBe(true)
  })

  it('keeps a calm room when the mission is done and no blockers remain', () => {
    const room = projectDispatcherMissionRecordToAgentRoom({
      summary: {
        id: 'mission-room-2',
        projectId: 'project-a',
        projectName: 'Project A',
        projectPath: '/tmp/project-a',
        title: 'Mission · Done',
        objective: 'already complete',
        status: 'done',
        currentRound: 1,
        createdAt: iso(0),
        updatedAt: iso(1),
        plan: [],
        agentCount: 0,
        runCount: 0,
        evidenceCount: 0,
      },
      events: [],
      runs: [],
      evidence: [],
    })

    expect(room.floor.currentSpeakerId).toBe('coordinator')
    expect(room.floor.waitingFor).toBeUndefined()
    expect(room.floor.nextSuggestedAction).toContain('final decision')
  })
})
