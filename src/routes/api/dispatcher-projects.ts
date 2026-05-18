import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../server/auth-middleware'
import {
  discoverDispatcherProjects,
  updateDispatcherProjectPreference,
} from '../../server/dispatcher-projects'
import { requireJsonContentType } from '../../server/rate-limit'

function readBoolean(value: unknown): boolean | undefined {
  return typeof value === 'boolean' ? value : undefined
}

function readStringOrNull(value: unknown): string | null | undefined {
  if (value === null) return null
  return typeof value === 'string' ? value : undefined
}

export const Route = createFileRoute('/api/dispatcher-projects')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        return json(await discoverDispatcherProjects())
      },
      PATCH: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeError = requireJsonContentType(request)
        if (contentTypeError) return contentTypeError

        const body = (await request.json().catch(() => null)) as Record<
          string,
          unknown
        > | null
        const projectId = typeof body?.projectId === 'string' ? body.projectId : ''
        if (!projectId.trim()) {
          return json(
            { ok: false, error: 'projectId is required' },
            { status: 400 },
          )
        }

        const preference = await updateDispatcherProjectPreference({
          projectId,
          pinned: readBoolean(body?.pinned),
          hidden: readBoolean(body?.hidden),
          group: readStringOrNull(body?.group),
        })
        return json({ ok: true, preference })
      },
    },
  },
})
