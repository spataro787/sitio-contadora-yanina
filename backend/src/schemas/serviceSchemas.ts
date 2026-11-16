import { z } from 'zod'

export const serviceIdSchema = z.object({
  id: z.string().uuid(),
})

export const createServiceSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(2_000).default(''),
}).strict()

export const updateServiceSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(2_000).optional(),
}).strict().refine((value) => value.name !== undefined || value.description !== undefined)

export const updateServiceActiveSchema = z.object({
  active: z.boolean(),
}).strict()
