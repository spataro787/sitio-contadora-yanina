import jwt from 'jsonwebtoken'
import request from 'supertest'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  listCalendarEvents: vi.fn(),
  findCalendarEvent: vi.fn(),
  createCalendarEvent: vi.fn(),
  updateCalendarEvent: vi.fn(),
  deleteCalendarEvent: vi.fn(),
  listCalendarClientOptions: vi.fn(),
  listDueAdminNotifications: vi.fn(),
  refreshDueAdminNotifications: vi.fn(),
  markAdminNotificationRead: vi.fn(),
  listAllTaxObligationDueDates: vi.fn(),
}))

vi.mock('../../../src/repositories/adminCalendarRepository.js', () => mocks)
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
  listAllTaxObligationDueDates: mocks.listAllTaxObligationDueDates,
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

import { app } from '../../../src/app.js'
import { ADMIN_SESSION_COOKIE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'

const adminId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'
const eventId = 'af5e8328-3035-49e3-81d0-46891157a6dc'
const notificationId = '659187b6-389a-440e-ad43-2b4d95eeb56a'
const allowedOrigin = env.allowedOrigins[0]!
const event = {
  id: eventId,
  title: 'Reunión de seguimiento',
  description: '',
  eventType: 'appointment',
  startsAt: '2099-04-04T15:00:00.000Z',
  endsAt: '2099-04-04T16:00:00.000Z',
  allDay: false,
  status: 'pending',
  clientId: null,
  clientName: null,
  reminderType: 'none',
  customReminderAt: null,
  taxType: null,
  taxAgency: null,
  taxPeriod: null,
  createdAt: '2099-01-01T10:00:00.000Z',
  updatedAt: '2099-01-01T10:00:00.000Z',
}
const validInput = {
  title: event.title,
  description: '',
  eventType: 'appointment',
  startsAt: '2099-04-04T12:00:00-03:00',
  endsAt: '2099-04-04T13:00:00-03:00',
  allDay: false,
  status: 'pending',
  clientId: null,
  reminderType: 'none',
  customReminderAt: null,
  taxType: null,
  taxAgency: null,
  taxPeriod: null,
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

function adminRequest(method: 'get' | 'post' | 'patch' | 'delete', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedOrigin)
    .set('Cookie', sessionCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.listCalendarEvents.mockResolvedValue([event])
  mocks.findCalendarEvent.mockResolvedValue(event)
  mocks.createCalendarEvent.mockResolvedValue(event)
  mocks.updateCalendarEvent.mockResolvedValue(event)
  mocks.deleteCalendarEvent.mockResolvedValue(true)
  mocks.listCalendarClientOptions.mockResolvedValue([{ id: adminId, name: 'Cliente de prueba' }])
  mocks.listDueAdminNotifications.mockResolvedValue([])
  mocks.refreshDueAdminNotifications.mockResolvedValue([])
  mocks.markAdminNotificationRead.mockResolvedValue({ id: notificationId, readAt: '2099-01-01T10:00:00.000Z' })
  mocks.listAllTaxObligationDueDates.mockResolvedValue([])
})

describe('/api/admin/calendar authorization and validation', () => {
  it('rejects unauthenticated access even with a trusted Origin', async () => {
    const response = await request(app)
      .get('/api/admin/calendar/events?from=2099-04-01T00%3A00%3A00Z&to=2099-04-08T00%3A00%3A00Z')
      .set('Origin', allowedOrigin)

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('lists events in an explicit time range without generating reminders', async () => {
    const response = await adminRequest('get', '/api/admin/calendar/events?from=2099-04-01T00%3A00%3A00Z&to=2099-04-08T00%3A00%3A00Z')

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual([event])
    expect(mocks.listDueAdminNotifications).not.toHaveBeenCalled()
    expect(mocks.refreshDueAdminNotifications).not.toHaveBeenCalled()
    expect(mocks.listCalendarEvents).toHaveBeenCalledWith(
      '2099-04-01T00:00:00Z',
      '2099-04-08T00:00:00Z',
    )
    expect(mocks.listAllTaxObligationDueDates).toHaveBeenCalledWith(
      '2099-04-01T00:00:00Z',
      '2099-04-08T00:00:00Z',
    )
  })

  it('shows confirmed fiscal periods as read-only calendar items, not manual events', async () => {
    mocks.listAllTaxObligationDueDates.mockResolvedValue([{
      id: 'tax-period-id',
      obligationId: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
      clientId: 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18',
      clientName: 'KANQUI SAS',
      cuit: '30718253426',
      obligationName: 'DDJJ IVA',
      frequency: 'monthly',
      period: '2099-03',
      dueDate: '2099-04-04',
      status: 'pending',
      observations: '',
    }])

    const response = await adminRequest('get', '/api/admin/calendar/events?from=2099-04-01T00%3A00%3A00Z&to=2099-04-08T00%3A00%3A00Z')
    expect(response.status).toBe(200)
    expect(response.body.data).toContainEqual(expect.objectContaining({
      id: 'tax-due-tax-period-id',
      title: 'DDJJ IVA — KANQUI SAS',
      startsAt: '2099-04-04T12:00:00.000Z',
      readOnly: true,
      source: 'tax_obligation',
    }))
    expect(mocks.createCalendarEvent).not.toHaveBeenCalled()
  })

  it('requires a valid strict range and strict event payload', async () => {
    const invalidRange = await adminRequest('get', '/api/admin/calendar/events?from=2099-04-08T00%3A00%3A00Z&to=2099-04-01T00%3A00%3A00Z')
    expect(invalidRange.status).toBe(400)
    expect(invalidRange.body.error.code).toBe('VALIDATION_ERROR')

    const invalidEvent = await adminRequest('post', '/api/admin/calendar/events')
      .send({ ...validInput, unexpected: true })
    expect(invalidEvent.status).toBe(400)
    expect(invalidEvent.body.error.code).toBe('VALIDATION_ERROR')
    expect(mocks.createCalendarEvent).not.toHaveBeenCalled()
  })

  it('accepts optional tax details for deadlines and rejects them on other event types', async () => {
    const deadlineInput = {
      ...validInput,
      eventType: 'deadline',
      endsAt: null,
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
    }
    const created = await adminRequest('post', '/api/admin/calendar/events').send(deadlineInput)
    expect(created.status).toBe(201)
    expect(mocks.createCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({
        eventType: 'deadline',
        taxType: 'IVA',
        taxAgency: 'ARCA',
        taxPeriod: '2026-10',
      }),
      adminId,
    )

    const invalid = await adminRequest('post', '/api/admin/calendar/events')
      .send({ ...validInput, taxType: 'IVA' })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR')
  })

  it('requires clearing tax details when an edited deadline becomes another event type', async () => {
    mocks.findCalendarEvent.mockResolvedValue({
      ...event,
      eventType: 'deadline',
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
    })
    mocks.updateCalendarEvent.mockResolvedValue({ ...event, eventType: 'task' })

    const invalid = await adminRequest('patch', `/api/admin/calendar/events/${eventId}`)
      .send({ eventType: 'task' })
    expect(invalid.status).toBe(400)
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR')
    expect(mocks.updateCalendarEvent).not.toHaveBeenCalled()

    const updated = await adminRequest('patch', `/api/admin/calendar/events/${eventId}`)
      .send({ eventType: 'task', taxType: null, taxAgency: null, taxPeriod: null })
    expect(updated.status).toBe(200)
    expect(mocks.updateCalendarEvent).toHaveBeenCalledWith(
      eventId,
      expect.objectContaining({ taxType: null, taxAgency: null, taxPeriod: null }),
    )
  })

  it('creates, edits, and deletes an event with CSRF protection', async () => {
    const created = await adminRequest('post', '/api/admin/calendar/events').send(validInput)
    expect(created.status).toBe(201)
    expect(mocks.createCalendarEvent).toHaveBeenCalledWith(
      expect.objectContaining({ title: event.title, startsAt: validInput.startsAt }),
      adminId,
    )

    const updated = await adminRequest('patch', `/api/admin/calendar/events/${eventId}`)
      .send({ status: 'completed' })
    expect(updated.status).toBe(200)
    expect(mocks.updateCalendarEvent).toHaveBeenCalledWith(
      eventId,
      expect.objectContaining({ status: 'completed' }),
    )

    const removed = await adminRequest('delete', `/api/admin/calendar/events/${eventId}`)
    expect(removed.status).toBe(204)
    expect(mocks.deleteCalendarEvent).toHaveBeenCalledWith(eventId)
  })

  it('requires the CSRF header for deletion and advertises DELETE in CORS', async () => {
    const response = await request(app)
      .delete(`/api/admin/calendar/events/${eventId}`)
      .set('Origin', allowedOrigin)
      .set('Cookie', sessionCookie())
    expect(response.status).toBe(403)
    expect(response.body.error.code).toBe('CSRF_HEADER_REQUIRED')
    expect(mocks.deleteCalendarEvent).not.toHaveBeenCalled()

    const preflight = await request(app)
      .options(`/api/admin/calendar/events/${eventId}`)
      .set('Origin', allowedOrigin)
      .set('Access-Control-Request-Method', 'DELETE')
      .set('Access-Control-Request-Headers', 'X-CSRF-Protection')
    expect(preflight.status).toBe(204)
    expect(preflight.headers['access-control-allow-methods']).toContain('DELETE')
  })

  it('returns only minimal client options and allows notifications to be marked read', async () => {
    const clients = await adminRequest('get', '/api/admin/calendar/clients')
    expect(clients.status).toBe(200)
    expect(clients.body.data).toEqual([{ id: adminId, name: 'Cliente de prueba' }])
    expect(clients.body.data[0]).not.toHaveProperty('email')
    expect(clients.body.data[0]).not.toHaveProperty('phone')

    const notifications = await adminRequest('get', '/api/admin/calendar/notifications')
    expect(notifications.status).toBe(200)
    expect(mocks.listDueAdminNotifications).toHaveBeenCalledWith(adminId)
    expect(mocks.refreshDueAdminNotifications).not.toHaveBeenCalled()

    const refreshed = await adminRequest('post', '/api/admin/calendar/notifications/refresh')
    expect(refreshed.status).toBe(200)
    expect(mocks.refreshDueAdminNotifications).toHaveBeenCalledWith(adminId)

    const read = await adminRequest('patch', `/api/admin/calendar/notifications/${notificationId}/read`)
    expect(read.status).toBe(200)
    expect(mocks.markAdminNotificationRead).toHaveBeenCalledWith(notificationId, adminId)
  })
})
