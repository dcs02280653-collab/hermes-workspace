import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../../server/auth-middleware'
import { requireJsonContentType } from '../../../server/rate-limit'
import {
  getCompatAgentConfig,
  listCompatGatewayAgents,
  patchCompatAgentConfig,
} from '../../../server/gateway-compat'

export const Route = createFileRoute('/api/gateway/agents')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }

        const url = new URL(request.url)
        const agentId = url.searchParams.get('agentId')?.trim() || ''
        if (agentId) {
          return json(getCompatAgentConfig(agentId))
        }

        return json(listCompatGatewayAgents())
      },
      PATCH: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ ok: false, error: 'Unauthorized' }, { status: 401 })
        }
        const contentTypeCheck = requireJsonContentType(request)
        if (contentTypeCheck) return contentTypeCheck

        const body = (await request.json().catch(() => ({}))) as Record<
          string,
          unknown
        >
        const agentId =
          typeof body.agentId === 'string' ? body.agentId.trim() : ''
        if (!agentId) {
          return json({ ok: false, error: 'agentId required' }, { status: 400 })
        }

        const patch =
          body.config &&
          typeof body.config === 'object' &&
          !Array.isArray(body.config)
            ? (body.config as Record<string, unknown>)
            : {}

        return json(
          patchCompatAgentConfig(agentId, {
            modelOverride:
              typeof patch.modelOverride === 'string'
                ? patch.modelOverride
                : undefined,
            tools: Array.isArray(patch.tools)
              ? (patch.tools as Array<{
                  id: string
                  enabled: boolean
                  source: 'allowed' | 'denied' | 'explicit' | 'unknown'
                }>)
              : undefined,
            skills: Array.isArray(patch.skills)
              ? (patch.skills as Array<{ id: string; enabled: boolean }>)
              : undefined,
            channels: Array.isArray(patch.channels)
              ? (patch.channels as Array<{
                  id: string
                  enabled: boolean | null
                  config: Record<string, unknown>
                }>)
              : undefined,
            readOnly:
              typeof patch.readOnly === 'boolean' ? patch.readOnly : undefined,
            supportsPatch:
              typeof patch.supportsPatch === 'boolean'
                ? patch.supportsPatch
                : undefined,
          }),
        )
      },
    },
  },
})
