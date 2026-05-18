import fs from 'node:fs/promises'
import path from 'node:path'

import { dispatcherStateDir, sanitizeDispatcherId } from '../../dispatcher-state'
import type {
  DispatcherMissionEvidence,
  DispatcherMissionRun,
} from '../../dispatcher-missions'

export type DispatcherBrowserSmokeInput = {
  missionId: string
  url: string
  captureScreenshot?: boolean
}

export type DispatcherBrowserSmokeResult = {
  run: DispatcherMissionRun
  evidence: DispatcherMissionEvidence
  consoleErrors: Array<string>
  failedRequests: Array<string>
  screenshotPath?: string
}

function nowIso(): string {
  return new Date().toISOString()
}

function parseSafeHttpUrl(value: string): string {
  const parsed = new URL(value)
  if (!['http:', 'https:'].includes(parsed.protocol)) {
    throw new Error('Only http/https URLs are allowed')
  }
  parsed.username = ''
  parsed.password = ''
  return parsed.toString()
}

function clip(value: string, max = 1600): string {
  return value.length <= max ? value : `${value.slice(0, max - 20)}\n...[truncated]`
}

function browserArtifactDir(missionId: string): string {
  return path.join(
    dispatcherStateDir(),
    'browser-artifacts',
    sanitizeDispatcherId(missionId),
  )
}

export async function runDispatcherBrowserSmoke(
  input: DispatcherBrowserSmokeInput,
): Promise<DispatcherBrowserSmokeResult> {
  const safeUrl = parseSafeHttpUrl(input.url)
  const startedAt = nowIso()
  const consoleErrors: Array<string> = []
  const failedRequests: Array<string> = []
  let screenshotPath: string | undefined
  let status: DispatcherMissionRun['status'] = 'done'
  let summary = ''

  const { chromium } = await import('playwright')
  const browser = await chromium.launch({ headless: true })
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } })
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(clip(msg.text(), 500))
    })
    page.on('requestfailed', (request) => {
      const failure = request.failure()?.errorText || 'request failed'
      failedRequests.push(clip(`${request.method()} ${request.url()} — ${failure}`, 500))
    })

    await page.goto(safeUrl, { waitUntil: 'domcontentloaded', timeout: 20_000 })
    await page.waitForTimeout(1500)

    if (input.captureScreenshot !== false) {
      const dir = browserArtifactDir(input.missionId)
      await fs.mkdir(dir, { recursive: true })
      screenshotPath = path.join(dir, `browser-smoke-${Date.now()}.png`)
      await page.screenshot({ path: screenshotPath, fullPage: true })
    }

    summary = [
      `Browser smoke loaded ${safeUrl}`,
      `consoleErrors=${consoleErrors.length}`,
      `failedRequests=${failedRequests.length}`,
      screenshotPath ? `screenshot=${screenshotPath}` : 'screenshot=skipped',
      'No form submit/delete/purchase/permission action was executed.',
    ].join('\n')
  } catch (error) {
    status = 'failed'
    summary = error instanceof Error ? error.message : String(error)
  } finally {
    await browser.close().catch(() => {})
  }

  const finishedAt = nowIso()
  const run: DispatcherMissionRun = {
    id: `${input.missionId}-browser-smoke`,
    adapterId: 'browser',
    label: 'Browser / Chrome',
    status,
    task: `Headless browser smoke: ${safeUrl}`,
    rationale: 'Authorized low-risk page verification only; no submit or credential access.',
    evidence: summary,
    startedAt,
    finishedAt,
    updatedAt: finishedAt,
  }

  const evidence: DispatcherMissionEvidence = {
    id: `${input.missionId}-browser-smoke-evidence`,
    kind: screenshotPath ? 'screenshot' : 'browser',
    title: 'Browser smoke result',
    summary,
    uri: screenshotPath || safeUrl,
    createdAt: finishedAt,
    metadata: {
      adapterId: 'browser',
      url: safeUrl,
      consoleErrors: consoleErrors.length,
      failedRequests: failedRequests.length,
      secretSafe: true,
    },
  }

  return { run, evidence, consoleErrors, failedRequests, screenshotPath }
}
