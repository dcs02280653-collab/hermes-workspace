#!/usr/bin/env node
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const args = new Set(process.argv.slice(2))
const outputJson = args.has('--json')
const includeLive = args.has('--live')
const includeModelSmoke = args.has('--model-smoke')
const includeBrowserSmoke = args.has('--browser-smoke')
const includeDispatchSmoke = args.has('--dispatch-smoke')
const includeGitNexus = args.has('--gitnexus')
const baseUrl = readFlag('--base-url') || 'http://127.0.0.1:3000'

const results = []

function readFlag(name) {
  const argv = process.argv.slice(2)
  const index = argv.indexOf(name)
  if (index >= 0) return argv[index + 1] || ''
  const prefix = `${name}=`
  const match = argv.find((item) => item.startsWith(prefix))
  return match ? match.slice(prefix.length) : ''
}

function log(message) {
  if (!outputJson) console.log(message)
}

function record(name, status, detail = '') {
  results.push({ name, status, detail })
  if (outputJson) return
  const icon = status === 'pass' ? '✅' : status === 'skip' ? 'ℹ️' : '❌'
  console.log(`${icon} ${name}${detail ? ` — ${detail}` : ''}`)
}

function runCommand(name, command, commandArgs, options = {}) {
  return new Promise((resolve) => {
    const startedAt = Date.now()
    const child = spawn(command, commandArgs, {
      cwd: process.cwd(),
      env: process.env,
      stdio: ['ignore', 'pipe', 'pipe'],
      shell: false,
    })
    let stdout = ''
    let stderr = ''
    const timeoutMs = options.timeoutMs ?? 120_000
    const timer = setTimeout(() => {
      child.kill('SIGTERM')
    }, timeoutMs)
    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString()
      if (!outputJson && options.streamOutput) process.stdout.write(chunk)
    })
    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString()
      if (!outputJson && options.streamOutput) process.stderr.write(chunk)
    })
    child.on('close', (code, signal) => {
      clearTimeout(timer)
      const elapsed = Date.now() - startedAt
      const detail =
        code === 0
          ? `${elapsed}ms`
          : `exit=${code ?? signal}; ${stderr || stdout}`.slice(0, 500)
      record(name, code === 0 ? 'pass' : 'fail', detail)
      resolve(code === 0)
    })
    child.on('error', (error) => {
      clearTimeout(timer)
      record(name, 'fail', error.message)
      resolve(false)
    })
  })
}

async function fetchJson(name, url, validate) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(5000) })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const data = await response.json()
    const verdict = validate(data)
    if (verdict !== true) throw new Error(String(verdict))
    record(name, 'pass', url)
    return true
  } catch (error) {
    record(name, 'fail', error instanceof Error ? error.message : String(error))
    return false
  }
}

async function sendStreamSmoke() {
  try {
    const response = await fetch(`${baseUrl}/api/send-stream`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        message: '只回复 OK 两个字母。',
        sessionKey: 'mainline-regression-gate',
        provider: 'openai-codex',
        model: 'gpt-5.5',
        stream: true,
      }),
      signal: AbortSignal.timeout(45_000),
    })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    if (!response.body) throw new Error('response body missing')
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let text = ''
    for (let i = 0; i < 120; i += 1) {
      const { done, value } = await reader.read()
      if (done) break
      text += decoder.decode(value, { stream: true })
      if (text.includes('OK')) {
        record('model send-stream smoke', 'pass', 'received OK')
        return true
      }
    }
    throw new Error('OK not observed in stream')
  } catch (error) {
    record('model send-stream smoke', 'fail', error instanceof Error ? error.message : String(error))
    return false
  }
}

function findGitNexusCli() {
  if (process.env.GITNEXUS_CLI) {
    return ['node', [process.env.GITNEXUS_CLI]]
  }
  const npxRoot = path.join(os.homedir(), '.npm', '_npx')
  try {
    const candidates = fs
      .readdirSync(npxRoot)
      .map((entry) =>
        path.join(npxRoot, entry, 'node_modules', 'gitnexus', 'dist', 'cli', 'index.js'),
      )
      .filter((candidate) => fs.existsSync(candidate))
      .sort()
    const latest = candidates.at(-1)
    if (latest) return ['node', [latest]]
  } catch {}
  return ['npx', ['--yes', 'gitnexus']]
}

async function gitNexusStatus() {
  const [command, commandArgs] = findGitNexusCli()
  return runCommand(
    'GitNexus status',
    command,
    [...commandArgs, 'status'],
    { timeoutMs: 60_000 },
  )
}

let failed = false

log('Hermes Workspace mainline regression gate')
log(`baseUrl=${baseUrl}`)
log(
  [
    'default checks avoid model/API-token consumption',
    includeLive ? 'live HTTP checks enabled' : 'live HTTP checks skipped',
    includeBrowserSmoke ? 'Dispatcher browser smoke enabled' : 'Dispatcher browser smoke skipped',
    includeDispatchSmoke ? 'Dispatcher dispatch smoke enabled' : 'Dispatcher dispatch smoke skipped',
    includeModelSmoke ? 'model smoke enabled' : 'model smoke skipped',
    includeGitNexus ? 'GitNexus status enabled' : 'GitNexus status skipped',
  ].join(' · '),
)

failed =
  !(await runCommand('plan artifact guard', 'python3', [
    'scripts/hermes_plan_artifact_guard.py',
    'check',
  ])) || failed

failed =
  !(await runCommand('contract tests', 'npx', [
    'vitest',
    'run',
    'src/routes/api/-send-stream.test.ts',
    'src/routes/api/-provider-runtime-diagnostics.test.ts',
    'src/screens/settings/provider-runtime-diagnostics.test.ts',
    'src/screens/dashboard/dashboard-screen.test.ts',
  ])) || failed

failed =
  !(await runCommand('desktop shell smoke', 'node', [
    'scripts/desktop-shell-smoke.mjs',
  ])) || failed

if (includeLive) {
  failed =
    !(await fetchJson('provider diagnostics API', `${baseUrl}/api/provider-runtime-diagnostics`, (data) => {
      if (data?.summary?.status !== 'ok') return 'summary.status is not ok'
      if (!data?.active?.provider || !data?.active?.model) {
        return 'active provider/model missing'
      }
      return true
    })) || failed
}

if (includeModelSmoke) {
  if (!includeLive) {
    record('model send-stream smoke', 'fail', '--model-smoke requires --live')
    failed = true
  } else {
    failed = !(await sendStreamSmoke()) || failed
  }
}

if (includeBrowserSmoke || includeDispatchSmoke) {
  failed =
    !(await runCommand(
      includeDispatchSmoke
        ? 'Dispatcher UI dispatch smoke'
        : 'Dispatcher UI browser smoke',
      'node',
      [
        'scripts/dispatcher-ui-smoke.mjs',
        '--base-url',
        baseUrl,
        ...(includeDispatchSmoke ? ['--dispatch'] : []),
      ],
      { timeoutMs: includeDispatchSmoke ? 90_000 : 45_000 },
    )) || failed
}

if (includeGitNexus) {
  failed = !(await gitNexusStatus()) || failed
}

if (outputJson) {
  process.stdout.write(
    `${JSON.stringify(
      {
        ok: !failed,
        baseUrl,
        options: {
          live: includeLive,
          browserSmoke: includeBrowserSmoke,
          dispatchSmoke: includeDispatchSmoke,
          modelSmoke: includeModelSmoke,
          gitnexus: includeGitNexus,
        },
        results,
      },
      null,
      2,
    )}\n`,
  )
} else {
  console.log(failed ? 'Mainline regression gate failed' : 'Mainline regression gate passed')
}

process.exit(failed ? 1 : 0)
