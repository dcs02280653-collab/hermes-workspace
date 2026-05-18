import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { handleHermesConfigGet } from '../../server/hermes-config-route'

export const Route = createFileRoute('/api/config-get')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const res = await handleHermesConfigGet({ request } as any)
        const body = (await res.json().catch(() => ({}))) as Record<string, unknown>
        return json({ ok: body.ok !== false, ...body })
      },
    },
  },
})
