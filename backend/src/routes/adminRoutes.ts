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
  getTaxObligationPeriodHistory,
  patchTaxObligationPeriod,
  postClientTaxObligations,
  postTaxObligationPeriod,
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
  postAdminCalendarEvent,
} from '../controllers/adminCalendarController.js'
import { authenticateAdmin } from '../middlewares/authenticate.js'
import { requireCsrfHeader } from '../middlewares/requireCsrfHeader.js'
import { requireTrustedOrigin } from '../middlewares/requireTrustedOrigin.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const adminRouter = Router()

adminRouter.use(requireTrustedOrigin, authenticateAdmin, requireCsrfHeader)
adminRouter.get('/clients', asyncHandler(getClients))
adminRouter.post('/clients', asyncHandler(postClient))
adminRouter.get('/clients/:id', asyncHandler(getClient))
adminRouter.patch('/clients/:id', asyncHandler(patchClient))
adminRouter.get('/clients/:id/tax-obligations', asyncHandler(getClientTaxObligations))
adminRouter.post('/clients/:id/tax-obligations', asyncHandler(postClientTaxObligations))
adminRouter.post('/clients/:clientId/tax-obligations/:obligationId/periods', asyncHandler(postTaxObligationPeriod))
adminRouter.patch('/clients/:clientId/tax-obligations/periods/:periodId', asyncHandler(patchTaxObligationPeriod))
adminRouter.get('/clients/:clientId/tax-obligations/periods/:periodId/history', asyncHandler(getTaxObligationPeriodHistory))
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
adminRouter.patch('/calendar/notifications/:id/read', asyncHandler(patchAdminNotificationRead))
