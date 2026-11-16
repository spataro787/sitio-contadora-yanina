import { Router } from 'express'
import {
  getAdminInquiries,
  patchInquiryStatus,
  postInquiryNote,
} from '../controllers/adminInquiriesController.js'
import { getClient, getClients } from '../controllers/adminClientsController.js'
import {
  createAdminService,
  getAdminServices,
  patchAdminService,
  patchAdminServiceActive,
} from '../controllers/adminServicesController.js'
import { authenticateAdmin } from '../middlewares/authenticate.js'
import { requireCsrfHeader } from '../middlewares/requireCsrfHeader.js'
import { requireTrustedOrigin } from '../middlewares/requireTrustedOrigin.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const adminRouter = Router()

adminRouter.use(requireTrustedOrigin, authenticateAdmin, requireCsrfHeader)
adminRouter.get('/clients', asyncHandler(getClients))
adminRouter.get('/clients/:id', asyncHandler(getClient))
adminRouter.get('/inquiries', asyncHandler(getAdminInquiries))
adminRouter.patch('/inquiries/:id/status', asyncHandler(patchInquiryStatus))
adminRouter.post('/inquiries/:id/notes', asyncHandler(postInquiryNote))
adminRouter.get('/services', asyncHandler(getAdminServices))
adminRouter.post('/services', asyncHandler(createAdminService))
adminRouter.patch('/services/:id', asyncHandler(patchAdminService))
adminRouter.patch('/services/:id/active', asyncHandler(patchAdminServiceActive))
