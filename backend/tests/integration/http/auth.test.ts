import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findAdminByEmail: vi.fn(),
  findAdminById: vi.fn(),
  verifyPassword: vi.fn(),
  hashPassword: vi.fn(),
}))

vi.mock('../../../src/repositories/adminUsersRepository.js', () => ({
  findAdminByEmail: mocks.findAdminByEmail,
  findAdminById: mocks.findAdminById,
  createAdmin: vi.fn(),
}))

vi.mock('../../../src/repositories/clientsRepository.js', () => ({
  listClients: vi.fn(),
  findClientById: vi.fn(),
}))

vi.mock('../../../src/repositories/adminTaxObligationsRepository.js', () => ({
  listClientTaxObligations: vi.fn(),
  listTaxObligationPeriods: vi.fn(),
  findClientTaxObligation: vi.fn(),
  createClientTaxObligations: vi.fn(),
  createTaxObligationPeriod: vi.fn(),
  findTaxObligationPeriod: vi.fn(),
  updateTaxObligationPeriod: vi.fn(),
  listTaxObligationPeriodHistory: vi.fn(),
}))
vi.mock('../../../src/repositories/inquiriesRepository.js', () => ({
  createInquiry: vi.fn(),
  createInquiryNote: vi.fn(),
  listInquiries: vi.fn(),
  updateInquiryStatus: vi.fn(),
}))

vi.mock('../../../src/repositories/servicesRepository.js', () => ({
  listServices: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  updateServiceActive: vi.fn(),
  isActiveService: vi.fn(),
}))

vi.mock('../../../src/repositories/adminCalendarRepository.js', () => ({
  listCalendarEvents: vi.fn(),
  findCalendarEvent: vi.fn(),
  createCalendarEvent: vi.fn(),
  updateCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
  listCalendarClientOptions: vi.fn(),
  listDueAdminNotifications: vi.fn(),
  refreshDueAdminNotifications: vi.fn(),
  markAdminNotificationRead: vi.fn(),
}))

vi.mock('argon2', () => ({
  default: {
    verify: mocks.verifyPassword,
    hash: mocks.hashPassword,
  },
}))

import { app } from '../../../src/app.js'
import { ADMIN_SESSION_COOKIE, ADMIN_SESSION_MAX_AGE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'

const allowedOrigin = env.allowedOrigins[0]!
const admin = {
  id: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
  name: 'Admin de prueba',
  email: 'admin@example.test',
}
const adminWithHash = { ...admin, password_hash: 'synthetic-hash' }

function signSession(claims: Record<string, unknown> = { role: 'admin' }, expiresIn: jwt.SignOptions['expiresIn'] = '1h') {
  return jwt.sign(claims, env.SESSION_SECRET, {
    algorithm: 'HS256',
    subject: admin.id,
    expiresIn,
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
}

function cookiePair(setCookie: string[]) {
  const value = setCookie.find((cookie) => cookie.startsWith(`${ADMIN_SESSION_COOKIE}=`))
  expect(value).toBeDefined()
  return value!.split(';')[0]!
}

function expectApiError(response: { status: number; body: unknown }, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.body).toMatchObject({ error: { code, message: expect.any(String) } })
}

beforeEach(() => {
  mocks.findAdminByEmail.mockReset()
  mocks.findAdminById.mockReset()
  mocks.verifyPassword.mockReset()
  mocks.hashPassword.mockReset()
  mocks.findAdminByEmail.mockResolvedValue(adminWithHash)
  mocks.findAdminById.mockResolvedValue(admin)
  mocks.verifyPassword.mockResolvedValue(true)
})

describe('POST /api/auth/login', () => {
  it('sets the session cookie with the configured attributes and omits the JWT from JSON', async () => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', allowedOrigin)
      .send({ email: admin.email, password: 'synthetic-password' })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      data: { admin, expiresIn: ADMIN_SESSION_MAX_AGE / 1000 },
    })
    expect(JSON.stringify(response.body)).not.toContain('token')

    const rawCookies = response.headers['set-cookie']
    const cookie = Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : []
    const sessionCookie = cookie.find((value) => value.startsWith(`${ADMIN_SESSION_COOKIE}=`))
    expect(sessionCookie).toBeDefined()
    expect(sessionCookie).toMatch(/;\s*Path=\/api/i)
    expect(sessionCookie).toMatch(/;\s*HttpOnly/i)
    expect(sessionCookie).toMatch(/;\s*SameSite=Lax/i)
    expect(sessionCookie).toMatch(/;\s*Max-Age=28800/i)
    expect(sessionCookie).not.toMatch(/;\s*Secure/i)
  })

  it('rejects incorrect credentials with a controlled 401 response', async () => {
    mocks.verifyPassword.mockResolvedValue(false)
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', allowedOrigin)
      .send({ email: admin.email, password: 'incorrect' })

    expectApiError(response, 401, 'INVALID_CREDENTIALS')
  })

  it.each([
    ['invalid email', { email: 'not-an-email', password: 'synthetic-password' }],
    ['missing email', { password: 'synthetic-password' }],
    ['missing password', { email: admin.email }],
  ])('rejects %s input', async (_description, body) => {
    const response = await request(app)
      .post('/api/auth/login')
      .set('Origin', allowedOrigin)
      .send(body)

    expectApiError(response, 400, 'VALIDATION_ERROR')
  })

  it('rejects login from an untrusted Origin at CORS and missing Origin at origin validation', async () => {
    const untrusted = await request(app)
      .post('/api/auth/login')
      .set('Origin', 'https://untrusted.example')
      .send({ email: admin.email, password: 'synthetic-password' })
    expectApiError(untrusted, 403, 'CORS_ORIGIN_DENIED')

    const missing = await request(app)
      .post('/api/auth/login')
      .send({ email: admin.email, password: 'synthetic-password' })
    expectApiError(missing, 403, 'ORIGIN_NOT_ALLOWED')
  })
})

describe('GET /api/auth/session', () => {
  it('restores a session from a valid cookie and returns only public admin data', async () => {
    const response = await request(app)
      .get('/api/auth/session')
      .set('Origin', allowedOrigin)
      .set('Cookie', `${ADMIN_SESSION_COOKIE}=${signSession()}`)

    expect(response.status).toBe(200)
    expect(response.body.data.admin).toEqual(admin)
    expect(response.body.data.expiresIn).toBeGreaterThan(0)
    expect(JSON.stringify(response.body)).not.toContain('password_hash')
    expect(JSON.stringify(response.body)).not.toContain('token')
    expect(mocks.findAdminById).toHaveBeenCalledWith(admin.id)
  })

  it.each([
    ['no cookie', undefined],
    ['invalid cookie', 'not-a-jwt'],
    ['expired cookie', signSession({ role: 'admin' }, '-1s')],
    ['wrong role', signSession({ role: 'user' })],
  ])('rejects session request with %s', async (_description, token) => {
    let call = request(app).get('/api/auth/session').set('Origin', allowedOrigin)
    if (token) call = call.set('Cookie', `${ADMIN_SESSION_COOKIE}=${token}`)
    const response = await call

    expectApiError(response, 401, token === undefined ? 'UNAUTHENTICATED' : 'INVALID_TOKEN')
  })

  it('rejects the request when the Origin is absent', async () => {
    const response = await request(app)
      .get('/api/auth/session')
      .set('Cookie', `${ADMIN_SESSION_COOKIE}=${signSession()}`)

    expectApiError(response, 403, 'ORIGIN_NOT_ALLOWED')
  })
})

describe('POST /api/auth/logout', () => {
  it('clears the session cookie using the same scope and security attributes', async () => {
    const response = await request(app)
      .post('/api/auth/logout')
      .set('Origin', allowedOrigin)
      .set('X-CSRF-Protection', '1')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ data: { loggedOut: true } })
    const rawCookies = response.headers['set-cookie']
    const clearedCookie = (Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : [])
      .find((cookie) => cookie.startsWith(`${ADMIN_SESSION_COOKIE}=`))
    expect(clearedCookie).toBeDefined()
    expect(clearedCookie).toMatch(/;\s*Path=\/api/i)
    expect(clearedCookie).toMatch(/;\s*HttpOnly/i)
    expect(clearedCookie).toMatch(/;\s*SameSite=Lax/i)
    expect(clearedCookie).toMatch(/;\s*Expires=Thu, 01 Jan 1970/i)
    expect(clearedCookie).not.toMatch(/;\s*Secure/i)
  })

  it.each([
    ['missing anti-CSRF header', undefined],
    ['incorrect anti-CSRF header', 'wrong'],
  ])('rejects logout with %s', async (_description, csrfHeader) => {
    let call = request(app).post('/api/auth/logout').set('Origin', allowedOrigin)
    if (csrfHeader !== undefined) call = call.set('X-CSRF-Protection', csrfHeader)
    const response = await call

    expectApiError(response, 403, 'CSRF_HEADER_REQUIRED')
  })
})
