import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../../../../server/auth-middleware'
import { resolveCompatGatewayApproval } from '../../../../../server/gateway-compat'

export const Route = createFileRoute(
  '/api/gateway/approvals/$approvalId/$action',
)({
  server: {
    handlers: {
      POST: async ({ request, params }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const action = params.action
        if (action !== 'approve' && action !== 'deny') {
          return json(
            { ok: false, error: 'Unsupported approval action' },
            { status: 400 },
          )
        }
        return json(resolveCompatGatewayApproval(params.approvalId, action))
      },
    },
  },
})
