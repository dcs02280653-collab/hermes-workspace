import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { requireJsonContentType } from '../../server/rate-limit'
import { dispatchCompatAgent } from '../../server/gateway-compat'

export const Route = createFileRoute('/api/agent-dispatch')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck

        const body = (await request.json().catch(() => ({}))) as Record<
          string,
          unknown
        >
        const sessionKey =
          typeof body.sessionKey === 'string' ? body.sessionKey.trim() : ''
        const message =
          typeof body.message === 'string' ? body.message.trim() : ''
        if (!sessionKey) {
          return json(
            { ok: false, error: 'sessionKey required' },
            { status: 400 },
          )
        }
        if (!message) {
          return json({ ok: false, error: 'message required' }, { status: 400 })
        }

        return json(
          dispatchCompatAgent({
            sessionKey,
            message,
            missionId:
              typeof body.missionId === 'string' ? body.missionId : undefined,
            agentId: typeof body.agentId === 'string' ? body.agentId : undefined,
            model: typeof body.model === 'string' ? body.model : undefined,
            idempotencyKey:
              typeof body.idempotencyKey === 'string'
                ? body.idempotencyKey
                : undefined,
          }),
        )
      },
    },
  },
})
