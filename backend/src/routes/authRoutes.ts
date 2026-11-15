import { Router } from 'express'
import { loginAdmin } from '../controllers/authController.js'
import { loginRateLimit } from '../middlewares/rateLimit.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const authRouter = Router()

authRouter.post('/login', loginRateLimit, asyncHandler(loginAdmin))
