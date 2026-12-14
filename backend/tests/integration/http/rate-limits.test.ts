import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'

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
import { env } from '../../../src/config/env.js'

const allowedOrigin = env.allowedOrigins[0]!

describe('HTTP rate limiting', () => {
  it('limits login attempts without invoking authentication', async () => {
    const responses = []
    for (let attempt = 0; attempt < 6; attempt += 1) {
      responses.push(await request(app)
        .post('/api/auth/login')
        .set('Origin', allowedOrigin)
        .send({}))
    }

    expect(responses.slice(0, 5).every((response) => response.status === 400)).toBe(true)
    expect(responses[5]?.status).toBe(429)
    expect(responses[5]?.body).toMatchObject({
      error: { code: 'RATE_LIMITED', message: expect.any(String) },
    })
    expect(responses[5]?.headers['ratelimit-policy']).toContain('"5-in-15min"; q=5; w=900;')
  })

  it('limits public inquiries after ten requests without writing data', async () => {
    const responses = []
    for (let attempt = 0; attempt < 11; attempt += 1) {
      responses.push(await request(app)
        .post('/api/public/inquiries')
        .send({}))
    }

    expect(responses.slice(0, 10).every((response) => response.status === 400)).toBe(true)
    expect(responses[10]?.status).toBe(429)
    expect(responses[10]?.body).toMatchObject({
      error: { code: 'RATE_LIMITED', message: expect.any(String) },
    })
    expect(responses[10]?.headers['ratelimit-policy']).toContain('"10-in-15min"; q=10; w=900;')
  })
})
