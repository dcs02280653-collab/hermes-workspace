import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/swarm2')({
  ssr: false,
  beforeLoad: function redirectToCanonicalSwarm() {
    throw redirect({
      to: '/swarm' as string,
      replace: true,
    })
  },
  component: function SwarmAliasRedirectRoute() {
    return null
  },
})
