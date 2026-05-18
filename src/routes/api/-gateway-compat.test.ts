import { describe, expect, it, vi } from 'vitest'
import { routeHandlers } from './-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

vi.mock('../../server/rate-limit', () => ({
  requireJsonContentType: () => null,
}))

const ensureGatewayProbed = vi.fn()
const listSessions = vi.fn()
const toSessionSummary = vi.fn()
const listLocalSessions = vi.fn()

vi.mock('../../server/gateway-capabilities', () => ({
  ensureGatewayProbed,
  getCapabilities: () => ({ config: true }),
}))

vi.mock('../../server/claude-api', () => ({
  listSessions,
  toSessionSummary,
  SESSIONS_API_UNAVAILABLE_MESSAGE: 'sessions unavailable',
}))

vi.mock('../../server/local-session-store', () => ({
  listLocalSessions,
}))

const readSwarmRoster = vi.fn()

vi.mock('../../server/swarm-roster', () => ({
  readSwarmRoster,
}))

describe('gateway compatibility routes', () => {
  it('serves JSON sessions through the /api/gateway/sessions compatibility route', async () => {
    ensureGatewayProbed.mockResolvedValueOnce({
      sessions: false,
    })
    readSwarmRoster.mockReturnValueOnce({
      workers: [
        {
          id: 'orchestrator',
          name: '协作编排',
          role: 'Orchestrator',
          specialty: 'Control plane',
          model: 'Worker',
          mission: 'Coordinate workers',
          profile: 'orchestrator',
          modes: [],
          tools: [],
          skills: [],
          plugins: [],
          pluginToolsets: [],
          mcpServers: [],
          capabilities: [],
          preferredTaskTypes: [],
          greenlightRequiredFor: [],
          authority: 'control-plane',
          contextOwnership: 'canonical',
          handoffPolicy: 'checkpoint-only',
          canReceiveDirectUserIntent: false,
          maxConcurrentTasks: 1,
          acceptsBroadcast: true,
          reviewRequired: false,
        },
      ],
    })

    const mod = await import('./gateway/sessions')
    const res = await routeHandlers(mod.Route).GET({
      request: new Request('http://localhost/api/gateway/sessions'),
    })
    const body = await res.json()

    expect(body.ok).toBe(true)
    expect(Array.isArray(body.sessions)).toBe(true)
    expect(body.data.sessions).toHaveLength(1)
    expect(body.data.sessions[0].key).toBe('orchestrator')
  })

  it('serves registry and config through the /api/gateway/agents compatibility route', async () => {
    readSwarmRoster.mockReturnValue({
      workers: [
        {
          id: 'builder',
          name: '切片实现',
          role: 'Builder',
          specialty: 'Implementation',
          model: 'Worker',
          mission: 'Ship small changes',
          profile: 'builder',
          modes: [],
          tools: [],
          skills: [],
          plugins: [],
          pluginToolsets: [],
          mcpServers: [],
          capabilities: [],
          preferredTaskTypes: [],
          greenlightRequiredFor: [],
          authority: 'scoped-worker',
          contextOwnership: 'bounded',
          handoffPolicy: 'checkpoint-only',
          canReceiveDirectUserIntent: false,
          maxConcurrentTasks: 1,
          acceptsBroadcast: true,
          reviewRequired: false,
        },
      ],
    })

    const mod = await import('./gateway/agents')
    const listRes = await routeHandlers(mod.Route).GET({
      request: new Request('http://localhost/api/gateway/agents'),
    })
    const listBody = await listRes.json()

    expect(listBody.ok).toBe(true)
    expect(listBody.data.agents).toHaveLength(1)
    expect(listBody.data.agents[0].id).toBe('builder')

    const configRes = await routeHandlers(mod.Route).GET({
      request: new Request(
        'http://localhost/api/gateway/agents?agentId=builder',
      ),
    })
    const configBody = await configRes.json()
    expect(configBody.ok).toBe(true)
    expect(configBody.data.agentId).toBe('builder')

    const patchRes = await routeHandlers(mod.Route).PATCH({
      request: new Request('http://localhost/api/gateway/agents', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          agentId: 'builder',
          config: {
            modelOverride: 'gpt-5.4',
          },
        }),
      }),
    })
    const patchBody = await patchRes.json()
    expect(patchBody.ok).toBe(true)
    expect(patchBody.data.modelOverride).toBe('gpt-5.4')
  })

  it('keeps gateway approvals and pause routes JSON-only', async () => {
    const approvalsMod = await import('./gateway/approvals')
    const approvalsRes = await routeHandlers(approvalsMod.Route).GET({
      request: new Request('http://localhost/api/gateway/approvals'),
    })
    const approvalsBody = await approvalsRes.json()
    expect(approvalsBody.ok).toBe(true)
    expect(approvalsBody.approvals).toEqual([])

    const resolveMod = await import('./gateway/approvals/$approvalId/$action')
    const resolveRes = await routeHandlers(resolveMod.Route).POST({
      request: new Request(
        'http://localhost/api/gateway/approvals/apr-1/approve',
      ),
      params: { approvalId: 'apr-1', action: 'approve' },
    })
    const resolveBody = await resolveRes.json()
    expect(resolveBody.ok).toBe(true)
    expect(resolveBody.approvalId).toBe('apr-1')

    const userApprovalMod = await import('./approvals/$approvalId/$action')
    const userApprovalRes = await routeHandlers(userApprovalMod.Route).POST({
      request: new Request('http://localhost/api/approvals/apr-2/deny'),
      params: { approvalId: 'apr-2', action: 'deny' },
    })
    const userApprovalBody = await userApprovalRes.json()
    expect(userApprovalBody.ok).toBe(true)

    const pauseMod = await import('./agent-pause')
    const pauseRes = await routeHandlers(pauseMod.Route).POST({
      request: new Request('http://localhost/api/agent-pause', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionKey: 'builder', pause: true }),
      }),
    })
    const pauseBody = await pauseRes.json()
    expect(pauseBody.ok).toBe(true)
    expect(pauseBody.paused).toBe(true)
  })



  it('keeps legacy settings and task alias endpoints JSON-only', async () => {
    const configPatchMod = await import('./config-patch')
    const configPatchRes = await routeHandlers(configPatchMod.Route).POST({
      request: new Request('http://localhost/api/config-patch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ raw: '{"model":"gpt-5.5"}' }),
      }),
    })
    const configPatchBody = await configPatchRes.json()
    expect(configPatchBody.ok).toBe(true)

    const modelSwitchMod = await import('./model-switch')
    const modelSwitchRes = await routeHandlers(modelSwitchMod.Route).POST({
      request: new Request('http://localhost/api/model-switch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ model: 'gpt-5.5', sessionKey: 'main' }),
      }),
    })
    const modelSwitchBody = await modelSwitchRes.json()
    expect(modelSwitchBody.ok).toBe(true)

    const tasksMod = await import('./tasks')
    const tasksRes = await routeHandlers(tasksMod.Route).GET({
      request: new Request('http://localhost/api/tasks'),
    })
    const tasksBody = await tasksRes.json()
    expect(Array.isArray(tasksBody.tasks)).toBe(true)
  })

  it('keeps agent action and cli-agent compatibility endpoints JSON-only', async () => {
    const dispatchMod = await import('./agent-dispatch')
    const dispatchRes = await routeHandlers(dispatchMod.Route).POST({
      request: new Request('http://localhost/api/agent-dispatch', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionKey: 'builder-session',
          message: 'Do the task',
          agentId: 'builder',
          missionId: 'mission-1',
          idempotencyKey: 'dispatch-1',
        }),
      }),
    })
    const dispatchBody = await dispatchRes.json()
    expect(dispatchBody.ok).toBe(true)
    expect(dispatchBody.sessionKey).toBe('builder-session')

    const steerMod = await import('./agent-steer')
    const steerRes = await routeHandlers(steerMod.Route).POST({
      request: new Request('http://localhost/api/agent-steer', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionKey: 'builder-session',
          message: 'Please continue',
        }),
      }),
    })
    const steerBody = await steerRes.json()
    expect(steerBody.ok).toBe(true)

    const killMod = await import('./agent-kill')
    const killRes = await routeHandlers(killMod.Route).POST({
      request: new Request('http://localhost/api/agent-kill', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ sessionKey: 'builder-session' }),
      }),
    })
    const killBody = await killRes.json()
    expect(killBody.ok).toBe(true)

    const cliAgentsMod = await import('./cli-agents')
    const cliAgentsRes = await routeHandlers(cliAgentsMod.Route).GET({
      request: new Request('http://localhost/api/cli-agents'),
    })
    const cliAgentsBody = await cliAgentsRes.json()
    expect(cliAgentsBody.ok).toBe(true)
    expect(cliAgentsBody.agents).toEqual([])

    const cliKillMod = await import('./cli-agents/$pid/kill')
    const cliKillRes = await routeHandlers(cliKillMod.Route).POST({
      request: new Request('http://localhost/api/cli-agents/123/kill', {
        method: 'POST',
      }),
      params: { pid: '123' },
    })
    const cliKillBody = await cliKillRes.json()
    expect(cliKillBody.ok).toBe(true)
    expect(cliKillBody.pid).toBe('123')
  })
})
