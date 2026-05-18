import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/')({
  ssr: false,
  beforeLoad: function redirectToDispatcher() {
    throw redirect({
      to: '/dispatcher' as string,
      replace: true,
    })
  },
  component: function IndexRoute() {
    return null
  },
})
