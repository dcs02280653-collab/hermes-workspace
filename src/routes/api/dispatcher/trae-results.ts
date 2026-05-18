import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../server/auth-middleware'
import { recordDispatcherTraeResult } from '../../../server/dispatcher/adapters/trae-results'
import { requireJsonContentType } from '../../../server/rate-limit'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readStatus(value: unknown): 'result_reported' | 'blocked' | 'failed' {
  const text = readString(value)
  if (text === 'blocked' || text === 'failed') return text
  return 'result_reported'
}

export const Route = createFileRoute('/api/dispatcher/trae-results')({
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
        const summary = readString(body.summary)
        if (!missionId || !summary) {
          return json({ ok: false, error: 'missionId and summary are required' }, { status: 400 })
        }
        try {
          const record = await recordDispatcherTraeResult({
            missionId,
            summary,
            status: readStatus(body.status),
            handoffId: readString(body.handoffId) || undefined,
            evidence: readString(body.evidence) || undefined,
            recommendedCodexAction: readString(body.recommendedCodexAction) || undefined,
            confidence: typeof body.confidence === 'number' ? body.confidence : undefined,
          })
          return json({ ok: true, record })
        } catch (error) {
          return json(
            { ok: false, error: error instanceof Error ? error.message : String(error) },
            { status: 404 },
          )
        }
      },
    },
  },
})
