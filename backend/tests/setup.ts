import { vi } from 'vitest'

process.env.NODE_ENV = 'test'
process.env.SESSION_SECRET = 'test-only-session-secret-not-for-production'
process.env.FRONTEND_URL = 'http://localhost:5173'

vi.mock('../src/repositories/extendedAdminRepository.js', () => ({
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