import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../server/auth-middleware'
import { createDispatcherExtendedRuns } from '../../../server/dispatcher/adapters/extended-runs'
import { requireJsonContentType } from '../../../server/rate-limit'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const Route = createFileRoute('/api/dispatcher/extended-runs')({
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
        const objective = readString(body.objective)
        const projectId = readString(body.projectId)
        const projectName = readString(body.projectName)
        const projectPath = readString(body.projectPath)
        const url = readString(body.url)
        if (!missionId || !objective || !projectId || !projectPath) {
          return json({ ok: false, error: 'missionId, objective, projectId and projectPath are required' }, { status: 400 })
        }
        const result = await createDispatcherExtendedRuns({
          missionId,
          objective,
          projectId,
          projectName: projectName || projectId,
          projectPath,
          url: url || undefined,
        })
        return json({ ok: true, ...result })
      },
    },
  },
})
