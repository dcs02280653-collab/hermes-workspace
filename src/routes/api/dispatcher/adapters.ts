import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

import { isAuthenticated } from '../../../server/auth-middleware'
import { listDispatcherAdapters } from '../../../server/dispatcher/adapters/registry'

export const Route = createFileRoute('/api/dispatcher/adapters')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        return json({ ok: true, adapters: await listDispatcherAdapters() })
      },
    },
  },
})
