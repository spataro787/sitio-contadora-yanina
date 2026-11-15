import type { RequestHandler } from 'express'
import { submitInquiry } from '../services/inquiriesService.js'
import { createInquirySchema } from '../schemas/inquirySchemas.js'
import { parseInput } from '../utils/validate.js'

export const createPublicInquiry: RequestHandler = async (request, response) => {
  const input = parseInput(createInquirySchema, request.body)
  const inquiry = await submitInquiry(input)

  response.status(201).json({
    data: {
      id: inquiry.id,
      createdAt: inquiry.created_at,
    },
    message: 'Tu consulta se recibió correctamente.',
  })
}
