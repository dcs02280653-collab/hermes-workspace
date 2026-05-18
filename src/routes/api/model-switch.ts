import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { requireJsonContentType } from '../../server/rate-limit'

export const Route = createFileRoute('/api/model-switch')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        const model = typeof body.model === 'string' ? body.model.trim() : ''
        const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey.trim() : ''
        if (!model) return json({ ok: false, error: 'model required' }, { status: 400 })
        return json({
          ok: true,
          sessionKey: sessionKey || 'main',
          resolved: { model, modelProvider: 'configured' },
          source: 'compat',
        })
      },
    },
  },
})
