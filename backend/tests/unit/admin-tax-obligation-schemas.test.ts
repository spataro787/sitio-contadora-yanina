import { describe, expect, it } from 'vitest'
import { createClientSchema } from '../../src/schemas/clientSchemas.js'
import {
  createClientTaxObligationsSchema,
  createTaxObligationPeriodSchema,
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
