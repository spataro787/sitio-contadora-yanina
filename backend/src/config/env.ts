import dotenv from 'dotenv'
import { z } from 'zod'

if (process.env.NODE_ENV !== 'test') {
  dotenv.config()
}

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().trim().min(1, 'DATABASE_URL es obligatoria').optional(),
  ARCA_TEST_FIXTURES_ENABLED: z.enum(['true', 'false']).default('false').transform((value) => value === 'true'),
  FRONTEND_URL: z.string().trim().default('http://localhost:5173'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET debe tener al menos 32 caracteres'),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(0),
}).superRefine((values, context) => {
  if (values.NODE_ENV !== 'test' && !values.DATABASE_URL) {
    context.addIssue({
      code: 'custom',
      path: ['DATABASE_URL'],
      message: 'DATABASE_URL es obligatoria',
    })
  }
})

const result = envSchema.safeParse(process.env)

if (!result.success) {
  const details = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')
  throw new Error(`Configuración de entorno inválida: ${details}`)
}

export const env = {
  ...result.data,
  allowedOrigins: z
    .array(z.string().url())
    .parse(result.data.FRONTEND_URL.split(',').map((url) => url.trim()))
    .map((url) => new URL(url).origin),
}
