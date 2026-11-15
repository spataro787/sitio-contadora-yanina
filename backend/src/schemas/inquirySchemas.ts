import { z } from 'zod'

export const createInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  phone: z.string().trim().min(7).max(30),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(5_000),
  serviceId: z.string().uuid().optional(),
})

export const inquiryStatusSchema = z.object({
  status: z.enum(['pending', 'in_progress', 'responded', 'closed']),
})

export const inquiryIdSchema = z.object({ id: z.string().uuid() })
