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
  listTaxDueDateSuggestions: vi.fn(),
  listTaxDueDateSuggestionEvents: vi.fn(),
  findTaxDueDateSuggestion: vi.fn(),
  createArcaDueDateSuggestion: vi.fn(),
  createTestFixtureDueDateSuggestion: vi.fn(),
  updateArcaObligationMapping: vi.fn(),
  getCurrentDatabaseName: vi.fn(),
  confirmArcaDueDateSuggestion: vi.fn(),
  rejectArcaDueDateSuggestion: vi.fn(),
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
  listTaxDueDateSuggestions: mocks.listTaxDueDateSuggestions,
  listTaxDueDateSuggestionEvents: mocks.listTaxDueDateSuggestionEvents,
  findTaxDueDateSuggestion: mocks.findTaxDueDateSuggestion,
  createArcaDueDateSuggestion: mocks.createArcaDueDateSuggestion,
  createTestFixtureDueDateSuggestion: mocks.createTestFixtureDueDateSuggestion,
  updateArcaObligationMapping: mocks.updateArcaObligationMapping,
  getCurrentDatabaseName: mocks.getCurrentDatabaseName,
  confirmArcaDueDateSuggestion: mocks.confirmArcaDueDateSuggestion,
  rejectArcaDueDateSuggestion: mocks.rejectArcaDueDateSuggestion,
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
  refreshDueAdminNotifications: vi.fn(),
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
  arcaTaxIdentifier: null,
  arcaTaxName: null,
  arcaRegime: null,
  arcaSourceUrl: null,
  arcaRequiresCuitEnding: null,
  arcaMappedBy: null,
  arcaMappedAt: null,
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
  isTestFixture: false,
  createdBy: adminId,
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
}
const dueDateSuggestion = {
  id: 'fe8ce70d-c8f9-4c65-89a8-48ad404a44d1',
  clientId,
  clientName: 'KANQUI SAS',
  obligationId,
  obligationName: 'DDJJ IVA',
  frequency: 'monthly',
  fiscalYear: 2026,
  fiscalMonth: 3,
  suggestedDueDate: '2026-04-15',
  source: 'arca_official',
  sourceUrl: 'https://www.arca.gob.ar/vencimientos/',
  sourceRecordKey: 'arca-iva-2026-03',
  sourceTaxIdentifier: 'IVA_GENERAL',
  sourceTaxName: 'IVA',
  sourceDescription: 'Declaración jurada mensual de IVA',
  cuitEnding: 6,
  sourceData: { fecha: '2026-04-15' },
  consultedAt: '2026-04-01T10:00:00.000Z',
  status: 'pending',
  reviewedBy: null,
  reviewedAt: null,
  reviewNotes: '',
  confirmedPeriodId: null,
  createdAt: '2026-04-01T10:00:00.000Z',
  updatedAt: '2026-04-01T10:00:00.000Z',
}
const dueDateSuggestionEvent = {
  id: '6490db80-ddf2-4c81-b99f-45ea6f38a9bb',
  suggestionId: dueDateSuggestion.id,
  clientId,
  eventType: 'created',
  actorType: 'system',
  actorAdminId: null,
  actorAdminEmail: null,
  occurredAt: '2026-04-01T10:00:00.000Z',
  previousStatus: null,
  newStatus: 'pending',
  relatedSuggestionId: null,
  periodId: null,
  metadata: { sourceRecordKey: 'arca-iva-2026-03' },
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

function adminRequest(method: 'get' | 'post' | 'patch' | 'put', path: string) {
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
  mocks.listTaxDueDateSuggestions.mockResolvedValue([dueDateSuggestion])
  mocks.getCurrentDatabaseName.mockResolvedValue('yanina_spataro_review')
  mocks.createArcaDueDateSuggestion.mockResolvedValue(dueDateSuggestion)
  mocks.createTestFixtureDueDateSuggestion.mockResolvedValue({
    ...dueDateSuggestion,
    source: 'test_fixture',
    sourceUrl: 'https://example.test/fixtures/arca-suggestion/test',
    sourceTaxIdentifier: 'TEST_FIXTURE',
    sourceTaxName: 'PRUEBA — NO OFICIAL',
    sourceDescription: 'Test fixture',
    cuitEnding: null,
    sourceData: { fixture: true },
  })
  mocks.updateArcaObligationMapping.mockResolvedValue(obligation)
  mocks.listTaxDueDateSuggestionEvents.mockResolvedValue([dueDateSuggestionEvent])
  mocks.findTaxDueDateSuggestion.mockResolvedValue(dueDateSuggestion)
  mocks.confirmArcaDueDateSuggestion.mockResolvedValue({
    ...dueDateSuggestion,
    status: 'confirmed',
    reviewedBy: adminId,
    reviewedAt: '2026-04-02T10:00:00.000Z',
    confirmedPeriodId: periodId,
  })
  mocks.rejectArcaDueDateSuggestion.mockResolvedValue({
    ...dueDateSuggestion,
    status: 'rejected',
    reviewedBy: adminId,
    reviewedAt: '2026-04-02T10:00:00.000Z',
    reviewNotes: 'Fecha no coincide con documentación.',
  })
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

  it('requires authentication to read suggestion audit history', async () => {
    const response = await request(app)
      .get(`/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}/history`)
      .set('Origin', allowedOrigin)
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
    expect(mocks.listTaxDueDateSuggestionEvents).not.toHaveBeenCalled()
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

  it('lists and reads ARCA suggestions with validated optional filters', async () => {
    const listed = await adminRequest('get', '/api/admin/tax-due-date-suggestions?clientId=' + clientId + '&obligationId=' + obligationId + '&fiscalYear=2026&fiscalMonth=3&status=pending')
    expect(listed.status).toBe(200)
    expect(listed.body.data).toEqual([dueDateSuggestion])
    expect(mocks.listTaxDueDateSuggestions).toHaveBeenCalledWith({
      clientId,
      obligationId,
      fiscalYear: 2026,
      fiscalMonth: 3,
      status: 'pending',
      includeTestFixtures: false,
    }, false)

    const found = await adminRequest('get', `/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}`)
    expect(found.status).toBe(200)
    expect(found.body.data).toEqual(dueDateSuggestion)
    expect(mocks.findTaxDueDateSuggestion).toHaveBeenCalledWith(dueDateSuggestion.id, undefined, false)

    const history = await adminRequest('get', `/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}/history`)
    expect(history.status).toBe(200)
    expect(history.body.data).toEqual([dueDateSuggestionEvent])
    expect(mocks.listTaxDueDateSuggestionEvents).toHaveBeenCalledWith(dueDateSuggestion.id, false)
  })

  it('confirms suggestions using only the authenticated administrator', async () => {
    const invalid = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}/confirm`)
      .send({ reviewedBy: 'another-admin', reviewedAt: '2026-04-01T10:00:00Z', confirmedPeriodId: periodId })
    expect(invalid.status).toBe(400)
    expect(mocks.confirmArcaDueDateSuggestion).not.toHaveBeenCalled()

    const confirmed = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}/confirm`)
      .send({})
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data).toMatchObject({
      status: 'confirmed',
      reviewedBy: adminId,
      confirmedPeriodId: periodId,
    })
    expect(mocks.confirmArcaDueDateSuggestion).toHaveBeenCalledWith(dueDateSuggestion.id, adminId)
  })

  it('rejects suggestions with notes and supports supervised official registration', async () => {
    const rejected = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${dueDateSuggestion.id}/reject`)
      .send({ reviewNotes: 'Fecha no coincide con documentación.' })
    expect(rejected.status).toBe(200)
    expect(rejected.body.data).toMatchObject({
      status: 'rejected',
      reviewedBy: adminId,
      reviewNotes: 'Fecha no coincide con documentación.',
    })
    expect(mocks.rejectArcaDueDateSuggestion).toHaveBeenCalledWith(
      dueDateSuggestion.id,
      adminId,
      'Fecha no coincide con documentación.',
    )

    const consultedAt = new Date(Date.now() - 60_000).toISOString()
    const created = await adminRequest(
      'post',
      `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/arca-suggestions`,
    ).send({
      frequency: 'monthly',
      fiscalYear: 2026,
      fiscalMonth: 3,
      suggestedDueDate: '2026-04-15',
      sourceUrl: 'https://www.arca.gob.ar/vencimientos/iva/',
      consultedAt,
      sourceRecordKey: 'iva-2026-03-cuit-6',
      sourceTaxIdentifier: 'IVA_GENERAL',
      sourceTaxName: 'IVA',
      sourceDescription: 'Declaración jurada mensual de IVA',
      cuitEnding: 6,
      sourceData: {
        originalText: 'IVA 2026-03 vence 2026-04-15 CUIT 6',
        queriedTax: 'IVA',
        period: '2026-03',
        dueDate: '2026-04-15',
        cuitEnding: 6,
      },
    })
    expect(created.status).toBe(201)
    expect(mocks.createArcaDueDateSuggestion).toHaveBeenCalledWith(
      expect.objectContaining({
        clientId,
        obligationId,
        sourceTaxIdentifier: 'IVA_GENERAL',
      }),
      { type: 'admin', adminUserId: adminId },
    )
  })

  it('updates the obligation-specific mapping through an authenticated admin endpoint', async () => {
    const response = await adminRequest(
      'patch',
      `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/arca-mapping`,
    ).send({
      taxIdentifier: 'IVA_GENERAL',
      taxName: 'IVA',
      regime: null,
      sourceUrl: 'https://www.arca.gob.ar/iva/',
      requiresCuitEnding: true,
    })
    expect(response.status).toBe(200)
    expect(mocks.updateArcaObligationMapping).toHaveBeenCalledWith(
      clientId,
      obligationId,
      expect.objectContaining({ taxIdentifier: 'IVA_GENERAL' }),
      adminId,
    )
  })

  it('rejects fixture registration unless the separate fixture flag is enabled', async () => {
    if (env.ARCA_TEST_FIXTURES_ENABLED) return
    const response = await adminRequest(
      'post',
      `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/arca-suggestions/test-fixtures`,
    ).send({
      frequency: 'monthly',
      fiscalYear: 2026,
      fiscalMonth: 3,
      suggestedDueDate: '2026-04-15',
      fixtureLabel: 'web acceptance test',
    })
    expect(response.status).toBe(403)
    expect(mocks.createTestFixtureDueDateSuggestion).not.toHaveBeenCalled()
  })

  it('only registers fixtures on the isolated test database and keeps them visibly non-official', async () => {
    const previousFlag = env.ARCA_TEST_FIXTURES_ENABLED
    env.ARCA_TEST_FIXTURES_ENABLED = true
    mocks.getCurrentDatabaseName.mockResolvedValue('yanina_spataro_test')
    try {
      const response = await adminRequest(
        'post',
        `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/arca-suggestions/test-fixtures`,
      ).send({
        frequency: 'monthly',
        fiscalYear: 2026,
        fiscalMonth: 3,
        suggestedDueDate: '2026-04-15',
        fixtureLabel: 'Aceptación web Agustin',
      })
      expect(response.status).toBe(201)
      expect(response.body.data).toMatchObject({
        source: 'test_fixture',
        sourceTaxName: 'PRUEBA — NO OFICIAL',
        sourceUrl: expect.stringMatching(/^https:\/\/example\.test\//),
        sourceData: { fixture: true },
      })
      expect(mocks.createTestFixtureDueDateSuggestion).toHaveBeenCalledWith(
        clientId,
        obligationId,
        expect.objectContaining({ fixtureLabel: 'Aceptación web Agustin' }),
        { type: 'admin', adminUserId: adminId },
      )
    } finally {
      env.ARCA_TEST_FIXTURES_ENABLED = previousFlag
    }
  })

})
