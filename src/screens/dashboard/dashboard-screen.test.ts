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
