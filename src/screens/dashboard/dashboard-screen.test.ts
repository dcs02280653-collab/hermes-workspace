import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('dashboard desktop today context contract', () => {
  it('keeps today context focused on actionable work, knowledge, and in-product recovery', () => {
    const source = readFileSync('src/screens/dashboard/dashboard-screen.tsx', 'utf8')
    expect(source).toContain("title=\"Today’s context\"")
    expect(source).toContain('Resolve blocked work')
    expect(source).toContain('Review queued work')
    expect(source).toContain('Open knowledge inbox')
    expect(source).toContain('label="Open tasks"')
    expect(source).toContain('label="Open knowledge"')
    expect(source).toContain("fetch('/api/swarm-missions?limit=20')")
    expect(source).toContain("fetch('/api/knowledge/list')")
  })
})

describe('dashboard desktop health launch-at-login contract', () => {
  it('surfaces launch-at-login state and toggle in desktop health', () => {
    const source = readFileSync('src/screens/dashboard/dashboard-screen.tsx', 'utf8')
    expect(source).toContain('Launch at login')
    expect(source).toContain('setOpenAtLogin')
    expect(source).toContain('Enable launch at login')
    expect(source).toContain('Disable launch at login')
  })
})

describe('dashboard mainline entry feedback contract', () => {
  it('shows immediate feedback while opening the mainline chat handoff', () => {
    const source = readFileSync('src/screens/dashboard/dashboard-screen.tsx', 'utf8')
    expect(source).toContain('isContinueMainlinePending')
    expect(source).toContain('正在打开主线…')
    expect(source).toContain('已开始切换到对话入口，正在准备上下文')
    expect(source).toContain('正在打开主线对话，已带入影响面扫描提示…')
    expect(source).toContain('window.setTimeout')
  })
})
