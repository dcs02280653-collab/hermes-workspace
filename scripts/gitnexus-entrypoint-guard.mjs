#!/usr/bin/env node
import fs from 'node:fs'

const failures = []
const mainlinePath = 'scripts/mainline-regression-gate.mjs'
const packagePath = 'package.json'
const wrapperPath =
  process.env.GITNEXUS_WRAPPER || '/Users/songsong/.codex/scripts/gitnexus-on-demand.sh'

function requireText(filePath, expected) {
  const text = fs.readFileSync(filePath, 'utf8')
  if (!text.includes(expected)) {
    failures.push(`${filePath} missing expected text: ${expected}`)
  }
  return text
}

const mainline = requireText(mainlinePath, 'gitnexus-on-demand.sh')
const packageJson = JSON.parse(fs.readFileSync(packagePath, 'utf8'))

if (mainline.includes("'.npm', '_npx'") || mainline.includes('npxRoot')) {
  failures.push(`${mainlinePath} must not discover GitNexus from ~/.npm/_npx directly`)
}

if (
  mainline.includes("'npx', ['--yes', 'gitnexus']") ||
  mainline.includes('"npx", ["--yes", "gitnexus"]') ||
  mainline.includes('npx --yes gitnexus')
) {
  failures.push(`${mainlinePath} must not call npx gitnexus directly`)
}

if (!packageJson.scripts?.['check:impact']?.includes('--gitnexus')) {
  failures.push('package.json check:impact must run the mainline gate with --gitnexus')
}

if (packageJson.scripts?.impact !== 'node scripts/gitnexus-impact.mjs') {
  failures.push('package.json impact must delegate to scripts/gitnexus-impact.mjs')
}

if (!fs.existsSync(wrapperPath)) {
  failures.push(`GitNexus wrapper missing: ${wrapperPath}`)
}

if (failures.length) {
  console.error('GitNexus entrypoint guard failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log(`GitNexus entrypoint guard passed: ${wrapperPath}`)
