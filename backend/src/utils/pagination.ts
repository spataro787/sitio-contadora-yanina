import { z } from 'zod'
import { parseInput } from './validate.js'

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
})

export function parsePagination(input: unknown) {
  return parseInput(paginationSchema, input)
}

export function toOffset(page: number, limit: number) {
  return (page - 1) * limit
}
