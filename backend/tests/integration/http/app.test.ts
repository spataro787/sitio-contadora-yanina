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
vi.mock('../../../src/repositories/extendedAdminRepository.js', () => ({
  listWorkItems: vi.fn(),
  createWorkItem: vi.fn(),
  findWorkItem: vi.fn(),
  updateWorkItem: vi.fn(),
  deleteWorkItem: vi.fn(),
  listTaxLiquidations: vi.fn(),
  upsertTaxLiquidation: vi.fn(),
  updateTaxLiquidation: vi.fn(),
  listPayrollEmployees: vi.fn(),
  createPayrollEmployee: vi.fn(),
  updatePayrollEmployee: vi.fn(),
  listDocuments: vi.fn(),
  createDocument: vi.fn(),
  getDocument: vi.fn(),
  updateDocument: vi.fn(),
  listFees: vi.fn(),
  createFeeMovement: vi.fn(),
  updateFeeMovement: vi.fn(),
  listAutomationRules: vi.fn(),
  upsertAutomationRule: vi.fn(),
  updateAutomationRule: vi.fn(),
  listSettings: vi.fn(),
  upsertSetting: vi.fn(),
  listAssistantInteractions: vi.fn(),
  createAssistantInteraction: vi.fn(),
  getReportSummary: vi.fn(),
}))

import { app } from '../../../src/app.js'

describe('HTTP testing infrastructure', () => {
  it('imports the Express app without starting a server or accessing PostgreSQL', async () => {
    const response = await request(app).get('/health')

    expect(response.status).toBe(200)
    expect(response.body).toEqual({ data: { status: 'ok' } })
  })
})
