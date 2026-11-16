import { describe, expect, it } from 'vitest'
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_MAX_AGE,
  adminSessionClearOptions,
  adminSessionCookieOptions,
} from '../../src/config/authCookie.js'

describe('admin session cookie configuration', () => {
  it('uses the established cookie name and eight-hour lifetime', () => {
    expect(ADMIN_SESSION_COOKIE).toBe('yanina_admin_session')
    expect(ADMIN_SESSION_MAX_AGE).toBe(8 * 60 * 60 * 1_000)
    expect(adminSessionCookieOptions.maxAge).toBe(ADMIN_SESSION_MAX_AGE)
  })

  it('sets the expected HttpOnly, SameSite, path, and test-environment Secure attributes', () => {
    expect(adminSessionCookieOptions).toMatchObject({
      httpOnly: true,
      sameSite: 'lax',
      path: '/api',
      secure: false,
    })
  })

  it('clears the cookie using the same scope and security attributes', () => {
    expect(adminSessionClearOptions).toMatchObject({
      httpOnly: adminSessionCookieOptions.httpOnly,
      sameSite: adminSessionCookieOptions.sameSite,
      path: adminSessionCookieOptions.path,
      secure: adminSessionCookieOptions.secure,
    })
    expect(adminSessionClearOptions).not.toHaveProperty('maxAge')
  })
})
