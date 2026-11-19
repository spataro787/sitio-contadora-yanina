import cors from 'cors'
import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { env } from './config/env.js'
import { errorHandler } from './middlewares/errorHandler.js'
import { notFoundHandler } from './middlewares/notFound.js'
import { apiRateLimit } from './middlewares/rateLimit.js'
import { adminRouter } from './routes/adminRoutes.js'
import { authRouter } from './routes/authRoutes.js'
import { publicRouter } from './routes/publicRoutes.js'
import { ApiError } from './utils/apiError.js'

export const app = express()

app.disable('x-powered-by')
app.set('trust proxy', env.TRUST_PROXY_HOPS)
app.use(helmet())
app.use(cors({
  origin(origin, callback) {
    if (!origin || env.allowedOrigins.includes(origin)) {
      callback(null, true)
      return
    }
    callback(new ApiError(403, 'El origen no está autorizado por CORS.', 'CORS_ORIGIN_DENIED'))
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'X-CSRF-Protection'],
  credentials: true,
  maxAge: 600,
}))
app.use('/api', apiRateLimit)
app.use(express.json({ limit: '20kb', strict: true }))
app.use(cookieParser())

app.get('/health', (_request, response) => {
  response.status(200).json({ data: { status: 'ok' } })
})
app.use('/api/public', publicRouter)
app.use('/api/auth', authRouter)
app.use('/api/admin', adminRouter)

app.use(notFoundHandler)
app.use(errorHandler)
