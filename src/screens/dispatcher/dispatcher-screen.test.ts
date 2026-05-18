import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

describe('DispatcherScreen mainline UX contract', () => {
  it('keeps Dispatcher as the primary task flow and avoids empty-project flicker copy', () => {
    const source = readFileSync(
      'src/screens/dispatcher/dispatcher-screen.tsx',
      'utf8',
    )
    const components = readFileSync(
      'src/screens/dispatcher/dispatcher-components.tsx',
      'utf8',
    )
    const utils = readFileSync(
      'src/screens/dispatcher/dispatcher-utils.ts',
      'utf8',
    )
    const combined = `${source}\n${components}\n${utils}`
    expect(combined).toContain('选择项目 → 输入目标 → 审批风险 → 查看证据')
    expect(source).toContain('selectDefaultProjectId')
    expect(source).toContain('PROJECT_SELECTION_EMPTY_GRACE_MS')
    expect(source).toContain('missionProjectLabel')
    expect(source).toContain('正在识别项目…')
    expect(combined).toContain('等待任务目标')
    expect(source).toContain('approvalRequests')
    expect(combined).toContain('批准并记录')
    expect(source).toContain('/api/dispatcher/approvals/')
    expect(combined).toContain('开始调度')
    expect(combined).toContain('生成 Goal Draft')
    expect(combined).toContain('运行只读检查')
    expect(combined).toContain('验证当前入口')
    expect(combined).toContain('Automation / Cron')
    expect(combined).toContain('高级工具入口')
    expect(combined).toContain('Model Config')
  })
})
