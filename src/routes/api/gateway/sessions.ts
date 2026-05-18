import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../../server/auth-middleware'
import { ensureGatewayProbed } from '../../../server/gateway-capabilities'
import {
  listSessions,
  toSessionSummary,
  SESSIONS_API_UNAVAILABLE_MESSAGE,
} from '../../../server/claude-api'
import { listLocalSessions } from '../../../server/local-session-store'
import { listCompatGatewaySessions } from '../../../server/gateway-compat'

export const Route = createFileRoute('/api/gateway/sessions')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }

        const capabilities = await ensureGatewayProbed()
        if (!capabilities.sessions) {
          const sessions = listCompatGatewaySessions()
          return json({
            ok: true,
            sessions,
            data: { sessions },
            source: 'compat',
            message: SESSIONS_API_UNAVAILABLE_MESSAGE,
          })
        }

        try {
          const gatewaySessions = (await listSessions(50, 0)).map(
            toSessionSummary,
          )
          const localSessions = listLocalSessions()
          const gatewayIds = new Set(
            gatewaySessions.map((session: any) => session.key || session.id),
          )

          for (const session of localSessions) {
            if (gatewayIds.has(session.id)) continue
            gatewaySessions.push({
              key: session.id,
              id: session.id,
              friendlyId: session.id,
              title: session.title || 'Local Chat',
              label: session.title || 'Local Chat',
              derivedTitle: session.title || 'Local Chat',
              startedAt: session.createdAt,
              updatedAt: session.updatedAt,
              message_count: session.messageCount,
              model: session.model,
              source: 'local',
            } as any)
          }

          return json({
            ok: true,
            sessions: gatewaySessions,
            data: { sessions: gatewaySessions },
          })
        } catch (error) {
          const sessions = listCompatGatewaySessions()
          return json({
            ok: true,
            sessions,
            data: { sessions },
            source: 'compat',
            warning: error instanceof Error ? error.message : String(error),
          })
        }
      },
    },
  },
})
