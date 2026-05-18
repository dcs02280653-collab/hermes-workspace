import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('DispatcherScreen mainline UX contract', () => {
  it('keeps Dispatcher as the primary task flow and avoids empty-project flicker copy', () => {
    const source = readFileSync('src/screens/dispatcher/dispatcher-screen.tsx', 'utf8')
    expect(source).toContain('选择项目 → 输入目标 → 审批风险 → 查看证据')
    expect(source).toContain('selectDefaultProjectId')
    expect(source).toContain('PROJECT_SELECTION_EMPTY_GRACE_MS')
    expect(source).toContain('missionProjectLabel')
    expect(source).toContain('正在识别项目…')
    expect(source).toContain('等待任务目标')
    expect(source).toContain('approvalRequests')
    expect(source).toContain('批准并记录')
    expect(source).toContain('/api/dispatcher/approvals/')
    expect(source).toContain('开始调度')
  })
})
