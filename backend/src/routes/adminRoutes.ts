import { Router } from 'express'
import {
  getAdminInquiries,
  patchInquiryStatus,
  postInquiryNote,
} from '../controllers/adminInquiriesController.js'
import { getClient, getClients } from '../controllers/adminClientsController.js'
import { authenticateAdmin } from '../middlewares/authenticate.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const adminRouter = Router()

adminRouter.use(authenticateAdmin)
adminRouter.get('/clients', asyncHandler(getClients))
adminRouter.get('/clients/:id', asyncHandler(getClient))
adminRouter.get('/inquiries', asyncHandler(getAdminInquiries))
adminRouter.patch('/inquiries/:id/status', asyncHandler(patchInquiryStatus))
adminRouter.post('/inquiries/:id/notes', asyncHandler(postInquiryNote))
