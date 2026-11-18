import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listClients: vi.fn(),
  findClientById: vi.fn(),
  createClient: vi.fn(),
  updateClient: vi.fn(),
  listClientTaxObligations: vi.fn(),
  listTaxObligationPeriods: vi.fn(),
  findClientTaxObligation: vi.fn(),
  createClientTaxObligations: vi.fn(),
  createTaxObligationPeriod: vi.fn(),
  findTaxObligationPeriod: vi.fn(),
  updateTaxObligationPeriod: vi.fn(),
  listTaxObligationPeriodHistory: vi.fn(),
}))

vi.mock('../../../src/repositories/clientsRepository.js', () => ({
  listClients: mocks.listClients,
  findClientById: mocks.findClientById,
  createClient: mocks.createClient,
  updateClient: mocks.updateClient,
}))

vi.mock('../../../src/repositories/adminTaxObligationsRepository.js', () => ({
  listClientTaxObligations: mocks.listClientTaxObligations,
  listTaxObligationPeriods: mocks.listTaxObligationPeriods,
  findClientTaxObligation: mocks.findClientTaxObligation,
  createClientTaxObligations: mocks.createClientTaxObligations,
  createTaxObligationPeriod: mocks.createTaxObligationPeriod,
  findTaxObligationPeriod: mocks.findTaxObligationPeriod,
  updateTaxObligationPeriod: mocks.updateTaxObligationPeriod,
  listTaxObligationPeriodHistory: mocks.listTaxObligationPeriodHistory,
}))

vi.mock('../../../src/repositories/adminUsersRepository.js', () => ({
  findAdminByEmail: vi.fn(),
  findAdminById: vi.fn(),
  createAdmin: vi.fn(),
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
  markAdminNotificationRead: vi.fn(),
}))

import { app } from '../../../src/app.js'
import { ADMIN_SESSION_COOKIE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'

const adminId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'
const clientId = 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18'
const obligationId = '6b16cc28-0677-4aa3-96e4-4a83020ce6b8'
const periodId = '9c46bfde-9f4b-4bb5-b13a-6c8c8f4c2522'
const allowedOrigin = env.allowedOrigins[0]!
const client = {
  id: clientId,
  name: 'KANQUI SAS',
  cuit: '30718253426',
  email: null,
  phone: null,
  created_at: '2026-01-01T10:00:00.000Z',
  updated_at: '2026-01-01T10:00:00.000Z',
}
const obligation = {
  id: obligationId,
  clientId,
  name: 'DDJJ IVA',
  frequency: 'monthly',
  fiscalYearEndMonth: null,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
}
const period = {
  id: periodId,
  clientId,
  obligationId,
  obligationName: 'DDJJ IVA',
  frequency: 'monthly',
  period: '2026-03',
  dueDate: null,
  presentedOn: null,
  status: 'pending',
  observations: '',
  createdBy: adminId,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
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

function adminRequest(method: 'get' | 'post' | 'patch', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedOrigin)
    .set('Cookie', sessionCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listClients.mockResolvedValue([client])
  mocks.findClientById.mockResolvedValue(client)
  mocks.createClient.mockResolvedValue(client)
  mocks.updateClient.mockResolvedValue(client)
  mocks.listClientTaxObligations.mockResolvedValue([obligation])
  mocks.listTaxObligationPeriods.mockResolvedValue([period])
  mocks.findClientTaxObligation.mockResolvedValue(obligation)
  mocks.createClientTaxObligations.mockResolvedValue([obligation])
  mocks.createTaxObligationPeriod.mockResolvedValue(period)
  mocks.findTaxObligationPeriod.mockResolvedValue(period)
  mocks.updateTaxObligationPeriod.mockResolvedValue(period)
  mocks.listTaxObligationPeriodHistory.mockResolvedValue([])
})

describe('/api/admin/clients and fiscal obligations', () => {
  it('requires an authenticated, CSRF-protected admin session for mutations', async () => {
    const unauthenticated = await request(app)
      .post('/api/admin/clients')
      .set('Origin', allowedOrigin)
      .send({ name: 'KANQUI SAS' })
    expect(unauthenticated.status).toBe(401)

    const missingCsrf = await request(app)
      .post('/api/admin/clients')
      .set('Origin', allowedOrigin)
      .set('Cookie', sessionCookie())
      .send({ name: 'KANQUI SAS' })
    expect(missingCsrf.status).toBe(403)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('registers a client without requiring invented email or phone values', async () => {
    const response = await adminRequest('post', '/api/admin/clients')
      .send({ name: 'KANQUI SAS', cuit: '30-71825342-6' })

    expect(response.status).toBe(201)
    expect(response.body.data).toEqual(client)
    expect(mocks.createClient).toHaveBeenCalledWith({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })
  })

  it('rejects invalid client identifiers before writing', async () => {
    const response = await adminRequest('post', '/api/admin/clients')
      .send({ name: 'KANQUI SAS', cuit: '30-71825342-0' })
    expect(response.status).toBe(400)
    expect(mocks.createClient).not.toHaveBeenCalled()
  })

  it('lists clients and composes their fiscal obligations and periods', async () => {
    const clients = await adminRequest('get', '/api/admin/clients?page=1&limit=50')
    expect(clients.status).toBe(200)
    expect(clients.body.pagination).toEqual({ page: 1, limit: 50 })

    const obligations = await adminRequest('get', `/api/admin/clients/${clientId}/tax-obligations`)
    expect(obligations.status).toBe(200)
    expect(obligations.body.data).toEqual([{ ...obligation, periods: [period] }])
  })

  it('creates a batch of definitions atomically through the protected route', async () => {
    const response = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({
        obligations: [
          { name: 'DDJJ IVA', frequency: 'monthly' },
          { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
        ],
      })

    expect(response.status).toBe(201)
    expect(mocks.createClientTaxObligations).toHaveBeenCalledWith(clientId, [
      { name: 'DDJJ IVA', frequency: 'monthly', fiscalYearEndMonth: null },
      { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
    ])
  })

  it('creates a monthly period with empty dates and prevents false presentation', async () => {
    const created = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03' })
    expect(created.status).toBe(201)
    expect(mocks.createTaxObligationPeriod).toHaveBeenCalledWith(
      clientId,
      obligationId,
      { year: 2026, month: 3 },
      { period: '2026-03', dueDate: null, presentedOn: null, status: 'pending', observations: '' },
      adminId,
    )

    const falsePresentation = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-04', status: 'presented' })
    expect(falsePresentation.status).toBe(400)
    expect(mocks.createTaxObligationPeriod).toHaveBeenCalledOnce()
  })

  it('checks period frequency and exposes change history without writing to a different client', async () => {
    const mismatchedPeriod = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026' })
    expect(mismatchedPeriod.status).toBe(400)
    expect(mocks.createTaxObligationPeriod).not.toHaveBeenCalled()

    const history = await adminRequest('get', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}/history`)
    expect(history.status).toBe(200)
    expect(history.body).toEqual({ data: [] })
  })
})
