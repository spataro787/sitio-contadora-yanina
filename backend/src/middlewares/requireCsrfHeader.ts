import type { RequestHandler } from 'express'
import { ApiError } from '../utils/apiError.js'

const mutatingMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export const requireCsrfHeader: RequestHandler = (request, _response, next) => {
  if (mutatingMethods.has(request.method) && request.get('x-csrf-protection') !== '1') {
    next(new ApiError(403, 'Falta la protección CSRF requerida.', 'CSRF_HEADER_REQUIRED'))
    return
  }

  next()
}
