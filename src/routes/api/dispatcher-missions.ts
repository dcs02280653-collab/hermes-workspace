import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../server/auth-middleware'
import {
  listDispatcherMissionSummaries,
  persistDispatcherMissionSnapshot,
} from '../../server/dispatcher-missions'
import { requireJsonContentType } from '../../server/rate-limit'
import type { DispatcherMissionSnapshot } from '../../server/dispatcher-missions'

function isObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export const Route = createFileRoute('/api/dispatcher-missions')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const url = new URL(request.url)
        const limit = Number(url.searchParams.get('limit') ?? 20)
        return json({ ok: true, missions: await listDispatcherMissionSummaries(limit) })
      },
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeError = requireJsonContentType(request)
        if (contentTypeError) return contentTypeError
        const body = (await request.json().catch(() => null)) as unknown
        if (!isObject(body) || !isObject(body.summary)) {
          return json({ ok: false, error: 'summary is required' }, { status: 400 })
        }
        const snapshot: DispatcherMissionSnapshot = {
          summary: body.summary as DispatcherMissionSnapshot['summary'],
          events: Array.isArray(body.events) ? (body.events as DispatcherMissionSnapshot['events']) : undefined,
          runs: Array.isArray(body.runs) ? (body.runs as DispatcherMissionSnapshot['runs']) : undefined,
          evidence: Array.isArray(body.evidence) ? (body.evidence as DispatcherMissionSnapshot['evidence']) : undefined,
        }
        return json({ ok: true, record: await persistDispatcherMissionSnapshot(snapshot) })
      },
    },
  },
})
