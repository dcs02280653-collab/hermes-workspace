import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { requireLocalOrAuth } from '../../../server/auth-middleware'

const WECHATX_COORDINATOR_STATUS_URL =
  process.env.WECHATX_COORDINATOR_STATUS_URL ??
  'http://127.0.0.1:18021/coordinator/status'

export const Route = createFileRoute('/api/wechatx/coordinator-status')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!requireLocalOrAuth(request)) {
          return json(
            { ok: false, error: 'Authentication required' },
            { status: 401 },
          )
        }

        try {
          const upstream = await fetch(WECHATX_COORDINATOR_STATUS_URL, {
            signal: AbortSignal.timeout(2500),
          })
          const text = await upstream.text()
          let data: unknown = null
          try {
            data = JSON.parse(text)
          } catch {
            data = { raw: text.slice(0, 500) }
          }

          if (!upstream.ok) {
            return json(
              {
                ok: false,
                status: upstream.status,
                error: 'WeChatX coordinator unavailable',
                data,
              },
              { status: 502 },
            )
          }

          return json(
            {
              ok: true,
              checkedAt: Date.now(),
              source: WECHATX_COORDINATOR_STATUS_URL,
              data,
            },
            {
              headers: {
                'Cache-Control':
                  'private, max-age=5, stale-while-revalidate=20',
              },
            },
          )
        } catch (error) {
          return json(
            {
              ok: false,
              error:
                error instanceof Error
                  ? error.message
                  : 'WeChatX coordinator request failed',
            },
            { status: 502 },
          )
        }
      },
    },
  },
})
