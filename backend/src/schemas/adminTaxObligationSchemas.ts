import { z } from 'zod'

export const clientTaxObligationsParamsSchema = z.object({
  id: z.string().uuid(),
}).strict()

export const clientObligationParamsSchema = z.object({
  clientId: z.string().uuid(),
  obligationId: z.string().uuid(),
}).strict()

export const taxObligationPeriodParamsSchema = z.object({
  clientId: z.string().uuid(),
  periodId: z.string().uuid(),
}).strict()

const obligationFrequencySchema = z.enum(['monthly', 'annual'])
const periodStatusSchema = z.enum(['pending', 'in_progress', 'presented'])
const fiscalPeriodSchema = z.string().trim().regex(/^(19\d{2}|20\d{2}|21\d{2}|2200)(-0[1-9]|-1[0-2])?$/)
const dateOnlySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(isValidDateOnly, {
  message: 'Ingresá una fecha válida.',
})

const obligationSchema = z.object({
  name: z.string().trim().min(1).max(180),
  frequency: obligationFrequencySchema,
  fiscalYearEndMonth: z.number().int().min(1).max(12).nullable().optional().default(null),
}).strict().superRefine((value, context) => {
  if (value.frequency === 'monthly' && value.fiscalYearEndMonth !== null) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalYearEndMonth'],
      message: 'El mes de cierre sólo corresponde a obligaciones anuales.',
    })
  }
})

export const createClientTaxObligationsSchema = z.object({
  obligations: z.array(obligationSchema).min(1).max(30),
}).strict().superRefine(({ obligations }, context) => {
  const seen = new Set<string>()
  obligations.forEach((obligation, index) => {
    const key = obligation.name.toLocaleLowerCase('es')
    if (seen.has(key)) {
      context.addIssue({
        code: 'custom',
        path: ['obligations', index, 'name'],
        message: 'No repitas el nombre de una obligación en el mismo envío.',
      })
    }
    seen.add(key)
  })
})

const periodFields = {
  period: fiscalPeriodSchema,
  dueDate: dateOnlySchema.nullable(),
  presentedOn: dateOnlySchema.nullable(),
  status: periodStatusSchema,
  observations: z.string().trim().max(5_000),
}

function validatePeriodState(
  value: { status?: z.infer<typeof periodStatusSchema>; presentedOn?: string | null },
  context: z.RefinementCtx,
) {
  if (value.status === 'presented' && !value.presentedOn) {
    context.addIssue({
      code: 'custom',
      path: ['presentedOn'],
      message: 'Indicá la fecha real de presentación.',
    })
  } else if (value.status && value.status !== 'presented' && value.presentedOn) {
    context.addIssue({
      code: 'custom',
      path: ['presentedOn'],
      message: 'Una obligación no presentada no puede tener fecha de presentación.',
    })
  }
}

export const createTaxObligationPeriodSchema = z.object({
  period: periodFields.period,
  dueDate: periodFields.dueDate.optional().default(null),
  presentedOn: periodFields.presentedOn.optional().default(null),
  status: periodStatusSchema.default('pending'),
  observations: periodFields.observations.default(''),
}).strict().superRefine(validatePeriodState)

export const updateTaxObligationPeriodSchema = z.object({
  period: periodFields.period.optional(),
  dueDate: periodFields.dueDate.optional(),
  presentedOn: periodFields.presentedOn.optional(),
  status: periodStatusSchema.optional(),
  observations: periodFields.observations.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Indicá al menos un campo para actualizar.',
})

export type CreateTaxObligationInput = z.infer<typeof obligationSchema>
export type CreateTaxObligationPeriodInput = z.infer<typeof createTaxObligationPeriodSchema>
export type UpdateTaxObligationPeriodInput = z.infer<typeof updateTaxObligationPeriodSchema>

function isValidDateOnly(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year!, month! - 1, day!))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
}
