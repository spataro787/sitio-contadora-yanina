
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../../../src/app.js'
import { env } from '../../../src/config/env.js'
import { recordTestFixtureDueDateSuggestion } from '../../../src/services/adminTaxObligationsService.js'
import { testPool } from './testDatabase.js'
import { allowedTestOrigin, seedTestAdmin, testAdmin, testAdminCookie } from './helpers.js'

const clientInput = { name: 'KANQUI SAS', cuit: '30-71825342-6' }
env.ARCA_TEST_FIXTURES_ENABLED = true

const initialObligations = [
  { name: 'DDJJ SICOSS', frequency: 'monthly' },
  { name: 'DDJJ IVA', frequency: 'monthly' },
  { name: 'DDJJ Ingresos Brutos Córdoba', frequency: 'monthly' },
  { name: 'DDJJ Municipalidad de Córdoba', frequency: 'monthly' },
  { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
  { name: 'DDJJ Acciones y participaciones societarias', frequency: 'annual' },
  { name: 'DDJJ Rentas Pasivas', frequency: 'annual' },
  { name: 'DDJJ Publicación Balance Único', frequency: 'annual' },
]

function adminRequest(method: 'get' | 'post' | 'patch', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedTestOrigin())
    .set('Cookie', testAdminCookie())

  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')

  return call
}

async function createKanqui() {
  return adminRequest('post', '/api/admin/clients').send(clientInput)
}

async function createMonthlyArcaSuggestion(
  clientId: string,
  obligationId: string,
  suggestedDueDate: string,
) {
  return recordTestFixtureDueDateSuggestion(clientId, obligationId, {
    frequency: 'monthly',
    fiscalYear: 2026,
    fiscalMonth: 3,
    suggestedDueDate,
    fixtureLabel: 'PostgreSQL integration fixture',
  }, { type: 'system' })
}

describe('PostgreSQL: clientes y obligaciones fiscales', () => {
  it('creates KANQUI and its eight definitions without inventing contact or tax dates', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()

    expect(createdClient.status).toBe(201)
    expect(createdClient.body.data).toMatchObject({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })

    const definitions = await adminRequest('post', `/api/admin/clients/${createdClient.body.data.id}/tax-obligations`)
      .send({ obligations: initialObligations })
    expect(definitions.status).toBe(201)
    expect(definitions.body.data).toHaveLength(8)

    const storedClient = await testPool.query(
      'SELECT name, cuit, email, phone FROM clients WHERE id = $1',
      [createdClient.body.data.id],
    )
    expect(storedClient.rows[0]).toEqual({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })

    const storedDefinitions = await testPool.query(
      'SELECT name, frequency, fiscal_year_end_month FROM tax_obligations WHERE client_id = $1 ORDER BY lower(name)',
      [createdClient.body.data.id],
    )
    expect(storedDefinitions.rowCount).toBe(8)
    expect(storedDefinitions.rows.find((row) => row.name === 'DDJJ Ganancias')?.fiscal_year_end_month).toBe(12)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(0)
  })

  it('persists periods, validates presentation state, and records each modification with its administrator', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string

    const createdPeriod = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03' })
    expect(createdPeriod.status).toBe(201)
    expect(createdPeriod.body.data).toMatchObject({
      period: '2026-03',
      dueDate: null,
      presentedOn: null,
      status: 'pending',
      observations: '',
    })
    const periodId = createdPeriod.body.data.id as string

    const dueDateUpdate = await adminRequest('patch', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}`)
      .send({ dueDate: '2026-04-15', observations: 'Fecha informada por la profesional.' })
    expect(dueDateUpdate.status).toBe(200)
    expect(dueDateUpdate.body.data.dueDate).toBe('2026-04-15')

    const submitted = await adminRequest('patch', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}`)
      .send({ status: 'presented', presentedOn: '2026-04-14' })
    expect(submitted.status).toBe(200)
    expect(submitted.body.data.status).toBe('presented')
    expect(submitted.body.data.presentedOn).toBe('2026-04-14')

    const persisted = await testPool.query(
      'SELECT due_date::text AS due_date, presented_on::text AS presented_on, status FROM tax_obligation_periods WHERE id = $1',
      [periodId],
    )
    expect(persisted.rows[0]).toEqual({
      due_date: '2026-04-15',
      presented_on: '2026-04-14',
      status: 'presented',
    })

    const history = await adminRequest('get', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}/history`)
    expect(history.status).toBe(200)
    expect(history.body.data).toHaveLength(2)
    expect(history.body.data[0]).toMatchObject({
      changedBy: testAdmin.id,
      changedByEmail: testAdmin.email,
      previousValues: expect.objectContaining({ status: 'pending', presentedOn: null }),
      newValues: expect.objectContaining({ status: 'presented', presentedOn: '2026-04-14' }),
    })
  })

  it('rejects duplicate fiscal periods and invalid presentation states without partial persistence', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const path = `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`

    const invalid = await adminRequest('post', path).send({ period: '2026-03', status: 'presented' })
    expect(invalid.status).toBe(400)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(0)

    const first = await adminRequest('post', path).send({ period: '2026-03' })
    expect(first.status).toBe(201)
    const duplicate = await adminRequest('post', path).send({ period: '2026-03' })
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('TAX_OBLIGATION_PERIOD_CONFLICT')
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(1)
  })

  it('keeps test fixtures separate and reopens the current date after an official correction', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string

    const first = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')
    const repeated = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')
    expect(repeated.id).toBe(first.id)
    expect(first).toMatchObject({
      source: 'test_fixture',
      status: 'pending',
      fiscalYear: 2026,
      fiscalMonth: 3,
      suggestedDueDate: '2026-04-15',
    })
    const firstEvents = await testPool.query(
      `SELECT event_type, actor_type, actor_admin_id, previous_status, new_status, metadata
       FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1`,
      [first.id],
    )
    expect(firstEvents.rows).toHaveLength(2)
    expect(firstEvents.rows[0]).toMatchObject({
      event_type: 'created',
      actor_type: 'system',
      actor_admin_id: null,
      previous_status: null,
      new_status: 'pending',
      metadata: {
        sourceUrl: expect.stringMatching(/^https:\/\/example\.test\/fixtures\/arca-suggestion\//),
        sourceRecordKey: expect.stringMatching(/^fixture:/),
      },
    })
    expect(firstEvents.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({ event_type: 'source_updated' }),
    ]))

    const correction = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-16')
    const stored = await testPool.query(
      `SELECT status, suggested_due_date::text AS suggested_due_date
       FROM tax_due_date_suggestions
       WHERE client_id = $1
       ORDER BY suggested_due_date`,
      [clientId],
    )
    expect(correction.id).not.toBe(first.id)
    expect(stored.rows).toEqual([
      { status: 'superseded', suggested_due_date: '2026-04-15' },
      { status: 'pending', suggested_due_date: '2026-04-16' },
    ])
    const events = await testPool.query(
      `SELECT suggestion_id, event_type, actor_type, previous_status, new_status, related_suggestion_id
       FROM tax_due_date_suggestion_events
       WHERE client_id = $1
       ORDER BY occurred_at, id`,
      [clientId],
    )
    expect(events.rows).toHaveLength(4)
    expect(events.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({
        suggestion_id: first.id,
        event_type: 'superseded',
        actor_type: 'system',
        previous_status: 'pending',
        new_status: 'superseded',
        related_suggestion_id: correction.id,
      }),
      expect.objectContaining({
        suggestion_id: correction.id,
        event_type: 'created',
        actor_type: 'system',
        previous_status: null,
        new_status: 'pending',
        related_suggestion_id: null,
      }),
    ]))

    const restored = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')
    expect(restored.id).toBe(first.id)
    const restoredStates = await testPool.query(
      `SELECT status, suggested_due_date::text AS suggested_due_date
       FROM tax_due_date_suggestions
       WHERE client_id = $1
       ORDER BY suggested_due_date`,
      [clientId],
    )
    expect(restoredStates.rows).toEqual([
      { status: 'pending', suggested_due_date: '2026-04-15' },
      { status: 'superseded', suggested_due_date: '2026-04-16' },
    ])
    const restoredEvents = await testPool.query(
      `SELECT event_type, previous_status, new_status, related_suggestion_id
       FROM tax_due_date_suggestion_events
       WHERE client_id = $1`,
      [clientId],
    )
    expect(restoredEvents.rows).toHaveLength(6)
    expect(restoredEvents.rows).toEqual(expect.arrayContaining([
      expect.objectContaining({
        event_type: 'reopened',
        previous_status: 'superseded',
        new_status: 'pending',
        related_suggestion_id: null,
      }),
      expect.objectContaining({
        event_type: 'superseded',
        previous_status: 'pending',
        new_status: 'superseded',
        related_suggestion_id: first.id,
      }),
    ]))
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(0)
    expect((await testPool.query('SELECT id FROM calendar_events')).rowCount).toBe(0)
  })

  it('rejects writes to another client obligation and does not create cross-client events', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const otherClient = await testPool.query<{ id: string }>(
      `INSERT INTO clients (name, email, phone)
       VALUES ('Cliente aislado', NULL, NULL)
       RETURNING id`,
    )
    const otherObligation = await testPool.query<{ id: string }>(
      `INSERT INTO tax_obligations (client_id, name, frequency)
       VALUES ($1, 'DDJJ IVA aislada', 'monthly')
       RETURNING id`,
      [otherClient.rows[0]!.id],
    )

    await expect(createMonthlyArcaSuggestion(
      clientId,
      otherObligation.rows[0]!.id,
      '2026-04-15',
    )).rejects.toMatchObject({ statusCode: 404 })

    expect((await testPool.query('SELECT id FROM tax_due_date_suggestions')).rowCount).toBe(0)
    expect((await testPool.query('SELECT id FROM tax_due_date_suggestion_events')).rowCount).toBe(0)
  })

  it('confirms a suggestion atomically, creates a pending period, and records its history', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')

    const confirmed = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`)
      .send({})
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data).toMatchObject({
      status: 'confirmed',
      reviewedBy: testAdmin.id,
      confirmedPeriodId: expect.any(String),
    })

    const period = await testPool.query(
      `SELECT due_date::text AS due_date, presented_on::text AS presented_on, status, created_by
       FROM tax_obligation_periods
       WHERE id = $1`,
      [confirmed.body.data.confirmedPeriodId],
    )
    expect(period.rows[0]).toEqual({
      due_date: '2026-04-15',
      presented_on: null,
      status: 'pending',
      created_by: testAdmin.id,
    })

    const history = await testPool.query(
      'SELECT previous_values, new_values, changed_by FROM tax_obligation_period_history WHERE period_id = $1',
      [confirmed.body.data.confirmedPeriodId],
    )
    expect(history.rows).toHaveLength(1)
    expect(history.rows[0]).toMatchObject({
      previous_values: {},
      new_values: {
        period: '2026-03',
        dueDate: '2026-04-15',
        status: 'pending',
        source: 'test_fixture',
        suggestionId: suggestion.id,
      },
      changed_by: testAdmin.id,
    })
    const suggestionEvents = await testPool.query(
      `SELECT event_type, actor_type, actor_admin_id, previous_status, new_status, period_id
       FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1
       ORDER BY occurred_at, id`,
      [suggestion.id],
    )
    expect(suggestionEvents.rows).toEqual([{
      event_type: 'created',
      actor_type: 'system',
      actor_admin_id: null,
      previous_status: null,
      new_status: 'pending',
      period_id: null,
    }, {
      event_type: 'confirmed',
      actor_type: 'admin',
      actor_admin_id: testAdmin.id,
      previous_status: 'pending',
      new_status: 'confirmed',
      period_id: confirmed.body.data.confirmedPeriodId,
    }])

    const calendar = await adminRequest(
      'get',
      '/api/admin/calendar/events?from=2026-04-01T00%3A00%3A00Z&to=2026-05-01T00%3A00%3A00Z',
    )
    expect(calendar.body.data).not.toContainEqual(expect.objectContaining({
      id: `tax-due-${confirmed.body.data.confirmedPeriodId}`,
      source: 'tax_obligation',
    }))
    expect((await testPool.query(
      'SELECT is_test_fixture FROM tax_obligation_periods WHERE id = $1',
      [confirmed.body.data.confirmedPeriodId],
    )).rows[0]?.is_test_fixture).toBe(true)

    const duplicateConfirmation = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`)
      .send({})
    expect(duplicateConfirmation.status).toBe(409)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(1)
    expect((await testPool.query(
      `SELECT id FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1 AND event_type = 'confirmed'`,
      [suggestion.id],
    )).rowCount).toBe(1)
  })

  it('fills only an empty period date and preserves its presentation state', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const periodResponse = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03', status: 'in_progress' })
    const periodId = periodResponse.body.data.id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')

    const confirmed = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`)
      .send({})
    expect(confirmed.status).toBe(200)
    const period = await testPool.query(
      'SELECT due_date::text AS due_date, presented_on::text AS presented_on, status FROM tax_obligation_periods WHERE id = $1',
      [periodId],
    )
    expect(period.rows[0]).toEqual({
      due_date: '2026-04-15',
      presented_on: null,
      status: 'in_progress',
    })
    const history = await testPool.query(
      'SELECT previous_values, new_values FROM tax_obligation_period_history WHERE period_id = $1',
      [periodId],
    )
    expect(history.rows).toHaveLength(1)
    expect(history.rows[0]?.previous_values).toMatchObject({ dueDate: null, status: 'in_progress' })
    expect(history.rows[0]?.new_values).toMatchObject({ dueDate: '2026-04-15', status: 'in_progress' })
  })

  it('does not overwrite a manual date and allows rejecting the still-pending suggestion', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const periodResponse = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03', dueDate: '2026-04-14' })
    const periodId = periodResponse.body.data.id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')

    const conflict = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`)
      .send({})
    expect(conflict.status).toBe(409)
    expect(conflict.body.error.code).toBe('TAX_OBLIGATION_PERIOD_CONFLICT')
    const stillPending = await testPool.query(
      'SELECT status, reviewed_by, reviewed_at, confirmed_period_id FROM tax_due_date_suggestions WHERE id = $1',
      [suggestion.id],
    )
    expect(stillPending.rows[0]).toEqual({
      status: 'pending',
      reviewed_by: null,
      reviewed_at: null,
      confirmed_period_id: null,
    })
    expect((await testPool.query(
      'SELECT due_date::text AS due_date FROM tax_obligation_periods WHERE id = $1',
      [periodId],
    )).rows[0]?.due_date).toBe('2026-04-14')

    const rejected = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/reject`)
      .send({ reviewNotes: 'La fecha manual existente se conserva.' })
    expect(rejected.status).toBe(200)
    expect(rejected.body.data).toMatchObject({
      status: 'rejected',
      reviewedBy: testAdmin.id,
      reviewNotes: 'La fecha manual existente se conserva.',
    })
    const review = await testPool.query(
      'SELECT status, reviewed_by, reviewed_at, review_notes, confirmed_period_id FROM tax_due_date_suggestions WHERE id = $1',
      [suggestion.id],
    )
    expect(review.rows[0]).toMatchObject({
      status: 'rejected',
      reviewed_by: testAdmin.id,
      review_notes: 'La fecha manual existente se conserva.',
      confirmed_period_id: null,
    })
    expect(review.rows[0]?.reviewed_at).toBeInstanceOf(Date)
    const rejectionEvent = await testPool.query(
      `SELECT event_type, actor_type, actor_admin_id, previous_status, new_status, metadata
       FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1 AND event_type = 'rejected'`,
      [suggestion.id],
    )
    expect(rejectionEvent.rows[0]).toMatchObject({
      event_type: 'rejected',
      actor_type: 'admin',
      actor_admin_id: testAdmin.id,
      previous_status: 'pending',
      new_status: 'rejected',
      metadata: { reviewNotes: 'La fecha manual existente se conserva.' },
    })
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(1)
  })

  it('links an existing period with the same due date without creating a duplicate', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const periodResponse = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03', dueDate: '2026-04-15' })
    const periodId = periodResponse.body.data.id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')

    const confirmed = await adminRequest('post', `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`)
      .send({})
    expect(confirmed.status).toBe(200)
    expect(confirmed.body.data.confirmedPeriodId).toBe(periodId)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(1)
    expect((await testPool.query(
      `SELECT period_id FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1 AND event_type = 'confirmed'`,
      [suggestion.id],
    )).rows[0]?.period_id).toBe(periodId)
    expect((await testPool.query(
      'SELECT id FROM tax_obligation_period_history WHERE period_id = $1',
      [periodId],
    )).rowCount).toBe(0)
  })

  it('serializes concurrent confirmation requests into one period and one audit event', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')
    const confirmPath = `/api/admin/tax-due-date-suggestions/${suggestion.id}/confirm`

    const [first, second] = await Promise.all([
      adminRequest('post', confirmPath).send({}),
      adminRequest('post', confirmPath).send({}),
    ])

    expect([first.status, second.status].sort()).toEqual([200, 409])
    expect((await testPool.query(
      `SELECT id FROM tax_obligation_periods
       WHERE obligation_id = $1 AND fiscal_year = 2026 AND fiscal_month = 3`,
      [obligationId],
    )).rowCount).toBe(1)
    expect((await testPool.query(
      `SELECT id FROM tax_due_date_suggestion_events
       WHERE suggestion_id = $1 AND event_type = 'confirmed'`,
      [suggestion.id],
    )).rowCount).toBe(1)
    expect((await testPool.query(
      `SELECT id FROM tax_obligation_period_history
       WHERE period_id = $1`,
      [first.status === 200 ? first.body.data.confirmedPeriodId : second.body.data.confirmedPeriodId],
    )).rowCount).toBe(1)
  })

  it('prevents ordinary updates and deletes of suggestion audit events', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const suggestion = await createMonthlyArcaSuggestion(clientId, obligationId, '2026-04-15')
    const event = await testPool.query<{ id: string }>(
      'SELECT id FROM tax_due_date_suggestion_events WHERE suggestion_id = $1',
      [suggestion.id],
    )
    const eventId = event.rows[0]!.id

    await expect(testPool.query(
      `UPDATE tax_due_date_suggestion_events
       SET metadata = '{"tampered": true}'::jsonb
       WHERE id = $1`,
      [eventId],
    )).rejects.toThrow('append-only')
    await expect(testPool.query(
      'DELETE FROM tax_due_date_suggestion_events WHERE id = $1',
      [eventId],
    )).rejects.toThrow('append-only')
    await expect(testPool.query(
      'TRUNCATE tax_due_date_suggestion_events',
    )).rejects.toThrow('append-only')
    expect((await testPool.query(
      'SELECT event_type, new_status FROM tax_due_date_suggestion_events WHERE id = $1',
      [eventId],
    )).rows[0]).toEqual({ event_type: 'created', new_status: 'pending' })
  })
})
