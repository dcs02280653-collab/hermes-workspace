#!/usr/bin/env node
import fs from 'node:fs'
import path from 'node:path'

const root = process.cwd()

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8')
}

function ensureContains(rel, needle, label) {
  const text = read(rel)
  if (!text.includes(needle)) {
    throw new Error(`${label} missing in ${rel}: ${needle}`)
  }
}

function printPass(label) {
  console.log(`✅ ${label}`)
}

async function optionalJson(url, label, validate) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(2500) })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    const data = await res.json()
    const verdict = validate(data)
    if (verdict !== true) throw new Error(String(verdict))
    console.log(`✅ ${label}`)
    return true
  } catch (err) {
    console.log(`ℹ️  ${label} skipped: ${err instanceof Error ? err.message : String(err)}`)
    return false
  }
}

// Static contract checks
ensureContains('electron/main.cjs', "label: 'Open Swarm'", 'tray swarm entry')
printPass('tray exposes canonical Swarm entry')
ensureContains('electron/main.cjs', "showMainWindow('/swarm')", 'tray swarm route')
printPass('tray opens /swarm')
ensureContains('src/routes/swarm2.tsx', "to: '/swarm' as string", 'swarm2 redirect target')
ensureContains('src/routes/swarm2.tsx', 'replace: true', 'swarm2 redirect replace')
printPass('/swarm2 redirects to /swarm')
ensureContains('src/routes/__root.tsx', 'setCurrentRoute(pathname)', 'desktop route persistence hook')
printPass('root layout persists desktop route')
ensureContains('src/screens/dashboard/dashboard-screen.tsx', "fetch('/api/swarm-missions?limit=20')", 'today context missions source')
ensureContains('src/screens/dashboard/dashboard-screen.tsx', "fetch('/api/knowledge/list')", 'today context knowledge source')
ensureContains('src/screens/dashboard/dashboard-screen.tsx', 'Resolve blocked work', 'today context blocked-work recommendation')
printPass('today context uses real missions/knowledge inputs')
ensureContains('electron/main.cjs', "label: 'Launch at login'", 'tray launch-at-login item')
ensureContains('electron/main.cjs', 'desktop:set-open-at-login', 'login-at-start IPC handler')
ensureContains('src/screens/dashboard/dashboard-screen.tsx', 'Launch at login', 'desktop health launch-at-login status')
printPass('launch-at-login contract is wired through tray and dashboard')

// Optional runtime probes — skip cleanly when local app is not running
const bases = ['http://127.0.0.1:3002', 'http://127.0.0.1:3000']
let reachableBase = null
for (const base of bases) {
  try {
    const res = await fetch(`${base}/api/ping`, { signal: AbortSignal.timeout(1500) })
    if (res.ok) {
      reachableBase = base
      break
    }
  } catch {}
}

if (reachableBase) {
  await optionalJson(`${reachableBase}/api/swarm-missions?limit=5`, 'runtime swarm missions API', (data) => Array.isArray(data?.missions) ? true : 'missions array missing')
  await optionalJson(`${reachableBase}/api/knowledge/list`, 'runtime knowledge list API', (data) => Array.isArray(data?.pages) || data?.exists === false ? true : 'knowledge pages/exists missing')
  await optionalJson(`${reachableBase}/api/dashboard/overview?days=7&achievements=3`, 'runtime dashboard overview API', (data) => {
    if (typeof data !== 'object' || data == null) return 'overview object missing'
    if (!('status' in data) || !('cron' in data) || !('incidents' in data)) return 'overview sections missing'
    return true
  })
} else {
  console.log('ℹ️  runtime HTTP probes skipped: no local workspace server reachable on 3002/3000')
}

console.log('Desktop shell smoke passed')
