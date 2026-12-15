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

export const updateArcaObligationMappingSchema = z.object({
  taxIdentifier: z.string().trim().min(1).max(150),
  taxName: z.string().trim().min(1).max(180),
  regime: z.string().trim().max(180).nullable(),
  sourceUrl: z.string().url().max(2048).refine(isArcaOfficialUrl, {
    message: 'La URL debe pertenecer a una fuente oficial de ARCA.',
  }),
  requiresCuitEnding: z.boolean(),
}).strict()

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

export const taxDueDateSuggestionStatusSchema = z.enum([
  'pending',
  'confirmed',
  'rejected',
  'superseded',
])
export const taxDueDateSuggestionEventTypeSchema = z.enum([
  'created',
  'confirmed',
  'rejected',
  'superseded',
  'reopened',
  'source_updated',
])
export const taxDueDateSuggestionActorTypeSchema = z.enum(['admin', 'system'])
export const taxDueDateSuggestionSourceSchema = z.enum(['arca_official', 'test_fixture'])

const fiscalYearSchema = z.number().int().min(1900).max(2200)
const fiscalMonthSchema = z.number().int().min(1).max(12)
const arcaOfficialSourceUrlSchema = z.string().url().max(2048).refine(isArcaOfficialUrl, {
  message: 'La URL debe pertenecer al sitio oficial de ARCA.',
})
const sourceDataSchema = z.record(z.string(), z.unknown())
const sourceOriginalDataSchema = z.object({
  originalText: z.string().trim().min(1).max(4_000),
  queriedTax: z.string().trim().min(1).max(180),
  period: z.string().trim().min(1).max(40),
  dueDate: z.string().trim().min(1).max(40),
  cuitEnding: z.number().int().min(0).max(9).nullable(),
}).strict()

export const taxDueDateSuggestionScopeParamsSchema = z.object({
  clientId: z.string().uuid(),
  obligationId: z.string().uuid(),
}).strict()

export const createTaxDueDateSuggestionBodySchema = z.object({
  frequency: obligationFrequencySchema,
  fiscalYear: fiscalYearSchema,
  fiscalMonth: fiscalMonthSchema.nullable().optional().default(null),
  suggestedDueDate: dateOnlySchema,
  sourceUrl: arcaOfficialSourceUrlSchema,
  consultedAt: z.string().datetime({ offset: true }).refine(
    (value) => Date.parse(value) <= Date.now(),
    { message: 'La fecha de consulta no puede estar en el futuro.' },
  ),
  sourceRecordKey: z.string().trim().min(1).max(500),
  sourceTaxIdentifier: z.string().trim().min(1).max(150),
  sourceTaxName: z.string().trim().min(1).max(180),
  sourceDescription: z.string().trim().min(1).max(1000),
  sourceData: sourceOriginalDataSchema,
  cuitEnding: z.number().int().min(0).max(9).nullable(),
}).strict().superRefine((value, context) => {
  if (value.frequency === 'monthly' && value.fiscalMonth === null) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalMonth'],
      message: 'Las sugerencias mensuales requieren un mes fiscal.',
    })
  } else if (value.frequency === 'annual' && value.fiscalMonth !== null) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalMonth'],
      message: 'Las sugerencias anuales no llevan mes fiscal.',
    })
  }
  const expectedPeriod = value.fiscalMonth === null
    ? String(value.fiscalYear)
    : `${value.fiscalYear}-${String(value.fiscalMonth).padStart(2, '0')}`
  if (value.sourceData.period !== expectedPeriod) {
    context.addIssue({
      code: 'custom',
      path: ['sourceData', 'period'],
      message: 'El período copiado de la fuente no coincide con el período fiscal.',
    })
  }
  if (value.sourceData.dueDate !== value.suggestedDueDate) {
    context.addIssue({
      code: 'custom',
      path: ['sourceData', 'dueDate'],
      message: 'La fecha copiada de la fuente no coincide con la fecha sugerida.',
    })
  }
  if (value.sourceData.cuitEnding !== value.cuitEnding) {
    context.addIssue({
      code: 'custom',
      path: ['sourceData', 'cuitEnding'],
      message: 'La terminación de CUIT copiada no coincide con la selección.',
    })
  }
  if (value.sourceData.queriedTax.toLocaleLowerCase('es') !== value.sourceTaxName.toLocaleLowerCase('es')) {
    context.addIssue({
      code: 'custom',
      path: ['sourceData', 'queriedTax'],
      message: 'El impuesto copiado de la fuente no coincide con el impuesto seleccionado.',
    })
  }
})

export const createTaxDueDateSuggestionFixtureSchema = z.object({
  frequency: obligationFrequencySchema,
  fiscalYear: fiscalYearSchema,
  fiscalMonth: fiscalMonthSchema.nullable().optional().default(null),
  suggestedDueDate: dateOnlySchema,
  fixtureLabel: z.string().trim().min(1).max(120),
}).strict().superRefine((value, context) => {
  if (value.frequency === 'monthly' && value.fiscalMonth === null) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalMonth'],
      message: 'Las sugerencias mensuales requieren un mes fiscal.',
    })
  } else if (value.frequency === 'annual' && value.fiscalMonth !== null) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalMonth'],
      message: 'Las sugerencias anuales no llevan mes fiscal.',
    })
  }
})

export const listTaxDueDateSuggestionsQuerySchema = z.object({
  clientId: z.string().uuid().optional(),
  obligationId: z.string().uuid().optional(),
  fiscalYear: z.coerce.number().int().min(1900).max(2200).optional(),
  fiscalMonth: z.coerce.number().int().min(1).max(12).optional(),
  status: taxDueDateSuggestionStatusSchema.optional(),
  includeTestFixtures: z.enum(['true']).optional().transform((value) => value === 'true'),
}).strict().superRefine((value, context) => {
  if (value.fiscalMonth !== undefined && value.fiscalYear === undefined) {
    context.addIssue({
      code: 'custom',
      path: ['fiscalYear'],
      message: 'Indicá el año para filtrar por mes fiscal.',
    })
  }
})

export const taxDueDateSuggestionIdParamsSchema = z.object({
  id: z.string().uuid(),
}).strict()

export const confirmTaxDueDateSuggestionBodySchema = z.object({}).strict()

export const rejectTaxDueDateSuggestionBodySchema = z.object({
  reviewNotes: z.string().trim().max(5_000).optional().default(''),
}).strict()

const taxDueDateSuggestionResponseShape = {
  id: z.string().uuid(),
  clientId: z.string().uuid(),
  clientName: z.string(),
  obligationId: z.string().uuid(),
  obligationName: z.string(),
  frequency: obligationFrequencySchema,
  fiscalYear: fiscalYearSchema,
  fiscalMonth: fiscalMonthSchema.nullable(),
  suggestedDueDate: dateOnlySchema,
  source: taxDueDateSuggestionSourceSchema,
  sourceUrl: z.string().url(),
  sourceRecordKey: z.string().nullable(),
  sourceTaxIdentifier: z.string().nullable(),
  sourceTaxName: z.string().nullable(),
  sourceDescription: z.string().nullable(),
  cuitEnding: z.number().int().min(0).max(9).nullable(),
  sourceData: sourceDataSchema,
  consultedAt: z.string().datetime({ offset: true }),
  status: taxDueDateSuggestionStatusSchema,
  reviewedBy: z.string().uuid().nullable(),
  reviewedAt: z.string().datetime({ offset: true }).nullable(),
  reviewNotes: z.string().max(5_000),
  confirmedPeriodId: z.string().uuid().nullable(),
  createdAt: z.string().datetime({ offset: true }),
  updatedAt: z.string().datetime({ offset: true }),
}

export const taxDueDateSuggestionResponseSchema = z.object(taxDueDateSuggestionResponseShape).strict()
  .superRefine((value, context) => {
    if (value.source === 'arca_official' && !isArcaOfficialUrl(value.sourceUrl)) {
      context.addIssue({
        code: 'custom',
        path: ['sourceUrl'],
        message: 'La URL de la sugerencia no pertenece a una fuente oficial de ARCA.',
      })
    }
    if (value.source === 'test_fixture' && !value.sourceUrl.startsWith('https://example.test/')) {
      context.addIssue({
        code: 'custom',
        path: ['sourceUrl'],
        message: 'La URL del fixture debe permanecer en el dominio de pruebas.',
      })
    }
  })
export const taxDueDateSuggestionListResponseSchema = z.object({
  data: z.array(taxDueDateSuggestionResponseSchema),
}).strict()
export const taxDueDateSuggestionItemResponseSchema = z.object({
  data: taxDueDateSuggestionResponseSchema,
}).strict()

export const taxDueDateSuggestionEventResponseSchema = z.object({
  id: z.string().uuid(),
  suggestionId: z.string().uuid(),
  clientId: z.string().uuid(),
  eventType: taxDueDateSuggestionEventTypeSchema,
  actorType: taxDueDateSuggestionActorTypeSchema,
  actorAdminId: z.string().uuid().nullable(),
  actorAdminEmail: z.string().email().nullable(),
  occurredAt: z.string().datetime({ offset: true }),
  previousStatus: taxDueDateSuggestionStatusSchema.nullable(),
  newStatus: taxDueDateSuggestionStatusSchema,
  relatedSuggestionId: z.string().uuid().nullable(),
  periodId: z.string().uuid().nullable(),
  metadata: sourceDataSchema,
}).strict()

export const taxDueDateSuggestionEventsResponseSchema = z.object({
  data: z.array(taxDueDateSuggestionEventResponseSchema),
}).strict()

export type CreateTaxObligationInput = z.infer<typeof obligationSchema>
export type UpdateArcaObligationMappingInput = z.infer<typeof updateArcaObligationMappingSchema>
export type CreateTaxObligationPeriodInput = z.infer<typeof createTaxObligationPeriodSchema>
export type UpdateTaxObligationPeriodInput = z.infer<typeof updateTaxObligationPeriodSchema>
export type TaxDueDateSuggestionStatus = z.infer<typeof taxDueDateSuggestionStatusSchema>
export type TaxDueDateSuggestionScopeParams = z.infer<typeof taxDueDateSuggestionScopeParamsSchema>
export type CreateTaxDueDateSuggestionBody = z.infer<typeof createTaxDueDateSuggestionBodySchema>
export type CreateTaxDueDateSuggestionBodyInput = z.input<typeof createTaxDueDateSuggestionBodySchema>
export type CreateTaxDueDateSuggestionFixtureInput =
  z.infer<typeof createTaxDueDateSuggestionFixtureSchema>
export type CreateTaxDueDateSuggestionInput =
  TaxDueDateSuggestionScopeParams & CreateTaxDueDateSuggestionBody
export type ListTaxDueDateSuggestionsQuery = z.infer<typeof listTaxDueDateSuggestionsQuerySchema>
export type TaxDueDateSuggestionIdParams = z.infer<typeof taxDueDateSuggestionIdParamsSchema>
export type RejectTaxDueDateSuggestionBody = z.infer<typeof rejectTaxDueDateSuggestionBodySchema>
export type TaxDueDateSuggestionResponse = z.infer<typeof taxDueDateSuggestionResponseSchema>
export type TaxDueDateSuggestionEventResponse = z.infer<typeof taxDueDateSuggestionEventResponseSchema>
export type TaxDueDateSuggestionEventType = z.infer<typeof taxDueDateSuggestionEventTypeSchema>
export type TaxDueDateSuggestionActorType = z.infer<typeof taxDueDateSuggestionActorTypeSchema>
export type TaxDueDateSuggestionSource = z.infer<typeof taxDueDateSuggestionSourceSchema>
export type TaxDueDateSuggestionActor =
  | { type: 'admin'; adminUserId: string }
  | { type: 'system' }

export const arcaDueDateSuggestionSource = 'arca_official' as const
export const testFixtureDueDateSuggestionSource = 'test_fixture' as const

function isValidDateOnly(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(Date.UTC(year!, month! - 1, day!))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month! - 1 &&
    date.getUTCDate() === day
}

function isArcaOfficialUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' &&
      ['arca.gob.ar', 'www.arca.gob.ar', 'seti.afip.gob.ar'].includes(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      url.pathname !== '/' &&
      !url.hash
  } catch {
    return false
  }
}
