import type { RequestHandler } from 'express'
import { addInquiryNote, changeInquiryStatus, getInquiries } from '../services/inquiriesService.js'
import { createInquiryNoteSchema } from '../schemas/noteSchemas.js'
import { inquiryIdSchema, inquiryStatusSchema } from '../schemas/inquirySchemas.js'
import { parsePagination, toOffset } from '../utils/pagination.js'
import { parseInput } from '../utils/validate.js'
import { z } from 'zod'
import { ApiError } from '../utils/apiError.js'

const inquiryListQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'in_progress', 'responded', 'closed']).optional(),
})

export const getAdminInquiries: RequestHandler = async (request, response) => {
  const query = parseInput(inquiryListQuerySchema, request.query)
  const inquiries = await getInquiries({
    limit: query.limit,
    offset: toOffset(query.page, query.limit),
    status: query.status,
  })
  response.status(200).json({
    data: inquiries,
    pagination: { page: query.page, limit: query.limit },
  })
}

export const patchInquiryStatus: RequestHandler = async (request, response) => {
  const { id } = parseInput(inquiryIdSchema, request.params)
  const { status } = parseInput(inquiryStatusSchema, request.body)
  const inquiry = await changeInquiryStatus(id, status)
  response.status(200).json({ data: inquiry })
}

export const postInquiryNote: RequestHandler = async (request, response) => {
  const { id } = parseInput(inquiryIdSchema, request.params)
  const { note } = parseInput(createInquiryNoteSchema, request.body)
  const adminUserId = request.adminUser?.id
  if (!adminUserId) throw new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED')

  const createdNote = await addInquiryNote({ inquiryId: id, adminUserId, note })
  response.status(201).json({ data: createdNote })
}
