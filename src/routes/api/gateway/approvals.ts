import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../../server/auth-middleware'
import { listCompatGatewayApprovals } from '../../../server/gateway-compat'

export const Route = createFileRoute('/api/gateway/approvals')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        return json(listCompatGatewayApprovals())
      },
    },
  },
})
