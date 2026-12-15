import { z } from 'zod'
import { isValidCuit, normalizeCuit } from '../utils/cuit.js'

export const clientIdSchema = z.object({ id: z.string().uuid() })

const optionalContact = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength).nullable()

const cuitSchema = z.string()
  .trim()
  .transform(normalizeCuit)
  .refine((value) => /^\d{11}$/.test(value) && isValidCuit(value), {
    message: 'Ingresá un CUIT válido.',
  })

export const createClientSchema = z.object({
  name: z.string().trim().min(1).max(180),
  cuit: cuitSchema.nullable().optional().default(null),
  email: optionalContact(254).refine(
    (value) => value === null || z.string().email().safeParse(value).success,
    'Ingresá un correo válido.',
  ).optional().default(null),
  phone: optionalContact(60).optional().default(null),
}).strict()

export const updateClientSchema = z.object({
  name: z.string().trim().min(1).max(180).optional(),
  cuit: cuitSchema.nullable().optional(),
  email: optionalContact(254).refine(
    (value) => value === null || z.string().email().safeParse(value).success,
    'Ingresá un correo válido.',
  ).optional(),
  phone: optionalContact(60).optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Indicá al menos un campo para actualizar.',
})

export type CreateClientInput = z.infer<typeof createClientSchema>
export type UpdateClientInput = z.infer<typeof updateClientSchema>
