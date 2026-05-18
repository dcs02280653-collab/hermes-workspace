import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeHandlers } from './-test-route-handlers'

vi.mock('@tanstack/react-router', () => ({
  createFileRoute: (_path: string) => (opts: any) => opts,
}))

vi.mock('../../server/auth-middleware', () => ({
  isAuthenticated: () => true,
}))

const originalEnv = { ...process.env }
let tempRoot = ''

async function makeDir(...parts: Array<string>) {
  const dir = path.join(...parts)
  await fs.mkdir(dir, { recursive: true })
  return dir
}

beforeEach(async () => {
  vi.resetModules()
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-dispatcher-api-'))
  process.env = { ...originalEnv }
  process.env.HERMES_HOME = path.join(tempRoot, '.hermes')
  process.env.HERMES_WEBUI_DEFAULT_WORKSPACE = path.join(tempRoot, 'active')
  await fs.mkdir(process.env.HERMES_HOME, { recursive: true })
  await fs.mkdir(process.env.HERMES_WEBUI_DEFAULT_WORKSPACE, {
    recursive: true,
  })
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('/api/dispatcher-projects', () => {
  it('serves projects and persists preferences through PATCH', async () => {
    const project = await makeDir(tempRoot, 'project-a')
    await fs.writeFile(path.join(project, 'package.json'), '{}')

    const mod = await import('./dispatcher-projects')
    const patchRes = await routeHandlers(mod.Route).PATCH({
      request: new Request('http://localhost/api/dispatcher-projects', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ projectId: project, pinned: true }),
      }),
    })
    const patchBody = await patchRes.json()
    expect(patchBody.ok).toBe(true)
    expect(patchBody.preference.pinned).toBe(true)

    const getRes = await routeHandlers(mod.Route).GET({
      request: new Request('http://localhost/api/dispatcher-projects'),
    })
    const getBody = await getRes.json()
    expect(getBody.ok).toBe(true)
    expect(Array.isArray(getBody.projects)).toBe(true)
  })

  it('rejects malformed preference updates', async () => {
    const mod = await import('./dispatcher-projects')
    const res = await routeHandlers(mod.Route).PATCH({
      request: new Request('http://localhost/api/dispatcher-projects', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ pinned: true }),
      }),
    })
    expect(res.status).toBe(400)
  })
})
