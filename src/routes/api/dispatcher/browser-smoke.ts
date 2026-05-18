import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../server/auth-middleware'
import { runDispatcherBrowserSmoke } from '../../../server/dispatcher/adapters/browser-smoke'
import { requireJsonContentType } from '../../../server/rate-limit'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const Route = createFileRoute('/api/dispatcher/browser-smoke')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeError = requireJsonContentType(request)
        if (contentTypeError) return contentTypeError
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        const missionId = readString(body.missionId)
        const url = readString(body.url)
        if (!missionId || !url) {
          return json({ ok: false, error: 'missionId and url are required' }, { status: 400 })
        }
        try {
          const result = await runDispatcherBrowserSmoke({
            missionId,
            url,
            captureScreenshot: body.captureScreenshot !== false,
          })
          return json({ ok: true, ...result })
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
