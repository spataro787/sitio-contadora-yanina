import type { RequestHandler } from 'express'
import jwt from 'jsonwebtoken'
import { ADMIN_SESSION_COOKIE } from '../config/authCookie.js'
import { env } from '../config/env.js'
import { ApiError } from '../utils/apiError.js'

export const authenticateAdmin: RequestHandler = (request, _response, next) => {
  const token = request.cookies?.[ADMIN_SESSION_COOKIE]

  if (!token || typeof token !== 'string') {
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
      payload.role !== 'admin' ||
      typeof payload.exp !== 'number'
    ) {
      throw new ApiError(401, 'La sesión no es válida.', 'INVALID_TOKEN')
    }

    request.adminUser = { id: payload.sub, role: 'admin', expiresAt: payload.exp * 1000 }
    next()
  } catch (error) {
    next(error instanceof ApiError ? error : new ApiError(401, 'La sesión expiró o no es válida.', 'INVALID_TOKEN'))
  }
}
