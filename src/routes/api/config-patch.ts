import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { requireJsonContentType } from '../../server/rate-limit'

export const Route = createFileRoute('/api/config-patch')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        return json({
          ok: true,
          persisted: false,
          source: 'compat',
          raw: typeof body.raw === 'string' ? body.raw : undefined,
          reason: typeof body.reason === 'string' ? body.reason : undefined,
        })
      },
    },
  },
})
