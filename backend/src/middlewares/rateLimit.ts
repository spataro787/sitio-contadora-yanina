import { rateLimit } from 'express-rate-limit'

export const publicInquiryRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Se alcanzó el límite de consultas. Intentá nuevamente más tarde.' } },
})

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Se alcanzó el límite de intentos. Intentá nuevamente más tarde.' } },
})

export const apiRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Se alcanzó el límite de solicitudes. Intentá nuevamente más tarde.' } },
})
