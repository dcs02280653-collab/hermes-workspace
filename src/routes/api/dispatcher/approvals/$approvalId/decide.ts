import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../../../server/auth-middleware'
import { decideDispatcherApproval } from '../../../../../server/dispatcher-approvals'
import { requireJsonContentType } from '../../../../../server/rate-limit'
import type { DispatcherApprovalDecision } from '../../../../../server/dispatcher-approvals'

function readString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function readDecision(value: unknown): DispatcherApprovalDecision | null {
  const text = readString(value).toLowerCase()
  if (text === 'approved' || text === 'approve') return 'approved'
  if (text === 'denied' || text === 'deny') return 'denied'
  return null
}

export const Route = createFileRoute('/api/dispatcher/approvals/$approvalId/decide')({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeError = requireJsonContentType(request)
        if (contentTypeError) return contentTypeError
        const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
        const decision = readDecision(body.decision)
        if (!decision) {
          return json({ ok: false, error: 'decision must be approved or denied' }, { status: 400 })
        }
        try {
          const result = await decideDispatcherApproval({
            approvalId: params.approvalId,
            missionId: readString(body.missionId),
            decision,
            adapterId: readString(body.adapterId),
            action: readString(body.action),
            runId: readString(body.runId) || undefined,
            reason: readString(body.reason) || undefined,
            mode: readString(body.mode) === 'full-auto' ? 'full-auto' : 'semi-auto',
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
