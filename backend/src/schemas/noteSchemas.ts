import { z } from 'zod'

export const createInquiryNoteSchema = z.object({
  note: z.string().trim().min(1).max(5_000),
})
