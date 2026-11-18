import { z } from 'zod'

export const clientIdSchema = z.object({ id: z.string().uuid() })

const optionalContact = (maxLength: number) =>
  z.string().trim().min(1).max(maxLength).nullable()

const cuitSchema = z.string()
  .trim()
  .transform((value) => value.replace(/[\s-]/g, ''))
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

function isValidCuit(value: string) {
  const weights = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const sum = [...value.slice(0, 10)].reduce(
    (total, digit, index) => total + Number(digit) * weights[index]!,
    0,
  )
  const remainder = 11 - (sum % 11)
  const checkDigit = remainder === 11 ? 0 : remainder === 10 ? 9 : remainder
  return Number(value[10]) === checkDigit
}
