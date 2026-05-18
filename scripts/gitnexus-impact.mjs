#!/usr/bin/env node
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const wrapper =
  process.env.GITNEXUS_WRAPPER || '/Users/songsong/.codex/scripts/gitnexus-on-demand.sh'
const projectDir = process.cwd()
const args = process.argv.slice(2)
const knownCommands = new Set([
  'status',
  'query',
  'impact',
  'changes',
  'detect-changes',
  'doctor',
  'warmup',
])

function usage() {
  console.log(`Usage:
  npm run impact -- <query>
  npm run impact -- query <query>
  npm run impact -- impact <symbol-or-uid> [--depth 2]
  npm run impact -- changes [scope]
  npm run impact:changes

Examples:
  npm run impact -- send-stream
  npm run impact -- impact "Function:src/screens/chat/hooks/use-streaming-message.ts:startStreaming" --depth 2
  npm run impact -- changes all`)
}

function run(commandArgs) {
  if (!fs.existsSync(wrapper)) {
    console.error(`GitNexus wrapper missing: ${wrapper}`)
    process.exit(66)
  }
  const child = spawn(wrapper, commandArgs, {
    cwd: projectDir,
    env: process.env,
    stdio: 'inherit',
    shell: false,
  })
  child.on('exit', (code, signal) => {
    if (signal) {
      console.error(`GitNexus command terminated by ${signal}`)
      process.exit(1)
    }
    process.exit(code ?? 1)
  })
  child.on('error', (error) => {
    console.error(error.message)
    process.exit(1)
  })
}

if (args.length === 0 || args[0] === '-h' || args[0] === '--help') {
  usage()
  process.exit(0)
}

const first = args[0]
const command = knownCommands.has(first) ? first : 'query'
const rest = knownCommands.has(first) ? args.slice(1) : args

if (command === 'doctor' || command === 'warmup' || command === 'status') {
  run([command, projectDir])
} else if (command === 'query') {
  const query = rest.join(' ').trim()
  if (!query) {
    usage()
    process.exit(64)
  }
  run(['query', projectDir, query])
} else if (command === 'impact') {
  const target = rest[0]
  if (!target) {
    usage()
    process.exit(64)
  }
  run(['impact', projectDir, target, ...rest.slice(1)])
} else if (command === 'changes' || command === 'detect-changes') {
  const scope = rest[0] || 'all'
  run(['detect-changes', projectDir, scope, ...rest.slice(1)])
}
