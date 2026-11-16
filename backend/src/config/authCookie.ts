import type { CookieOptions } from 'express'
import { env } from './env.js'

export const ADMIN_SESSION_COOKIE = 'yanina_admin_session'
export const ADMIN_SESSION_MAX_AGE = 8 * 60 * 60 * 1000

export const adminSessionCookieOptions: CookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === 'production',
  sameSite: 'lax',
  path: '/api',
  maxAge: ADMIN_SESSION_MAX_AGE,
}

export const adminSessionClearOptions: CookieOptions = {
  httpOnly: adminSessionCookieOptions.httpOnly,
  secure: adminSessionCookieOptions.secure,
  sameSite: adminSessionCookieOptions.sameSite,
  path: adminSessionCookieOptions.path,
}
