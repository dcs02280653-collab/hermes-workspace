import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../server/auth-middleware'
import { createDispatcherCodexGoalRun } from '../../../server/dispatcher/adapters/codex-goal'
import { requireJsonContentType } from '../../../server/rate-limit'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

export const Route = createFileRoute('/api/dispatcher/codex-goal')({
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
        const projectPath = readString(body.projectPath)
        const mode = readString(body.mode) === 'full-auto' ? 'full-auto' : 'semi-auto'
        if (!missionId || !objective || !projectPath) {
          return json({ ok: false, error: 'missionId, objective and projectPath are required' }, { status: 400 })
        }
        const result = await createDispatcherCodexGoalRun({
          missionId,
          objective,
          projectPath,
          mode,
          approved: body.approved === true,
          dryRun: true,
        })
        return json({ ok: true, ...result })
      },
    },
  },
})
