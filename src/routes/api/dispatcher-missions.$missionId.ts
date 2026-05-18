import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../server/auth-middleware'
import { readDispatcherMissionRecord } from '../../server/dispatcher-missions'
import { applyDispatcherRoomAction } from '../../server/dispatcher-room-actions'
import { projectDispatcherMissionRecordToAgentRoom } from '../../server/dispatcher-room'
import { requireJsonContentType } from '../../server/rate-limit'
import type { DispatcherRoomActionKind } from '../../server/dispatcher-room-actions'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readRoomActionKind(value: unknown): DispatcherRoomActionKind | null {
  const text = readString(value)
  if (
    text === 'human-note' ||
    text === 'decision' ||
    text === 'objection' ||
    text === 'resolve-objection' ||
    text === 'kanban-ref' ||
    text === 'cron-draft'
  ) {
    return text
  }
  return null
}

export const Route = createFileRoute('/api/dispatcher-missions/$missionId')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const record = await readDispatcherMissionRecord(params.missionId)
        if (!record) {
          return json({ ok: false, error: 'Not found' }, { status: 404 })
        }
        return json({
          ok: true,
          record,
          room: projectDispatcherMissionRecordToAgentRoom(record),
        })
      },
      POST: async ({ request, params }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeError = requireJsonContentType(request)
        if (contentTypeError) return contentTypeError
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        const kind = readRoomActionKind(body.kind)
        if (!kind) {
          return json({ ok: false, error: 'Unsupported room action kind' }, { status: 400 })
        }
        try {
          const record = await applyDispatcherRoomAction({
            missionId: params.missionId,
            kind,
            text: readString(body.text),
            title: readString(body.title) || undefined,
            actorId: readString(body.actorId) || undefined,
            adapterId: readString(body.adapterId) || undefined,
            runId: readString(body.runId) || undefined,
            kanbanTaskId: readString(body.kanbanTaskId) || undefined,
            cronSchedule: readString(body.cronSchedule) || undefined,
          })
          return json({
            ok: true,
            record,
            room: projectDispatcherMissionRecordToAgentRoom(record),
          })
        } catch (error) {
          return json(
            { ok: false, error: error instanceof Error ? error.message : String(error) },
            { status: 400 },
          )
        }
      },
    },
  },
})
