import { describe, expect, it } from 'vitest'
import { createClientSchema } from '../../src/schemas/clientSchemas.js'
import {
  confirmTaxDueDateSuggestionBodySchema,
  createClientTaxObligationsSchema,
  createTaxDueDateSuggestionBodySchema,
  createTaxDueDateSuggestionFixtureSchema,
  createTaxObligationPeriodSchema,
  listTaxDueDateSuggestionsQuerySchema,
  rejectTaxDueDateSuggestionBodySchema,
  taxDueDateSuggestionResponseSchema,
  updateArcaObligationMappingSchema,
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
    sourceUrl: 'https://www.arca.gob.ar/vencimientos/iva/',
    consultedAt: new Date(Date.now() - 60_000).toISOString(),
    sourceRecordKey: 'iva-2026-03-cuit-6',
    sourceTaxIdentifier: 'IVA_GENERAL',
    sourceTaxName: 'Impuesto al Valor Agregado',
    sourceDescription: 'Declaración jurada mensual de IVA',
    cuitEnding: 6,
    sourceData: {
      originalText: 'Impuesto al Valor Agregado · período 2026-03 · vence 2026-04-15 · CUIT 6',
      queriedTax: 'Impuesto al Valor Agregado',
      period: '2026-03',
      dueDate: '2026-04-15',
      cuitEnding: 6,
    },
  }

  it('accepts monthly and annual source records when the copied source values agree', () => {
    expect(createTaxDueDateSuggestionBodySchema.parse(monthlySuggestion)).toMatchObject(monthlySuggestion)
    expect(createTaxDueDateSuggestionBodySchema.safeParse({
      frequency: 'annual',
      fiscalYear: 2026,
      suggestedDueDate: '2026-06-30',
      sourceUrl: 'https://seti.afip.gob.ar/agenda/',
      consultedAt: new Date(Date.now() - 60_000).toISOString(),
      sourceRecordKey: 'ganancias-2026',
      sourceTaxIdentifier: 'GANANCIAS',
      sourceTaxName: 'Ganancias',
      sourceDescription: 'Declaración anual',
      cuitEnding: null,
      sourceData: {
        originalText: 'Ganancias 2026 vence 2026-06-30',
        queriedTax: 'Ganancias',
        period: '2026',
        dueDate: '2026-06-30',
        cuitEnding: null,
      },
    }).success).toBe(true)
  })

  it('rejects invalid URLs and mismatched source fields', () => {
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
      { ...monthlySuggestion, sourceData: { ...monthlySuggestion.sourceData, period: '2026-02' } },
      { ...monthlySuggestion, sourceData: { ...monthlySuggestion.sourceData, dueDate: '2026-04-16' } },
      { ...monthlySuggestion, sourceData: { ...monthlySuggestion.sourceData, queriedTax: 'Ganancias' } },
      { ...monthlySuggestion, sourceData: { ...monthlySuggestion.sourceData, cuitEnding: 5 } },
      { ...monthlySuggestion, consultedAt: new Date(Date.now() + 60_000).toISOString() },
    ]

    for (const input of invalidSuggestions) {
      expect(createTaxDueDateSuggestionBodySchema.safeParse(input).success).toBe(false)
    }
  })

  it('keeps test fixtures separate and requires valid period shapes', () => {
    expect(createTaxDueDateSuggestionFixtureSchema.parse({
      frequency: 'monthly',
      fiscalYear: 2026,
      fiscalMonth: 4,
      suggestedDueDate: '2026-05-15',
      fixtureLabel: 'Aceptación web Agustin',
    })).toMatchObject({ fixtureLabel: 'Aceptación web Agustin' })
    expect(createTaxDueDateSuggestionFixtureSchema.safeParse({
      frequency: 'monthly',
      fiscalYear: 2026,
      suggestedDueDate: '2026-05-15',
      fixtureLabel: 'Prueba',
    }).success).toBe(false)
  })

  it('only accepts official-domain references for obligation mappings', () => {
    expect(updateArcaObligationMappingSchema.safeParse({
      taxIdentifier: 'IVA_GENERAL',
      taxName: 'Impuesto al Valor Agregado',
      regime: null,
      sourceUrl: 'https://www.arca.gob.ar/iva/',
      requiresCuitEnding: true,
    }).success).toBe(true)
    expect(updateArcaObligationMappingSchema.safeParse({
      taxIdentifier: 'IVA_GENERAL',
      taxName: 'Impuesto al Valor Agregado',
      regime: null,
      sourceUrl: 'https://arca.gob.ar.evil.example/',
      requiresCuitEnding: true,
    }).success).toBe(false)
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
    expect(listTaxDueDateSuggestionsQuerySchema.parse({
      includeTestFixtures: 'true',
    }).includeTestFixtures).toBe(true)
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
      sourceTaxIdentifier: null,
      sourceTaxName: null,
      sourceDescription: null,
      cuitEnding: null,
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
      source: 'test_fixture',
      sourceUrl: 'https://example.test/fixtures/example',
    }).success).toBe(true)
    expect(taxDueDateSuggestionResponseSchema.safeParse({
      ...response,
      source: 'test_fixture',
      sourceUrl: 'https://www.arca.gob.ar/vencimientos/',
    }).success).toBe(false)
  })
})
