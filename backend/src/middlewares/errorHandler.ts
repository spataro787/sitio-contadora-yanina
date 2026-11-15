import type { ErrorRequestHandler } from 'express'
import { ZodError } from 'zod'
import { env } from '../config/env.js'
import { ApiError } from '../utils/apiError.js'

export const errorHandler: ErrorRequestHandler = (error, _request, response, _next) => {
  if (error instanceof ZodError) {
    response.status(400).json({
      error: { code: 'VALIDATION_ERROR', message: 'La solicitud contiene datos inválidos.' },
    })
    return
  }

  if (error instanceof ApiError) {
    response.status(error.statusCode).json({
      error: { code: error.code, message: error.message },
    })
    return
  }

  if (isBodyParserError(error)) {
    response.status(error.status === 413 ? 413 : 400).json({
      error: {
        code: error.status === 413 ? 'PAYLOAD_TOO_LARGE' : 'INVALID_JSON',
        message: error.status === 413 ? 'El cuerpo de la solicitud es demasiado grande.' : 'El cuerpo JSON no es válido.',
      },
    })
    return
  }

  console.error('Error no controlado en la API:', error)
  response.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: env.NODE_ENV === 'production' ? 'Ocurrió un error interno.' : 'Ocurrió un error interno. Revisá los registros del servidor.',
    },
  })
}

function isBodyParserError(error: unknown): error is { type: string; status: number } {
  return (
    typeof error === 'object' &&
    error !== null &&
    'type' in error &&
    'status' in error &&
    typeof error.type === 'string' &&
    typeof error.status === 'number' &&
    ['entity.too.large', 'entity.parse.failed'].includes(error.type)
  )
}
