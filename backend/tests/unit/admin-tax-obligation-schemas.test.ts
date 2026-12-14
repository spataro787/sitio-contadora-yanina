import { describe, expect, it } from 'vitest'
import { createClientSchema } from '../../src/schemas/clientSchemas.js'
import {
  confirmTaxDueDateSuggestionBodySchema,
  createClientTaxObligationsSchema,
  createTaxDueDateSuggestionBodySchema,
  createTaxObligationPeriodSchema,
  listTaxDueDateSuggestionsQuerySchema,
  rejectTaxDueDateSuggestionBodySchema,
  taxDueDateSuggestionResponseSchema,
} from '../../src/schemas/adminTaxObligationSchemas.js'

describe('client validation', () => {
  it('accepts KANQUI SAS without invented contact details and normalizes its CUIT', () => {
    expect(createClientSchema.parse({
      name: 'KANQUI SAS',
      cuit: '30-71825342-6',
    })).toEqual({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })
  })

  it('rejects invalid CUITs and malformed optional contact values', () => {
    expect(createClientSchema.safeParse({ name: 'KANQUI SAS', cuit: '30-71825342-0' }).success).toBe(false)
    expect(createClientSchema.safeParse({ name: 'KANQUI SAS', email: 'not-an-email' }).success).toBe(false)
    expect(createClientSchema.safeParse({ name: 'KANQUI SAS', phone: '' }).success).toBe(false)
  })
})

describe('tax obligation validation', () => {
  it('accepts the provided monthly and annual obligation definitions', () => {
    const result = createClientTaxObligationsSchema.safeParse({
      obligations: [
        { name: 'DDJJ IVA', frequency: 'monthly' },
        { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
      ],
    })
    expect(result.success).toBe(true)
  })

  it('requires an explicitly supplied presentation date for a presented status', () => {
    expect(createTaxObligationPeriodSchema.safeParse({
      period: '2026-03',
      status: 'presented',
    }).success).toBe(false)
  })

  it('rejects impossible dates and invalid fiscal periods', () => {
    expect(createTaxObligationPeriodSchema.safeParse({
      period: '2026-13',
      dueDate: '2026-02-30',
    }).success).toBe(false)
  })
})

describe('ARCA due-date suggestion validation', () => {
  const monthlySuggestion = {
    frequency: 'monthly',
    fiscalYear: 2026,
    fiscalMonth: 3,
    suggestedDueDate: '2026-04-15',
  }

  it('accepts monthly and annual suggestions and supplies trusted-source defaults', () => {
    expect(createTaxDueDateSuggestionBodySchema.parse(monthlySuggestion)).toMatchObject({
      ...monthlySuggestion,
      sourceUrl: 'https://www.arca.gob.ar/vencimientos/',
      sourceRecordKey: null,
      sourceData: {},
    })

    expect(createTaxDueDateSuggestionBodySchema.safeParse({
      frequency: 'annual',
      fiscalYear: 2026,
      suggestedDueDate: '2026-06-30',
    }).success).toBe(true)
  })

  it('rejects invalid fiscal periods, dates, source URLs, and client-controlled metadata', () => {
    const invalidSuggestions = [
      { ...monthlySuggestion, fiscalYear: 1899 },
      { ...monthlySuggestion, fiscalYear: 2201 },
      { ...monthlySuggestion, fiscalMonth: 0 },
      { ...monthlySuggestion, fiscalMonth: 13 },
      { ...monthlySuggestion, fiscalMonth: null },
      { ...monthlySuggestion, frequency: 'annual' },
      { ...monthlySuggestion, suggestedDueDate: '2026-02-30' },
      { ...monthlySuggestion, sourceUrl: 'http://www.arca.gob.ar/vencimientos/' },
      { ...monthlySuggestion, sourceUrl: 'https://arca.gob.ar.attacker.example/' },
      { ...monthlySuggestion, sourceUrl: 'https://user@www.arca.gob.ar/vencimientos/' },
      { ...monthlySuggestion, source: 'other' },
      { ...monthlySuggestion, status: 'confirmed' },
      { ...monthlySuggestion, reviewed_by: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba' },
      { ...monthlySuggestion, reviewed_at: '2026-04-01T10:00:00Z' },
      { ...monthlySuggestion, confirmed_period_id: '9c46bfde-9f4b-4bb5-b13a-6c8c8f4c2522' },
    ]

    for (const input of invalidSuggestions) {
      expect(createTaxDueDateSuggestionBodySchema.safeParse(input).success).toBe(false)
    }
  })

  it('validates listing filters and requires a fiscal year when filtering by month', () => {
    expect(listTaxDueDateSuggestionsQuerySchema.parse({
      clientId: 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18',
      obligationId: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
      fiscalYear: '2026',
      fiscalMonth: '3',
      status: 'pending',
    })).toMatchObject({
      fiscalYear: 2026,
      fiscalMonth: 3,
      status: 'pending',
    })
    expect(listTaxDueDateSuggestionsQuerySchema.safeParse({ fiscalMonth: '3' }).success).toBe(false)
    expect(listTaxDueDateSuggestionsQuerySchema.safeParse({ status: 'unknown' }).success).toBe(false)
  })

  it('keeps confirm payload empty and limits rejection notes', () => {
    expect(confirmTaxDueDateSuggestionBodySchema.safeParse({}).success).toBe(true)
    expect(confirmTaxDueDateSuggestionBodySchema.safeParse({
      reviewedBy: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
    }).success).toBe(false)
    expect(rejectTaxDueDateSuggestionBodySchema.parse({})).toEqual({ reviewNotes: '' })
    expect(rejectTaxDueDateSuggestionBodySchema.safeParse({
      reviewNotes: 'x'.repeat(5_001),
    }).success).toBe(false)
    expect(rejectTaxDueDateSuggestionBodySchema.safeParse({
      reviewNotes: 'No corresponde.',
      reviewedAt: '2026-04-01T10:00:00Z',
    }).success).toBe(false)
  })

  it('validates the API response shape and allowed suggestion statuses', () => {
    const response = {
      id: 'fe8ce70d-c8f9-4c65-89a8-48ad404a44d1',
      clientId: 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18',
      clientName: 'KANQUI SAS',
      obligationId: '6b16cc28-0677-4aa3-96e4-4a83020ce6b8',
      obligationName: 'DDJJ IVA',
      frequency: 'monthly',
      fiscalYear: 2026,
      fiscalMonth: 3,
      suggestedDueDate: '2026-04-15',
      source: 'arca_official',
      sourceUrl: 'https://www.arca.gob.ar/vencimientos/',
      sourceRecordKey: null,
      sourceData: {},
      consultedAt: '2026-04-01T10:00:00.000Z',
      status: 'pending',
      reviewedBy: null,
      reviewedAt: null,
      reviewNotes: '',
      confirmedPeriodId: null,
      createdAt: '2026-04-01T10:00:00.000Z',
      updatedAt: '2026-04-01T10:00:00.000Z',
    }
    expect(taxDueDateSuggestionResponseSchema.safeParse(response).success).toBe(true)
    expect(taxDueDateSuggestionResponseSchema.safeParse({
      ...response,
      source: 'untrusted',
    }).success).toBe(false)
  })
})
