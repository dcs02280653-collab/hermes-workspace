#!/usr/bin/env node
import { chromium } from 'playwright'
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const args = process.argv.slice(2)
const dispatch = args.includes('--dispatch')
const outputJson = args.includes('--json')
const base = readFlag('--base-url') || process.env.BASE_URL || 'http://127.0.0.1:3345'
const objective =
  readFlag('--objective') ||
  process.env.DISPATCHER_SMOKE_OBJECTIVE ||
  'Smoke test only: verify Dispatcher can create a visible mission trace; do not modify files, do not publish, do not send external messages.'
const outDir = path.resolve('verification/dispatcher')
mkdirSync(outDir, { recursive: true })

function readFlag(name) {
  const index = args.indexOf(name)
  if (index >= 0) return args[index + 1] || ''
  const prefix = `${name}=`
  const match = args.find((item) => item.startsWith(prefix))
  return match ? match.slice(prefix.length) : ''
}

function isRelevant(url) {
  return (
    url.includes('/api/auth-check') ||
    url.includes('/api/connection-status') ||
    url.includes('/api/files') ||
    url.includes('/api/sessions') ||
    url.includes('/api/skills') ||
    url.includes('/api/provider-usage') ||
    url.includes('/api/conductor-spawn') ||
    url.includes('/api/dispatcher')
  )
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1440, height: 980 } })
const events = []

page.on('console', (msg) => {
  events.push({
    type: 'console',
    level: msg.type(),
    text: msg.text(),
    location: msg.location(),
  })
})
page.on('pageerror', (err) =>
  events.push({ type: 'pageerror', text: err.stack || err.message }),
)
page.on('requestfailed', (req) => {
  if (!isRelevant(req.url())) return
  events.push({
    type: 'requestfailed',
    url: req.url(),
    method: req.method(),
    failure: req.failure()?.errorText,
  })
})
page.on('response', (res) => {
  if (!isRelevant(res.url())) return
  events.push({ type: 'response', url: res.url(), status: res.status() })
})

try {
  await page.goto(`${base}/`, { waitUntil: 'domcontentloaded' })
  await page.waitForURL('**/dispatcher', { timeout: 10_000 })
  await page.waitForFunction(
    () =>
      (document.body?.innerText || '').includes('请输入 Hermes 要调度的任务') ||
      (document.body?.innerText || '').includes('描述你要完成的目标') ||
      (document.body?.innerText || '').includes('我要让 Hermes 做什么'),
    { timeout: 15_000 },
  )
  await page.waitForFunction(
    () => {
      const text = document.body?.innerText || ''
      const startButton = [...document.querySelectorAll('button')].find((button) =>
        button.textContent?.includes('开始调度'),
      )
      return (
        !text.includes('正在连接后端服务') &&
        !text.includes('先连接你的后端服务') &&
        Boolean(startButton) &&
        !startButton.disabled
      )
    },
    { timeout: 20_000 },
  )

  if (dispatch) {
    await page
      .locator('textarea:not(.xterm-helper-textarea)')
      .first()
      .fill(objective)
    await page.getByRole('button', { name: /开始调度/ }).click()
    await page.waitForFunction(
      () => {
        const text = document.body?.innerText || ''
        return (
          text.includes('Codex') &&
          text.includes('Terminal') &&
          text.includes('Finder') &&
          text.includes('Memory') &&
          text.includes('Trae CN') &&
          (text.includes('Dispatch accepted') || text.includes('Codex draft generated'))
        )
      },
      { timeout: 30_000 },
    )
  } else {
    await page.waitForTimeout(1500)
  }

  const state = await page.evaluate(async ({ dispatch }) => {
    const text = document.body?.innerText || ''
    const responses = {}
    for (const url of [
      '/api/auth-check',
      '/api/connection-status',
      '/api/provider-usage',
      '/api/dispatcher-projects',
      '/api/dispatcher/adapters',
    ]) {
      try {
        const res = await fetch(url, { cache: 'no-store' })
        let body = null
        try {
          body = await res.clone().json()
        } catch {}
        responses[url] = { ok: res.ok, status: res.status, body }
      } catch (e) {
        responses[url] = { error: String(e?.message || e) }
      }
    }
    const startButton = [...document.querySelectorAll('button')].find((button) =>
      button.textContent?.includes('开始调度'),
    )
    return {
      dispatch,
      href: location.href,
      title: document.title,
      bodyPrefix: text.slice(0, 1600),
      hasStartupOverlay:
        text.includes('正在连接后端服务') || text.includes('先连接你的后端服务'),
      hasMissionInput:
        text.includes('请输入 Hermes 要调度的任务') ||
        text.includes('描述你要完成的目标') ||
        text.includes('我要让 Hermes 做什么'),
      hasStartDispatch: text.includes('开始调度'),
      startDispatchDisabled: Boolean(startButton?.disabled),
      hasProjectSelected: !startButton?.disabled,
      hasAdapterRegistry: text.includes('Adapter Registry') || text.includes('高级能力与风险门禁'),
      hasAgentActivity: /agent\s+activity/i.test(text),
      hasFilesPrefetch: performance
        .getEntriesByType('resource')
        .some((entry) =>
          String(entry.name).includes(
            '/api/files?action=list&maxDepth=5&maxEntries=2500',
          ),
        ),
      hasDispatchEvidence: dispatch
        ? ['Codex', 'Terminal', 'Finder', 'Memory', 'Trae CN'].every((label) =>
            text.includes(label),
          )
        : false,
      hasApprovalGate: dispatch
        ? text.includes('批准并记录') &&
          (text.includes('高风险动作已暂停') || text.includes('需要你介入'))
        : false,
      responses,
    }
  }, { dispatch })

  const suffix = dispatch ? 'dispatcher-ui-dispatch-smoke' : 'dispatcher-ui-smoke-fixed'
  await page.screenshot({ path: path.join(outDir, `${suffix}.png`), fullPage: true })
  writeFileSync(path.join(outDir, `${suffix}.json`), JSON.stringify({ state, events }, null, 2))

  const badRelevantResponses = events.filter(
    (event) =>
      event.type === 'response' &&
      event.status >= 400 &&
      !String(event.url).includes('/api/auth-check'),
  )
  const relevantConsoleErrors = events.filter((event) => {
    if (event.type !== 'console' || event.level !== 'error') return false
    if (String(event.text).includes('the server responded with a status of')) {
      return false
    }
    return true
  })
  const failedRequests = events.filter(
    (event) =>
      event.type === 'requestfailed' && !String(event.url).includes('/api/auth-check'),
  )
  const failures = []
  if (!state.href.endsWith('/dispatcher')) failures.push(`unexpected URL: ${state.href}`)
  if (state.hasStartupOverlay) failures.push('startup overlay still visible')
  if (!state.hasMissionInput) failures.push('mission input missing')
  if (!state.hasStartDispatch) failures.push('start dispatch button missing')
  if (state.startDispatchDisabled) failures.push('start dispatch button is disabled')
  if (!state.hasProjectSelected) failures.push('default project selection missing')
  if (!state.hasAdapterRegistry) failures.push('adapter registry text missing')
  if (!state.hasAgentActivity) failures.push('agent activity text missing')
  if (state.hasFilesPrefetch) failures.push('search files prefetch still runs while modal is closed')
  if (dispatch && !state.hasDispatchEvidence) failures.push('dispatch adapter evidence missing')
  if (dispatch && !state.hasApprovalGate) failures.push('approval gate actions missing')
  if (badRelevantResponses.length) {
    failures.push(
      `bad relevant responses: ${badRelevantResponses
        .map((event) => `${event.status} ${event.url}`)
        .join(' | ')}`,
    )
  }
  if (relevantConsoleErrors.length) {
    failures.push(
      `console errors: ${relevantConsoleErrors.map((event) => event.text).join(' | ')}`,
    )
  }
  if (failedRequests.length) {
    failures.push(
      `failed relevant requests: ${failedRequests
        .map((event) => `${event.method} ${event.url} ${event.failure}`)
        .join(' | ')}`,
    )
  }

  const result = { ok: failures.length === 0, failures, state, events }
  process.stdout.write(`${JSON.stringify(result, null, outputJson ? 2 : 0)}\n`)
  await browser.close()
  if (failures.length) process.exit(1)
} catch (error) {
  await page
    .screenshot({ path: path.join(outDir, 'dispatcher-ui-smoke-error.png'), fullPage: true })
    .catch(() => undefined)
  await browser.close()
  throw error
}
