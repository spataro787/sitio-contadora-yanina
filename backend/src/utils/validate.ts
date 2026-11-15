import type { ZodTypeAny, output } from 'zod'
import { ApiError } from './apiError.js'

export function parseInput<S extends ZodTypeAny>(schema: S, input: unknown): output<S> {
  const result = schema.safeParse(input)
  if (!result.success) {
    throw new ApiError(400, 'La solicitud contiene datos inválidos.', 'VALIDATION_ERROR')
  }
  return result.data
}
