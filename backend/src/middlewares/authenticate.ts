import type { RequestHandler } from 'express'
import jwt, { type JwtPayload } from 'jsonwebtoken'
import { env } from '../config/env.js'
import { ApiError } from '../utils/apiError.js'

export const authenticateAdmin: RequestHandler = (request, _response, next) => {
  const authorization = request.header('authorization')
  const token = authorization?.match(/^Bearer ([^\s]+)$/i)?.[1]

  if (!token) {
    next(new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED'))
    return
  }

  try {
    const payload = jwt.verify(token, env.SESSION_SECRET, {
      algorithms: ['HS256'],
      issuer: 'yanina-spataro-api',
      audience: 'yanina-spataro-admin',
    })
    if (
      typeof payload === 'string' ||
      typeof payload.sub !== 'string' ||
      payload.role !== 'admin'
    ) {
      throw new ApiError(401, 'La sesión no es válida.', 'INVALID_TOKEN')
    }

    request.adminUser = { id: payload.sub, role: 'admin' }
    next()
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(401, 'La sesión expiró o no es válida.', 'INVALID_TOKEN'))
  }
}
