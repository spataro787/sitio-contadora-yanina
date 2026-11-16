import type { RequestHandler } from 'express'
import { env } from '../config/env.js'
import { ApiError } from '../utils/apiError.js'

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS'])

export const requireTrustedOrigin: RequestHandler = (request, _response, next) => {
  const origin = request.get('origin')

  if (origin && env.allowedOrigins.includes(origin)) {
    next()
    return
  }

  if (
    !origin &&
    safeMethods.has(request.method) &&
    request.get('sec-fetch-site') === 'same-origin'
  ) {
    next()
    return
  }

  next(new ApiError(403, 'El origen de la solicitud no está autorizado.', 'ORIGIN_NOT_ALLOWED'))
}
