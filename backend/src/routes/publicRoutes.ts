import { Router } from 'express'
import { createPublicInquiry } from '../controllers/publicInquiriesController.js'
import { publicInquiryRateLimit } from '../middlewares/rateLimit.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const publicRouter = Router()

publicRouter.post('/inquiries', publicInquiryRateLimit, asyncHandler(createPublicInquiry))
