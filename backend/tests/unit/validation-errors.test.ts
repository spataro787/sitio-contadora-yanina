import type { Request, Response } from 'express'
import { describe, expect, it, vi } from 'vitest'
import { errorHandler } from '../../src/middlewares/errorHandler.js'
import { ApiError } from '../../src/utils/apiError.js'
import { parseInput } from '../../src/utils/validate.js'
import { loginSchema } from '../../src/schemas/authSchemas.js'

function createResponseMock() {
  const json = vi.fn()
  const status = vi.fn(() => ({ json }))
  return { response: { status } as unknown as Response, status, json }
}

describe('parseInput', () => {
  it('returns parsed and transformed schema output', () => {
    expect(parseInput(loginSchema, { email: '  ANA@example.com ', password: 'secret' })).toEqual({
      email: 'ana@example.com',
      password: 'secret',
    })
  })

  it('converts invalid input into a safe validation ApiError', () => {
    try {
      parseInput(loginSchema, { email: 'invalid', password: '' })
      throw new Error('Expected parseInput to reject invalid input')
    } catch (error) {
      expect(error).toBeInstanceOf(ApiError)
      expect(error).toMatchObject({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'La solicitud contiene datos inválidos.',
      })
    }
  })
})

describe('errorHandler', () => {
  it('serializes ApiError status, code, and message', () => {
    const { response, status, json } = createResponseMock()
    errorHandler(new ApiError(409, 'Conflicto.', 'CONFLICT'), {} as Request, response, vi.fn())

    expect(status).toHaveBeenCalledWith(409)
    expect(json).toHaveBeenCalledWith({ error: { code: 'CONFLICT', message: 'Conflicto.' } })
  })

  it('returns a generic validation response for Zod errors', () => {
    const { response, status, json } = createResponseMock()
    const invalid = loginSchema.safeParse({ email: 'invalid', password: '' })
    if (invalid.success) throw new Error('Expected an invalid login input')

    errorHandler(invalid.error, {} as Request, response, vi.fn())

    expect(status).toHaveBeenCalledWith(400)
    expect(json).toHaveBeenCalledWith({
      error: { code: 'VALIDATION_ERROR', message: 'La solicitud contiene datos inválidos.' },
    })
  })

  it.each([
    ['malformed JSON', { type: 'entity.parse.failed', status: 400 }, 400, 'INVALID_JSON'],
    ['oversized body', { type: 'entity.too.large', status: 413 }, 413, 'PAYLOAD_TOO_LARGE'],
  ])('maps %s into a controlled HTTP error', (_description, error, expectedStatus, expectedCode) => {
    const { response, status, json } = createResponseMock()
    errorHandler(error, {} as Request, response, vi.fn())

    expect(status).toHaveBeenCalledWith(expectedStatus)
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      error: expect.objectContaining({ code: expectedCode }),
    }))
  })
})
