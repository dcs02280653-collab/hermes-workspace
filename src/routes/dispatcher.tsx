import { createFileRoute } from '@tanstack/react-router'

import { usePageTitle } from '@/hooks/use-page-title'
import { DispatcherScreen } from '@/screens/dispatcher/dispatcher-screen'

export const Route = createFileRoute('/dispatcher')({
  ssr: false,
  component: function DispatcherRoute() {
    usePageTitle('调度台')
    return <DispatcherScreen />
  },
})
