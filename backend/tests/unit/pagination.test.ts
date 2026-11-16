import { describe, expect, it } from 'vitest'
import { parsePagination, toOffset } from '../../src/utils/pagination.js'

describe('pagination', () => {
  it('uses the schema defaults when values are omitted', () => {
    expect(parsePagination({})).toEqual({ page: 1, limit: 20 })
  })

  it('coerces query-string values to integers', () => {
    expect(parsePagination({ page: '3', limit: '50' })).toEqual({ page: 3, limit: 50 })
  })

  it.each([
    ['minimum page and limit', { page: 1, limit: 1 }],
    ['maximum limit', { page: 1, limit: 100 }],
  ])('accepts %s', (_description, input) => {
    expect(parsePagination(input)).toEqual(input)
  })

  it.each([
    ['negative page', { page: -1 }],
    ['zero page', { page: 0 }],
    ['fractional page', { page: 1.5 }],
    ['non-numeric page', { page: 'page' }],
    ['zero limit', { limit: 0 }],
    ['limit above maximum', { limit: 101 }],
    ['non-numeric limit', { limit: 'many' }],
  ])('rejects %s', (_description, input) => {
    expect(() => parsePagination(input)).toThrow()
  })

  it('converts a page and limit to the expected offset', () => {
    expect(toOffset(4, 20)).toBe(60)
    expect(toOffset(1, 20)).toBe(0)
  })
})
