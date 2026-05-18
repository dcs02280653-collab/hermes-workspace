import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('send-stream lifecycle contract', () => {
  it('keeps active-run persistence visible to both stream start and cancel callbacks', () => {
    const source = readFileSync('src/routes/api/send-stream.ts', 'utf8')
    const persistIndex = source.indexOf('const persistActiveRun =')
    const streamIndex = source.indexOf('const stream = new ReadableStream')
    const cancelIndex = source.indexOf('cancel() {')

    expect(persistIndex).toBeGreaterThan(-1)
    expect(streamIndex).toBeGreaterThan(-1)
    expect(cancelIndex).toBeGreaterThan(streamIndex)
    expect(persistIndex).toBeLessThan(streamIndex)
    expect(source.slice(cancelIndex)).toContain(
      'persistActiveRun((runSessionKey, activeId) =>',
    )
  })

  it('tracks keepalive and heartbeat timers outside start so cancel can clear them', () => {
    const source = readFileSync('src/routes/api/send-stream.ts', 'utf8')
    const streamIndex = source.indexOf('const stream = new ReadableStream')
    const startBody = source.slice(
      streamIndex,
      source.indexOf('cancel() {', streamIndex),
    )
    const cancelBody = source.slice(source.indexOf('cancel() {', streamIndex))

    expect(source).toContain(
      'let keepAliveTimer: ReturnType<typeof setInterval> | null = null',
    )
    expect(source).toContain(
      'let heartbeatTimer: ReturnType<typeof setInterval> | null = null',
    )
    expect(startBody).not.toContain(
      'let heartbeatTimer: ReturnType<typeof setInterval> | null = null',
    )
    expect(startBody).not.toContain(
      'let keepAliveTimer: ReturnType<typeof setInterval> | null = null',
    )
    expect(cancelBody).toContain('clearStreamTimers()')
  })

  it('does not drop activeRunId on browser cancel before backend completion callbacks run', () => {
    const source = readFileSync('src/routes/api/send-stream.ts', 'utf8')
    const streamIndex = source.indexOf('const stream = new ReadableStream')
    const cancelIndex = source.indexOf('cancel() {', streamIndex)
    const responseIndex = source.indexOf(
      'return new Response(stream',
      cancelIndex,
    )
    const cancelBody = source.slice(cancelIndex, responseIndex)

    expect(cancelBody).toContain('unregisterActiveSendRun(activeRunId)')
    expect(cancelBody).not.toContain('activeRunId = null')
  })

  it('turns empty portable upstream completions into explicit errors before assistant persistence', () => {
    const source = readFileSync('src/routes/api/send-stream.ts', 'utf8')
    const helperIndex = source.indexOf(
      'function createEmptyAssistantResponseError()',
    )
    const firstEmptyGuardIndex = source.indexOf(
      'throw createEmptyAssistantResponseError()',
    )
    const firstAssistantPersistIndex = source.indexOf(
      "role: 'assistant'",
      firstEmptyGuardIndex,
    )
    const secondEmptyGuardIndex = source.indexOf(
      'throw createEmptyAssistantResponseError()',
      firstEmptyGuardIndex + 1,
    )
    const secondAssistantPersistIndex = source.indexOf(
      "role: 'assistant'",
      secondEmptyGuardIndex,
    )

    expect(helperIndex).toBeGreaterThan(-1)
    expect(firstEmptyGuardIndex).toBeGreaterThan(helperIndex)
    expect(secondEmptyGuardIndex).toBeGreaterThan(firstEmptyGuardIndex)
    expect(firstAssistantPersistIndex).toBeGreaterThan(firstEmptyGuardIndex)
    expect(secondAssistantPersistIndex).toBeGreaterThan(secondEmptyGuardIndex)
  })

  it('marks likely auth failures for client-side reauthentication guidance', () => {
    const source = readFileSync('src/routes/api/send-stream.ts', 'utf8')
    const classifierIndex = source.indexOf(
      'function isLikelyAuthFailureMessage',
    )
    const portableErrorIndex = source.indexOf(
      "sendEvent('error'",
      classifierIndex,
    )
    const reauthAssignmentIndex = source.indexOf(
      'isLikelyAuthFailureMessage(errorMessage)',
      classifierIndex,
    )
    const portableErrorBody = source.slice(
      portableErrorIndex,
      source.indexOf('closeStream()', portableErrorIndex),
    )

    expect(classifierIndex).toBeGreaterThan(-1)
    expect(source.slice(classifierIndex, portableErrorIndex)).toContain(
      'empty assistant response',
    )
    expect(source.slice(classifierIndex, portableErrorIndex)).toContain(
      're-authenticate',
    )
    expect(reauthAssignmentIndex).toBeGreaterThan(classifierIndex)
    expect(reauthAssignmentIndex).toBeLessThan(portableErrorIndex)
    expect(portableErrorBody).toContain('reauthRequired')
  })
})
