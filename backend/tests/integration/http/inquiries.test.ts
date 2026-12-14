import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  createInquiry: vi.fn(),
  createInquiryNote: vi.fn(),
  listInquiries: vi.fn(),
  updateInquiryStatus: vi.fn(),
  isActiveService: vi.fn(),
}))

vi.mock('../../../src/repositories/inquiriesRepository.js', () => ({
  createInquiry: mocks.createInquiry,
  createInquiryNote: mocks.createInquiryNote,
  listInquiries: mocks.listInquiries,
  updateInquiryStatus: mocks.updateInquiryStatus,
}))

vi.mock('../../../src/repositories/servicesRepository.js', () => ({
  listServices: vi.fn(),
  createService: vi.fn(),
  updateService: vi.fn(),
  updateServiceActive: vi.fn(),
  isActiveService: mocks.isActiveService,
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

import { app } from '../../../src/app.js'
import { ADMIN_SESSION_COOKIE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'

const allowedOrigin = env.allowedOrigins[0]!
const adminId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'
const inquiryId = '2ca4b66c-64e1-4f58-bd16-0b9180ed7ad2'
const serviceId = 'e3c9b9ce-36ce-4b56-a09e-5effa5877ef0'
const validInquiry = {
  name: 'Ana Pérez',
  email: 'ANA@example.com',
  phone: '351 1234567',
  subject: 'Consulta impositiva',
  message: 'Necesito asesoramiento para mi actividad.',
}
const savedInquiry = { id: inquiryId, created_at: '2026-01-01T10:00:00.000Z' }
const inquiryRow = {
  id: inquiryId,
  subject: 'Consulta impositiva',
  message: 'Necesito asesoramiento para mi actividad.',
  status: 'pending',
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
  client_id: adminId,
  client_name: 'Ana Pérez',
  client_email: 'ana@example.com',
  client_phone: '351 1234567',
  service_id: null,
  service_name: null,
}

function sessionCookie() {
  const token = jwt.sign({ role: 'admin' }, env.SESSION_SECRET, {
    algorithm: 'HS256',
    subject: adminId,
    expiresIn: '1h',
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
  return `${ADMIN_SESSION_COOKIE}=${token}`
}

function adminGet(path: string) {
  return request(app)
    .get(path)
    .set('Origin', allowedOrigin)
    .set('Cookie', sessionCookie())
}

function adminMutate(method: 'post' | 'patch', path: string) {
  return request(app)
    [method](path)
    .set('Origin', allowedOrigin)
    .set('Cookie', sessionCookie())
    .set('X-CSRF-Protection', '1')
}

function expectApiError(response: { status: number; body: unknown }, status: number, code: string) {
  expect(response.status).toBe(status)
  expect(response.body).toMatchObject({ error: { code, message: expect.any(String) } })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.createInquiry.mockResolvedValue(savedInquiry)
  mocks.createInquiryNote.mockResolvedValue({
    id: '063c1a8a-0d7e-44a7-a6a8-a9f86bdf471b',
    inquiry_id: inquiryId,
    admin_user_id: adminId,
    note: 'Seguimiento realizado',
    created_at: '2026-01-01T11:00:00.000Z',
  })
  mocks.listInquiries.mockResolvedValue([inquiryRow])
  mocks.updateInquiryStatus.mockResolvedValue({
    id: inquiryId,
    status: 'responded',
    updated_at: '2026-01-01T12:00:00.000Z',
  })
  mocks.isActiveService.mockResolvedValue(true)
})

describe('POST /api/public/inquiries', () => {
  it('accepts a complete public inquiry and returns its receipt', async () => {
    const response = await request(app)
      .post('/api/public/inquiries')
      .send(validInquiry)

    expect(response.status).toBe(201)
    expect(response.body).toEqual({
      data: { id: inquiryId, createdAt: savedInquiry.created_at },
      message: 'Tu consulta se recibió correctamente.',
    })
    expect(mocks.createInquiry).toHaveBeenCalledWith({
      name: 'Ana Pérez',
      email: 'ana@example.com',
      phone: '351 1234567',
      subject: validInquiry.subject,
      message: validInquiry.message,
    })
  })

  it('accepts a valid service ID and rejects an unavailable service', async () => {
    const accepted = await request(app)
      .post('/api/public/inquiries')
      .send({ ...validInquiry, serviceId })
    expect(accepted.status).toBe(201)
    expect(mocks.createInquiry).toHaveBeenCalledWith(expect.objectContaining({ serviceId }))

    mocks.isActiveService.mockResolvedValue(false)
    const rejected = await request(app)
      .post('/api/public/inquiries')
      .send({ ...validInquiry, serviceId })
    expectApiError(rejected, 400, 'INVALID_SERVICE')
  })

  it.each([
    ['invalid email', { email: 'not-an-email' }],
    ['missing phone', { phone: undefined }],
    ['short subject', { subject: 'ab' }],
    ['short message', { message: 'short' }],
    ['invalid service ID', { serviceId: 'not-a-uuid' }],
  ])('returns 400 for %s', async (_description, changes) => {
    const body = Object.fromEntries(
      Object.entries({ ...validInquiry, ...changes }).filter(([, value]) => value !== undefined),
    )
    const response = await request(app).post('/api/public/inquiries').send(body)
    expectApiError(response, 400, 'VALIDATION_ERROR')
    expect(mocks.createInquiry).not.toHaveBeenCalled()
  })

  it('returns a generic 500 response for an unexpected repository error', async () => {
    mocks.createInquiry.mockRejectedValue(new Error('synthetic repository failure'))
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const response = await request(app).post('/api/public/inquiries').send(validInquiry)
    consoleError.mockRestore()
    expectApiError(response, 500, 'INTERNAL_SERVER_ERROR')
    expect(JSON.stringify(response.body)).not.toContain('synthetic repository failure')
  })
})

describe('GET /api/admin/inquiries', () => {
  it('lists inquiries with the endpoint defaults', async () => {
    const response = await adminGet('/api/admin/inquiries')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({
      data: [inquiryRow],
      pagination: { page: 1, limit: 20 },
    })
    expect(mocks.listInquiries).toHaveBeenCalledWith({ limit: 20, offset: 0, status: undefined })
  })

  it('applies status filter and page/limit as a repository offset', async () => {
    const response = await adminGet('/api/admin/inquiries?page=3&limit=10&status=in_progress')

    expect(response.status).toBe(200)
    expect(response.body.pagination).toEqual({ page: 3, limit: 10 })
    expect(mocks.listInquiries).toHaveBeenCalledWith({ limit: 10, offset: 20, status: 'in_progress' })
  })

  it.each([
    ['zero page', '?page=0'],
    ['invalid limit', '?limit=abc'],
    ['limit above maximum', '?limit=101'],
    ['unsupported status', '?status=archived'],
  ])('rejects %s query values', async (_description, query) => {
    const response = await adminGet(`/api/admin/inquiries${query}`)
    expectApiError(response, 400, 'VALIDATION_ERROR')
    expect(mocks.listInquiries).not.toHaveBeenCalled()
  })

  it('rejects unauthenticated listing', async () => {
    const response = await request(app)
      .get('/api/admin/inquiries')
      .set('Origin', allowedOrigin)
    expectApiError(response, 401, 'UNAUTHENTICATED')
  })
})

describe('PATCH /api/admin/inquiries/:id/status', () => {
  it('changes status for a valid request', async () => {
    const response = await adminMutate('patch', `/api/admin/inquiries/${inquiryId}/status`)
      .send({ status: 'responded' })

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual({
      id: inquiryId,
      status: 'responded',
      updated_at: '2026-01-01T12:00:00.000Z',
    })
    expect(mocks.updateInquiryStatus).toHaveBeenCalledWith(inquiryId, 'responded')
  })

  it.each([
    ['unsupported status', inquiryId, { status: 'archived' }],
    ['invalid ID', 'bad-id', { status: 'responded' }],
  ])('rejects %s', async (_description, id, body) => {
    const response = await adminMutate('patch', `/api/admin/inquiries/${id}/status`).send(body)
    expectApiError(response, 400, 'VALIDATION_ERROR')
    expect(mocks.updateInquiryStatus).not.toHaveBeenCalled()
  })

  it('returns 404 when the inquiry does not exist', async () => {
    mocks.updateInquiryStatus.mockResolvedValue(null)
    const response = await adminMutate('patch', `/api/admin/inquiries/${inquiryId}/status`)
      .send({ status: 'responded' })
    expectApiError(response, 404, 'INQUIRY_NOT_FOUND')
  })

  it('requires Origin and the CSRF header for state changes', async () => {
    const noOrigin = await request(app)
      .patch(`/api/admin/inquiries/${inquiryId}/status`)
      .set('Cookie', sessionCookie())
      .set('X-CSRF-Protection', '1')
      .send({ status: 'responded' })
    expectApiError(noOrigin, 403, 'ORIGIN_NOT_ALLOWED')

    const noCsrf = await request(app)
      .patch(`/api/admin/inquiries/${inquiryId}/status`)
      .set('Origin', allowedOrigin)
      .set('Cookie', sessionCookie())
      .send({ status: 'responded' })
    expectApiError(noCsrf, 403, 'CSRF_HEADER_REQUIRED')
  })
})

describe('POST /api/admin/inquiries/:id/notes', () => {
  it('creates a note for an authenticated admin', async () => {
    const response = await adminMutate('post', `/api/admin/inquiries/${inquiryId}/notes`)
      .send({ note: '  Seguimiento realizado  ' })

    expect(response.status).toBe(201)
    expect(response.body.data.note).toBe('Seguimiento realizado')
    expect(mocks.createInquiryNote).toHaveBeenCalledWith({
      inquiryId,
      adminUserId: adminId,
      note: 'Seguimiento realizado',
    })
  })

  it('rejects empty note content and invalid inquiry IDs', async () => {
    const empty = await adminMutate('post', `/api/admin/inquiries/${inquiryId}/notes`).send({ note: ' ' })
    expectApiError(empty, 400, 'VALIDATION_ERROR')

    const invalidId = await adminMutate('post', '/api/admin/inquiries/invalid/notes')
      .send({ note: 'Nota válida' })
    expectApiError(invalidId, 400, 'VALIDATION_ERROR')
    expect(mocks.createInquiryNote).not.toHaveBeenCalled()
  })

  it('returns 404 when the inquiry referenced by a note does not exist', async () => {
    mocks.createInquiryNote.mockRejectedValue({ code: '23503' })
    const response = await adminMutate('post', `/api/admin/inquiries/${inquiryId}/notes`)
      .send({ note: 'Nota válida' })
    expectApiError(response, 404, 'INQUIRY_NOT_FOUND')
  })
})
