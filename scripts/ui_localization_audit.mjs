import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'

const root = resolve(import.meta.dirname, '..')
const outDir = resolve(root, 'reports/ui-audit')
mkdirSync(outDir, { recursive: true })

const routes = [
  [
    'dashboard',
    'http://127.0.0.1:3000/dashboard',
    /今天让 Hermes|会话统计|工作台/,
  ],
  [
    'chat',
    'http://127.0.0.1:3000/chat/new',
    /把任务交给 Hermes|正在加载对话|会话统计/,
  ],
  ['swarm', 'http://127.0.0.1:3000/swarm', /多智能体团队|分派任务|会话统计/],
]

const routeCorePatterns = {
  dashboard: /今天让 Hermes 帮你推进什么？/,
  chat: /把任务交给 Hermes|直接说你想完成什么/,
  swarm: /多智能体团队|分派任务/,
}

const routeForbiddenPatterns = {
  dashboard: /Connecting to your backend|Welcome!|Let's connect|Auto-Start|manual setup/,
  chat: /Workspace Loading/,
  swarm: /Workspace Loading/,
}

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 1440, height: 980 },
})
const page = await context.newPage()
page.setDefaultTimeout(15_000)
page.setDefaultNavigationTimeout(15_000)
const results = []

for (const [name, url, readyPattern] of routes) {
  await page
    .goto(url, { waitUntil: 'commit', timeout: 30_000 })
    .catch(async () => {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
    })
  await page.evaluate(() => {
    localStorage.setItem('claude-theme', 'workspace-pro-light')
    localStorage.setItem('hermes-workspace-locale', 'zh')
    localStorage.setItem('claude-onboarding-complete', 'true')
    document.documentElement.setAttribute('data-theme', 'workspace-pro-light')
    document.documentElement.classList.remove('dark')
    document.documentElement.classList.add('light')
  })
  await page
    .reload({ waitUntil: 'commit', timeout: 30_000 })
    .catch(async () => {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 30_000 })
    })
  const readyTestId = {
    dashboard: 'dashboard-workbench-hero',
    chat: 'chat-empty-state',
    swarm: 'swarm-workbench',
  }[name]
  if (readyTestId) {
    await page
      .locator(`[data-testid=\"${readyTestId}\"]`)
      .waitFor({ state: 'visible', timeout: 20_000 })
      .catch(() => undefined)
  } else {
    await page
      .waitForFunction(
        (source) => new RegExp(source).test(document.body.innerText),
        readyPattern.source,
        { timeout: 15_000 },
      )
      .catch(() => undefined)
  }
  await page
    .locator('#splash-screen')
    .waitFor({ state: 'detached', timeout: 6_000 })
    .catch(() => undefined)
  await page.waitForTimeout(700)
  const text = await page
    .locator('body')
    .innerText({ timeout: 10_000 })
    .catch(() => '')
  const screenshot = resolve(outDir, `${name}-workspace-pro-light.png`)
  await page.screenshot({ path: screenshot, fullPage: true, timeout: 10_000 })
  const checks = {
    name,
    url,
    screenshot,
    hasChineseWorkbenchCopy:
      /总览|对话|托管|多智能体|任务看板|工作台|新建/.test(text),
    hasRouteCoreCopy: routeCorePatterns[name].test(text),
    hasBlockingOverlayCopy: routeForbiddenPatterns[name].test(text),
    hasOldLiteralTerms: /仪表板|配置文件|作业/.test(text),
    bodySample: text.replace(/\s+/g, ' ').slice(0, 500),
  }
  results.push(checks)
}

await browser.close()

const ok = results.every(
  (r) =>
    r.hasChineseWorkbenchCopy &&
    r.hasRouteCoreCopy &&
    !r.hasBlockingOverlayCopy &&
    !r.hasOldLiteralTerms,
)
const report = { ok, checkedAt: new Date().toISOString(), results }
writeFileSync(
  resolve(outDir, 'latest-ui-localization-audit.json'),
  JSON.stringify(report, null, 2),
)
console.log(JSON.stringify(report, null, 2))
if (!ok) process.exit(1)
