import type { Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { describe, expect, it, vi } from 'vitest'
import { ADMIN_SESSION_COOKIE } from '../../src/config/authCookie.js'
import { authenticateAdmin } from '../../src/middlewares/authenticate.js'
import { requireCsrfHeader } from '../../src/middlewares/requireCsrfHeader.js'
import { requireTrustedOrigin } from '../../src/middlewares/requireTrustedOrigin.js'
import { ApiError } from '../../src/utils/apiError.js'

const testSessionSecret = 'test-only-session-secret-not-for-production'

function createRequest(method: string, headers: Record<string, string> = {}) {
  return {
    method,
    get: (name: string) => headers[name.toLowerCase()],
  } as Request
}

function authenticateWithCookie(token?: unknown) {
  const request = {
    cookies: token === undefined ? {} : { [ADMIN_SESSION_COOKIE]: token },
  } as unknown as Request
  const next = vi.fn()
  authenticateAdmin(request, {} as Response, next)
  return { request, next }
}

function createSessionToken(
  claims: { role: string },
  expiresIn: jwt.SignOptions['expiresIn'] = '1h',
) {
  return jwt.sign(claims, testSessionSecret, {
    algorithm: 'HS256',
    subject: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
    expiresIn,
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
}

describe('authenticateAdmin', () => {
  it('rejects a request without the session cookie', () => {
    const { next } = authenticateWithCookie()

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      code: 'UNAUTHENTICATED',
    }))
  })

  it('rejects a malformed session cookie', () => {
    const { next } = authenticateWithCookie('invalid-token')

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    }))
  })

  it('rejects a correctly signed token with a non-admin role', () => {
    const { next } = authenticateWithCookie(createSessionToken({ role: 'user' }))

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    }))
  })

  it('rejects an expired session token', () => {
    const { next } = authenticateWithCookie(createSessionToken({ role: 'admin' }, '-1s'))

    expect(next).toHaveBeenCalledWith(expect.objectContaining({
      statusCode: 401,
      code: 'INVALID_TOKEN',
    }))
  })

  it('attaches the public admin identity from a valid session token', () => {
    const { request, next } = authenticateWithCookie(createSessionToken({ role: 'admin' }))

    expect(next).toHaveBeenCalledWith()
    expect(request.adminUser).toMatchObject({
      id: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
      role: 'admin',
    })
    expect(request.adminUser?.expiresAt).toBeGreaterThan(Date.now())
  })
})

describe('requireCsrfHeader', () => {
  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])(
    'rejects %s without the required CSRF header',
    (method) => {
      const next = vi.fn()
      requireCsrfHeader(createRequest(method), {} as never, next)

      expect(next).toHaveBeenCalledWith(expect.objectContaining({
        statusCode: 403,
        code: 'CSRF_HEADER_REQUIRED',
      }))
    },
  )

  it('allows a mutating request carrying the required CSRF header', () => {
    const next = vi.fn()
    requireCsrfHeader(
      createRequest('PATCH', { 'x-csrf-protection': '1' }),
      {} as never,
      next,
    )

    expect(next).toHaveBeenCalledWith()
  })

  it('does not require the CSRF header for safe methods', () => {
    const next = vi.fn()
    requireCsrfHeader(createRequest('GET'), {} as never, next)

    expect(next).toHaveBeenCalledWith()
  })
})

describe('requireTrustedOrigin', () => {
  it('allows a configured Origin', () => {
    const next = vi.fn()
    requireTrustedOrigin(
      createRequest('POST', { origin: 'http://localhost:5173' }),
      {} as never,
      next,
    )

    expect(next).toHaveBeenCalledWith()
  })

  it.each([
    ['untrusted origin', { origin: 'https://untrusted.example' }, 'POST'],
    ['missing origin for mutation', {}, 'POST'],
    ['missing origin without same-origin fetch metadata', {}, 'GET'],
  ])('rejects %s', (_description, headers, method) => {
    const next = vi.fn()
    requireTrustedOrigin(createRequest(method, headers), {} as never, next)

    expect(next).toHaveBeenCalledWith(expect.any(ApiError))
    expect(next.mock.calls[0]?.[0]).toMatchObject({
      statusCode: 403,
      code: 'ORIGIN_NOT_ALLOWED',
    })
  })

  it('allows a safe same-origin request when the browser omits Origin', () => {
    const next = vi.fn()
    requireTrustedOrigin(
      createRequest('GET', { 'sec-fetch-site': 'same-origin' }),
      {} as never,
      next,
    )

    expect(next).toHaveBeenCalledWith()
  })
})
