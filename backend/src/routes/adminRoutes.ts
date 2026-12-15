import { Router } from 'express'
import {
  getAdminInquiries,
  patchInquiryStatus,
  postInquiryNote,
} from '../controllers/adminInquiriesController.js'
import {
  getClient,
  getClients,
  patchClient,
  postClient,
} from '../controllers/adminClientsController.js'
import {
  getClientTaxObligations,
  getTaxDueDateSuggestion,
  getTaxDueDateSuggestionEvents,
  getTaxDueDateSuggestions,
  getTaxObligationPeriodHistory,
  patchClientArcaObligationMapping,
  patchTaxObligationPeriod,
  postConfirmTaxDueDateSuggestion,
  postClientTaxObligations,
  postRejectTaxDueDateSuggestion,
  postTaxObligationPeriod,
  postArcaDueDateSuggestion,
  postTestFixtureTaxDueDateSuggestion,
} from '../controllers/adminTaxObligationsController.js'
import {
  createAdminService,
  getAdminServices,
  patchAdminService,
  patchAdminServiceActive,
} from '../controllers/adminServicesController.js'
import {
  deleteAdminCalendarEvent,
  getAdminCalendarClients,
  getAdminCalendarEvents,
  getAdminNotifications,
  patchAdminCalendarEvent,
  patchAdminNotificationRead,
  postRefreshAdminNotifications,
  postAdminCalendarEvent,
} from '../controllers/adminCalendarController.js'
import { authenticateAdmin } from '../middlewares/authenticate.js'
import { requireCsrfHeader } from '../middlewares/requireCsrfHeader.js'
import { requireTrustedOrigin } from '../middlewares/requireTrustedOrigin.js'
import { asyncHandler } from '../utils/asyncHandler.js'
import {
  deleteWorkItem, getAutomationRules, getDocuments, getFees, getPayrollEmployees,
  getAssistantInteractions, getReports, getSettings, getTaxLiquidations, getWorkItems,
  patchAutomationRule, patchClientDocument, patchFeeMovement, patchPayrollEmployee,
  patchTaxLiquidation, patchWorkItem,
  postAssistantPrompt, postAutomationRule, postDocument, postFeeMovement,
  postPayrollEmployee, postWorkItem, putSetting, putTaxLiquidation,
} from '../controllers/extendedAdminController.js'

export const adminRouter = Router()

adminRouter.use(requireTrustedOrigin, authenticateAdmin, requireCsrfHeader)
adminRouter.get('/clients', asyncHandler(getClients))
adminRouter.post('/clients', asyncHandler(postClient))
adminRouter.get('/clients/:id', asyncHandler(getClient))
adminRouter.patch('/clients/:id', asyncHandler(patchClient))
adminRouter.get('/clients/:id/tax-obligations', asyncHandler(getClientTaxObligations))
adminRouter.post('/clients/:id/tax-obligations', asyncHandler(postClientTaxObligations))
adminRouter.post('/clients/:clientId/tax-obligations/:obligationId/periods', asyncHandler(postTaxObligationPeriod))
adminRouter.patch('/clients/:clientId/tax-obligations/:obligationId/arca-mapping', asyncHandler(patchClientArcaObligationMapping))
adminRouter.post('/clients/:clientId/tax-obligations/:obligationId/arca-suggestions', asyncHandler(postArcaDueDateSuggestion))
adminRouter.post('/clients/:clientId/tax-obligations/:obligationId/arca-suggestions/test-fixtures', asyncHandler(postTestFixtureTaxDueDateSuggestion))
adminRouter.patch('/clients/:clientId/tax-obligations/periods/:periodId', asyncHandler(patchTaxObligationPeriod))
adminRouter.get('/clients/:clientId/tax-obligations/periods/:periodId/history', asyncHandler(getTaxObligationPeriodHistory))
adminRouter.get('/tax-due-date-suggestions', asyncHandler(getTaxDueDateSuggestions))
adminRouter.get('/tax-due-date-suggestions/:id', asyncHandler(getTaxDueDateSuggestion))
adminRouter.get('/tax-due-date-suggestions/:id/history', asyncHandler(getTaxDueDateSuggestionEvents))
adminRouter.post('/tax-due-date-suggestions/:id/confirm', asyncHandler(postConfirmTaxDueDateSuggestion))
adminRouter.post('/tax-due-date-suggestions/:id/reject', asyncHandler(postRejectTaxDueDateSuggestion))
adminRouter.get('/inquiries', asyncHandler(getAdminInquiries))
adminRouter.patch('/inquiries/:id/status', asyncHandler(patchInquiryStatus))
adminRouter.post('/inquiries/:id/notes', asyncHandler(postInquiryNote))
adminRouter.get('/services', asyncHandler(getAdminServices))
adminRouter.post('/services', asyncHandler(createAdminService))
adminRouter.patch('/services/:id', asyncHandler(patchAdminService))
adminRouter.patch('/services/:id/active', asyncHandler(patchAdminServiceActive))
adminRouter.get('/calendar/clients', asyncHandler(getAdminCalendarClients))
adminRouter.get('/calendar/events', asyncHandler(getAdminCalendarEvents))
adminRouter.post('/calendar/events', asyncHandler(postAdminCalendarEvent))
adminRouter.patch('/calendar/events/:id', asyncHandler(patchAdminCalendarEvent))
adminRouter.delete('/calendar/events/:id', asyncHandler(deleteAdminCalendarEvent))
adminRouter.get('/calendar/notifications', asyncHandler(getAdminNotifications))
adminRouter.post('/calendar/notifications/refresh', asyncHandler(postRefreshAdminNotifications))
adminRouter.patch('/calendar/notifications/:id/read', asyncHandler(patchAdminNotificationRead))
adminRouter.get('/work-items', asyncHandler(getWorkItems))
adminRouter.post('/work-items', asyncHandler(postWorkItem))
adminRouter.patch('/work-items/:id', asyncHandler(patchWorkItem))
adminRouter.delete('/work-items/:id', asyncHandler(deleteWorkItem))
adminRouter.get('/tax-liquidations', asyncHandler(getTaxLiquidations))
adminRouter.put('/tax-liquidations', asyncHandler(putTaxLiquidation))
adminRouter.patch('/tax-liquidations/:id', asyncHandler(patchTaxLiquidation))
adminRouter.get('/payroll/employees', asyncHandler(getPayrollEmployees))
adminRouter.post('/payroll/employees', asyncHandler(postPayrollEmployee))
adminRouter.patch('/payroll/employees/:id', asyncHandler(patchPayrollEmployee))
adminRouter.get('/documents', asyncHandler(getDocuments))
adminRouter.post('/documents', asyncHandler(postDocument))
adminRouter.patch('/documents/:id', asyncHandler(patchClientDocument))
adminRouter.get('/fees', asyncHandler(getFees))
adminRouter.post('/fees', asyncHandler(postFeeMovement))
adminRouter.patch('/fees/:id', asyncHandler(patchFeeMovement))
adminRouter.get('/automations', asyncHandler(getAutomationRules))
adminRouter.post('/automations', asyncHandler(postAutomationRule))
adminRouter.patch('/automations/:id', asyncHandler(patchAutomationRule))
adminRouter.get('/settings', asyncHandler(getSettings))
adminRouter.put('/settings', asyncHandler(putSetting))
adminRouter.post('/assistant/interactions', asyncHandler(postAssistantPrompt))
adminRouter.get('/assistant/interactions', asyncHandler(getAssistantInteractions))
adminRouter.get('/reports/summary', asyncHandler(getReports))
