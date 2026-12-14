import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listServices: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  updateServiceActive: vi.fn(),
}))

vi.mock('../../../src/repositories/servicesRepository.js', () => ({
  listServices: mocks.listServices,
  createService: mocks.createService,
  updateService: mocks.updateService,
  updateServiceActive: mocks.updateServiceActive,
  isActiveService: vi.fn(),
}))

vi.mock('../../../src/repositories/adminUsersRepository.js', () => ({
  findAdminByEmail: vi.fn(),
  findAdminById: vi.fn(),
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

vi.mock('../../../src/repositories/inquiriesRepository.js', () => ({
  createInquiry: vi.fn(),
  createInquiryNote: vi.fn(),
  listInquiries: vi.fn(),
  updateInquiryStatus: vi.fn(),
}))

import { app } from '../../../src/app.js'
import { ADMIN_SESSION_COOKIE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'

const allowedOrigin = env.allowedOrigins[0]!
const adminId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'
const serviceId = 'e3c9b9ce-36ce-4b56-a09e-5effa5877ef0'
const service = {
  id: serviceId,
  name: 'IVA',
  description: 'Liquidación mensual',
  active: true,
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
}

function sessionCookie(claims: Record<string, unknown> = { role: 'admin' }, expiresIn: jwt.SignOptions['expiresIn'] = '1h') {
  const token = jwt.sign(claims, env.SESSION_SECRET, {
    algorithm: 'HS256',
    subject: adminId,
    expiresIn,
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
  return `${ADMIN_SESSION_COOKIE}=${token}`
}

function adminRequest(method: 'get' | 'post' | 'patch', path: string, authenticated = true) {
  let call = request(app)[method](path).set('Origin', allowedOrigin)
  if (authenticated) call = call.set('Cookie', sessionCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

function expectApiError(response: { status: number; body: unknown }, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.body).toMatchObject({ error: { code, message: expect.any(String) } })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listServices.mockResolvedValue([service])
  mocks.createService.mockImplementation(async (input: { name: string; description: string }) => ({
    ...service,
    ...input,
  }))
  mocks.updateService.mockImplementation(async (_id: string, input: Partial<typeof service>) => ({
    ...service,
    ...input,
  }))
  mocks.updateServiceActive.mockImplementation(async (_id: string, active: boolean) => ({
    ...service,
    active,
  }))
})

describe('/api/admin/services authorization and Origin/CSRF checks', () => {
  it('rejects unauthenticated access with the standard 401 response', async () => {
    const response = await adminRequest('get', '/api/admin/services', false)
    expectApiError(response, 401, 'UNAUTHENTICATED')
  })

  it('rejects invalid, expired, and wrong-role cookies', async () => {
    const tokens = [
      'invalid',
      sessionCookie({ role: 'admin' }, '-1s').split('=')[1]!,
      sessionCookie({ role: 'user' }).split('=')[1]!,
    ]

    for (const token of tokens) {
      const response = await request(app)
        .get('/api/admin/services')
        .set('Origin', allowedOrigin)
        .set('Cookie', `${ADMIN_SESSION_COOKIE}=${token}`)
      expectApiError(response, 401, 'INVALID_TOKEN')
    }
  })

  it.each([
    ['missing header', undefined],
    ['incorrect header', 'wrong'],
  ])('rejects a mutation with %s', async (_description, csrfHeader) => {
    let call = request(app)
      .post('/api/admin/services')
      .set('Origin', allowedOrigin)
      .set('Cookie', sessionCookie())
    if (csrfHeader !== undefined) call = call.set('X-CSRF-Protection', csrfHeader)
    const response = await call.send({ name: 'Nuevo', description: '' })
    expectApiError(response, 403, 'CSRF_HEADER_REQUIRED')
    expect(mocks.createService).not.toHaveBeenCalled()
  })

  it('rejects an untrusted Origin at CORS and a missing Origin at origin validation', async () => {
    const untrusted = await request(app)
      .post('/api/admin/services')
      .set('Origin', 'https://untrusted.example')
      .set('Cookie', sessionCookie())
      .set('X-CSRF-Protection', '1')
      .send({ name: 'Nuevo', description: '' })
    expectApiError(untrusted, 403, 'CORS_ORIGIN_DENIED')

    const missing = await request(app)
      .post('/api/admin/services')
      .set('Cookie', sessionCookie())
      .set('X-CSRF-Protection', '1')
      .send({ name: 'Nuevo', description: '' })
    expectApiError(missing, 403, 'ORIGIN_NOT_ALLOWED')
    expect(mocks.createService).not.toHaveBeenCalled()
  })
})

describe('GET /api/admin/services', () => {
  it('lists services for an authenticated request from an allowed Origin', async () => {
    const response = await adminRequest('get', '/api/admin/services')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ data: [service] })
    expect(mocks.listServices).toHaveBeenCalledOnce()
  })
})

describe('POST /api/admin/services', () => {
  it('creates a service with valid input', async () => {
    const response = await adminRequest('post', '/api/admin/services')
      .send({ name: 'IVA', description: 'Liquidación mensual' })

    expect(response.status).toBe(201)
    expect(response.body).toEqual({ data: service })
    expect(mocks.createService).toHaveBeenCalledWith({ name: 'IVA', description: 'Liquidación mensual' })
  })

  it.each([
    ['empty name', { name: '', description: '' }],
    ['missing name', { description: '' }],
    ['unexpected field', { name: 'Nuevo', description: '', active: true }],
  ])('rejects %s input', async (_description, body) => {
    const response = await adminRequest('post', '/api/admin/services').send(body)
    expectApiError(response, 400, 'VALIDATION_ERROR')
    expect(mocks.createService).not.toHaveBeenCalled()
  })

  it('maps a duplicate service name to 409', async () => {
    mocks.createService.mockRejectedValue({ code: '23505' })
    const response = await adminRequest('post', '/api/admin/services')
      .send({ name: 'IVA', description: '' })
    expectApiError(response, 409, 'SERVICE_NAME_CONFLICT')
  })

  it('returns a generic 500 response for an unexpected repository error', async () => {
    mocks.createService.mockRejectedValue(new Error('synthetic repository failure'))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await adminRequest('post', '/api/admin/services')
      .send({ name: 'IVA', description: '' })
    consoleError.mockRestore()
    expectApiError(response, 500, 'INTERNAL_SERVER_ERROR')
    expect(JSON.stringify(response.body)).not.toContain('synthetic repository failure')
  })
})

describe('PATCH /api/admin/services/:id', () => {
  it('updates a service with valid input', async () => {
    const response = await adminRequest('patch', `/api/admin/services/${serviceId}`)
      .send({ name: 'IVA anual' })

    expect(response.status).toBe(200)
    expect(response.body.data.name).toBe('IVA anual')
    expect(mocks.updateService).toHaveBeenCalledWith(serviceId, { name: 'IVA anual' })
  })

  it('rejects an invalid ID and empty update payload', async () => {
    const invalidId = await adminRequest('patch', '/api/admin/services/not-a-uuid').send({ name: 'IVA' })
    expectApiError(invalidId, 400, 'VALIDATION_ERROR')

    const emptyUpdate = await adminRequest('patch', `/api/admin/services/${serviceId}`).send({})
    expectApiError(emptyUpdate, 400, 'VALIDATION_ERROR')
    expect(mocks.updateService).not.toHaveBeenCalled()
  })

  it('returns 404 for a service that does not exist', async () => {
    mocks.updateService.mockResolvedValue(null)
    const response = await adminRequest('patch', `/api/admin/services/${serviceId}`)
      .send({ description: 'Actualizado' })
    expectApiError(response, 404, 'SERVICE_NOT_FOUND')
  })

  it('maps a duplicate name to 409', async () => {
    mocks.updateService.mockRejectedValue({ code: '23505' })
    const response = await adminRequest('patch', `/api/admin/services/${serviceId}`)
      .send({ name: 'Existente' })
    expectApiError(response, 409, 'SERVICE_NAME_CONFLICT')
  })
})

describe('PATCH /api/admin/services/:id/active', () => {
  it.each([true, false])('sets active=%s', async (active) => {
    const response = await adminRequest('patch', `/api/admin/services/${serviceId}/active`)
      .send({ active })

    expect(response.status).toBe(200)
    expect(response.body.data.active).toBe(active)
    expect(mocks.updateServiceActive).toHaveBeenCalledWith(serviceId, active)
  })

  it('rejects an invalid ID or non-boolean active field', async () => {
    const invalidId = await adminRequest('patch', '/api/admin/services/nope/active')
      .send({ active: false })
    expectApiError(invalidId, 400, 'VALIDATION_ERROR')

    const invalidValue = await adminRequest('patch', `/api/admin/services/${serviceId}/active`)
      .send({ active: 'false' })
    expectApiError(invalidValue, 400, 'VALIDATION_ERROR')
  })

  it('returns 404 when the service does not exist', async () => {
    mocks.updateServiceActive.mockResolvedValue(null)
    const response = await adminRequest('patch', `/api/admin/services/${serviceId}/active`)
      .send({ active: false })
    expectApiError(response, 404, 'SERVICE_NOT_FOUND')
  })
})
