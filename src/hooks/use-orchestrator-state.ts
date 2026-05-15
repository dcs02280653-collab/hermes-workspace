import { useMemo } from 'react'
import type { AgentActivity } from '@/stores/chat-activity-store'
import { useChatActivityStore } from '@/stores/chat-activity-store'

export type OrchestratorState = AgentActivity

type OrchestratorInfo = {
  state: OrchestratorState
  label: string
}

const LABELS: Record<AgentActivity, string> = {
  idle: '空闲',
  reading: '读取中…',
  thinking: '思考中…',
  responding: '回复中…',
  'tool-use': '调用工具中…',
  orchestrating: '调度智能体中…',
}

export function useOrchestratorState(): OrchestratorInfo {
  const activity = useChatActivityStore((s) => s.activity)

  return useMemo(
    () => ({
      state: activity,
      label: LABELS[activity],
    }),
    [activity],
  )
}
