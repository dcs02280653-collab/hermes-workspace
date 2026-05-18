type RouteHandler = (ctx: any) => Response | Promise<Response>

type RouteHandlerMap = Record<string, RouteHandler>

type RouteLike<THandlers extends RouteHandlerMap> = {
  server?: { handlers?: THandlers }
  options?: { server?: { handlers?: THandlers } }
}

export function routeHandlers<THandlers extends RouteHandlerMap = RouteHandlerMap>(
  route: unknown,
): THandlers {
  const routeLike = route as RouteLike<THandlers>
  const handlers = routeLike.server?.handlers ?? routeLike.options?.server?.handlers
  if (!handlers) throw new Error('Route server handlers unavailable')
  return handlers
}
