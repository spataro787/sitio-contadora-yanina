import type { RequestHandler } from 'express'

export function asyncHandler(controller: RequestHandler): RequestHandler {
  return (request, response, next) => {
    void Promise.resolve()
      .then(() => controller(request, response, next))
      .catch(next)
  }
}
