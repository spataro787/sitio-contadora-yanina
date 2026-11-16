import { Router } from 'express'
import { getAdminSession, loginAdmin, logoutAdmin } from '../controllers/authController.js'
import { authenticateAdmin } from '../middlewares/authenticate.js'
import { loginRateLimit } from '../middlewares/rateLimit.js'
import { requireCsrfHeader } from '../middlewares/requireCsrfHeader.js'
import { requireTrustedOrigin } from '../middlewares/requireTrustedOrigin.js'
import { asyncHandler } from '../utils/asyncHandler.js'

export const authRouter = Router()

authRouter.post('/login', requireTrustedOrigin, loginRateLimit, asyncHandler(loginAdmin))
authRouter.get('/session', requireTrustedOrigin, authenticateAdmin, asyncHandler(getAdminSession))
authRouter.post('/logout', requireTrustedOrigin, requireCsrfHeader, logoutAdmin)
