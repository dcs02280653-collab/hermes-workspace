import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { requireJsonContentType } from '../../server/rate-limit'

export const Route = createFileRoute('/api/validate-provider')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : ''
        return json({
          ok: Boolean(providerId),
          valid: Boolean(providerId),
          providerId,
          source: 'compat',
          error: providerId ? undefined : 'providerId required',
        }, { status: providerId ? 200 : 400 })
      },
    },
  },
})
