import type { RequestHandler } from 'express'
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE, adminSessionClearOptions, adminSessionCookieOptions } from '../config/authCookie.js'
import { loginSchema } from '../schemas/authSchemas.js'
import { authenticateAdmin as login, getAdminSession as loadAdminSession } from '../services/authService.js'
import { ApiError } from '../utils/apiError.js'
import { parseInput } from '../utils/validate.js'

export const loginAdmin: RequestHandler = async (request, response) => {
  const input = parseInput(loginSchema, request.body)
  const session = await login(input.email, input.password)
  response.cookie(ADMIN_SESSION_COOKIE, session.token, adminSessionCookieOptions)
  response.status(200).json({
    data: {
      admin: session.admin,
      expiresIn: ADMIN_SESSION_MAX_AGE / 1000,
    },
  })
}

export const getAdminSession: RequestHandler = async (request, response) => {
  const adminId = request.adminUser?.id
  if (!adminId) throw new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED')
  const session = await loadAdminSession(adminId)
  response.status(200).json({
    data: {
      admin: session.admin,
      expiresIn: getRemainingSessionSeconds(request.adminUser?.expiresAt),
    },
  })
}

export const logoutAdmin: RequestHandler = (_request, response) => {
  response.clearCookie(ADMIN_SESSION_COOKIE, adminSessionClearOptions)
  response.status(200).json({ data: { loggedOut: true } })
}

function getRemainingSessionSeconds(expiresAt: number | undefined) {
  if (!expiresAt) return 0
  return Math.max(0, Math.floor((expiresAt - Date.now()) / 1000))
}
