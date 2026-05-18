import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'

export const Route = createFileRoute('/api/network-url')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url)
        const localUrl = `${url.protocol}//${url.host}`
        return json({ ok: true, url: localUrl, localUrl, networkUrl: localUrl })
      },
    },
  },
})
