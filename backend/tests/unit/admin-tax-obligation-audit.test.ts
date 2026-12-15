import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  connect: vi.fn(),
  query: vi.fn(),
  release: vi.fn(),
}))

vi.mock('../../src/config/database.js', () => ({
  pool: {
    connect: mocks.connect,
    query: vi.fn(),
  },
}))

import { confirmArcaDueDateSuggestion } from '../../src/repositories/adminTaxObligationsRepository.js'

const suggestionId = 'fe8ce70d-c8f9-4c65-89a8-48ad404a44d1'
const clientId = 'b82a57c4-904e-4df8-a3a1-bdbd5c3c0e18'
const obligationId = '6b16cc28-0677-4aa3-96e4-4a83020ce6b8'
const adminId = '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba'
const periodId = 'a4d90fbe-7058-46ea-b1f9-ff3f15c39333'

beforeEach(() => {
  vi.clearAllMocks()
  mocks.connect.mockResolvedValue({
    query: mocks.query,
    release: mocks.release,
  })
  mocks.query.mockImplementation(async (sql: string) => {
    if (sql === 'BEGIN' || sql === 'COMMIT' || sql === 'ROLLBACK') return { rows: [], rowCount: null }
    if (sql.includes('SELECT client_id, obligation_id, source, frequency')) {
      return {
        rows: [{
          client_id: clientId,
          obligation_id: obligationId,
          source: 'arca_official',
          frequency: 'monthly',
          fiscal_year: 2026,
          fiscal_month: 3,
          suggested_due_date: '2026-04-15',
          status: 'pending',
        }],
        rowCount: 1,
      }
    }
    if (sql.includes('SELECT client_id, obligation_id')) {
      return { rows: [{ client_id: clientId, obligation_id: obligationId }], rowCount: 1 }
    }
    if (sql.includes('SELECT frequency')) {
      return { rows: [{ frequency: 'monthly' }], rowCount: 1 }
    }
    if (sql.includes('FROM tax_obligation_periods')) return { rows: [], rowCount: 0 }
    if (sql.includes('INSERT INTO tax_obligation_periods')) {
      return { rows: [{ id: periodId }], rowCount: 1 }
    }
    if (sql.includes('INSERT INTO tax_obligation_period_history')) return { rows: [], rowCount: 1 }
    if (sql.includes('UPDATE tax_due_date_suggestions')) return { rows: [{ id: suggestionId }], rowCount: 1 }
    if (sql.includes('INSERT INTO tax_due_date_suggestion_events')) {
      throw new Error('simulated audit write failure')
    }
    throw new Error(`Unexpected query in transaction test: ${sql}`)
  })
})

describe('tax due-date suggestion audit transaction', () => {
  it('rolls back period and suggestion writes when appending the audit event fails', async () => {
    await expect(confirmArcaDueDateSuggestion(suggestionId, adminId))
      .rejects.toThrow('simulated audit write failure')

    const statements = mocks.query.mock.calls.map(([sql]) => sql)
    expect(statements).toContain('BEGIN')
    expect(statements.some((sql: string) => sql.includes('INSERT INTO tax_obligation_periods'))).toBe(true)
    expect(statements.some((sql: string) => sql.includes('INSERT INTO tax_obligation_period_history'))).toBe(true)
    expect(statements.some((sql: string) => sql.includes('UPDATE tax_due_date_suggestions'))).toBe(true)
    expect(statements.some((sql: string) => sql.includes('INSERT INTO tax_due_date_suggestion_events'))).toBe(true)
    expect(statements).toContain('ROLLBACK')
    expect(statements).not.toContain('COMMIT')
    expect(mocks.release).toHaveBeenCalledOnce()
  })
})
