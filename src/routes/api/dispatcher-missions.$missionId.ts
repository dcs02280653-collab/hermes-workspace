import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../server/auth-middleware'
import { readDispatcherMissionRecord } from '../../server/dispatcher-missions'
import { projectDispatcherMissionRecordToAgentRoom } from '../../server/dispatcher-room'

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
    },
  },
})
