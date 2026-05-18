import { createServer } from 'node:http'
import fs from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { runDispatcherBrowserSmoke } from './browser-smoke'
import type { Server } from 'node:http'

const originalEnv = { ...process.env }
let tempRoot = ''
let server: Server | null = null
let url = ''

beforeEach(async () => {
  tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'hermes-browser-smoke-'))
  process.env = { ...originalEnv, HERMES_HOME: path.join(tempRoot, '.hermes') }
  await fs.mkdir(process.env.HERMES_HOME!, { recursive: true })
  server = createServer((_req, res) => {
    res.writeHead(200, { 'content-type': 'text/html' })
    res.end('<html><body><h1>Dispatcher Smoke</h1></body></html>')
  })
  await new Promise<void>((resolve) => server!.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  if (!address || typeof address === 'string') throw new Error('server address unavailable')
  url = `http://127.0.0.1:${address.port}/`
})

afterEach(async () => {
  process.env = { ...originalEnv }
  await new Promise<void>((resolve) => server?.close(() => resolve()))
  server = null
  await fs.rm(tempRoot, { recursive: true, force: true })
})

describe('dispatcher browser smoke adapter', () => {
  it('loads a page and saves a screenshot artifact', async () => {
    const result = await runDispatcherBrowserSmoke({ missionId: 'browser-test', url })
    expect(result.run.status).toBe('done')
    expect(result.consoleErrors).toHaveLength(0)
    expect(result.screenshotPath).toBeTruthy()
    await expect(fs.stat(result.screenshotPath!)).resolves.toBeTruthy()
  }, 30_000)
})
