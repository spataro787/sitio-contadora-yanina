
import { pool } from '../config/database.js'
import type { Pool, PoolClient, QueryResultRow } from 'pg'
import type {
  CreateTaxDueDateSuggestionInput,
  CreateTaxObligationInput,
  CreateTaxObligationPeriodInput,
  TaxDueDateSuggestionActor,
  TaxDueDateSuggestionEventResponse,
  ListTaxDueDateSuggestionsQuery,
  TaxDueDateSuggestionResponse,
} from '../schemas/adminTaxObligationSchemas.js'
import { arcaDueDateSuggestionSource } from '../schemas/adminTaxObligationSchemas.js'
import { ApiError } from '../utils/apiError.js'

const obligationProjection = `
  id,
  client_id AS "clientId",
  name,
  frequency,
  fiscal_year_end_month AS "fiscalYearEndMonth",
  created_at AS "createdAt",
  updated_at AS "updatedAt"
`

const periodProjection = `
  p.id,
  o.client_id AS "clientId",
  p.obligation_id AS "obligationId",
  o.name AS "obligationName",
  p.frequency,
  CASE WHEN p.fiscal_month IS NULL
    THEN lpad(p.fiscal_year::text, 4, '0')
    ELSE lpad(p.fiscal_year::text, 4, '0') || '-' || lpad(p.fiscal_month::text, 2, '0')
  END AS period,
  to_char(p.due_date, 'YYYY-MM-DD') AS "dueDate",
  to_char(p.presented_on, 'YYYY-MM-DD') AS "presentedOn",
  p.status,
  p.observations,
  p.created_by AS "createdBy",
  p.created_at AS "createdAt",
  p.updated_at AS "updatedAt"
`

const suggestionProjection = `
  s.id,
  s.client_id AS "clientId",
  c.name AS "clientName",
  s.obligation_id AS "obligationId",
  o.name AS "obligationName",
  s.frequency,
  s.fiscal_year AS "fiscalYear",
  s.fiscal_month AS "fiscalMonth",
  to_char(s.suggested_due_date, 'YYYY-MM-DD') AS "suggestedDueDate",
  s.source,
  s.source_url AS "sourceUrl",
  s.source_record_key AS "sourceRecordKey",
  s.source_data AS "sourceData",
  to_char(s.consulted_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "consultedAt",
  s.status,
  s.reviewed_by AS "reviewedBy",
  to_char(s.reviewed_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "reviewedAt",
  s.review_notes AS "reviewNotes",
  s.confirmed_period_id AS "confirmedPeriodId",
  to_char(s.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "createdAt",
  to_char(s.updated_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "updatedAt"
`

const suggestionEventProjection = `
  e.id,
  e.suggestion_id AS "suggestionId",
  e.client_id AS "clientId",
  e.event_type AS "eventType",
  e.actor_type AS "actorType",
  e.actor_admin_id AS "actorAdminId",
  a.email AS "actorAdminEmail",
  to_char(e.occurred_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "occurredAt",
  e.previous_status AS "previousStatus",
  e.new_status AS "newStatus",
  e.related_suggestion_id AS "relatedSuggestionId",
  e.period_id AS "periodId",
  e.metadata
`

type FiscalPeriodParts = { year: number; month: number | null }
type TaxDueDateSuggestionRow = QueryResultRow & TaxDueDateSuggestionResponse
type TaxDueDateSuggestionEventRow = QueryResultRow & TaxDueDateSuggestionEventResponse

export async function listClientTaxObligations(clientId: string) {
  const result = await pool.query(
    `SELECT ${obligationProjection}
     FROM tax_obligations
     WHERE client_id = $1
     ORDER BY lower(name), id`,
    [clientId],
  )
  return result.rows
}

export async function listTaxObligationPeriods(clientId: string) {
  const result = await pool.query(
    `SELECT ${periodProjection}
     FROM tax_obligation_periods p
     JOIN tax_obligations o ON o.id = p.obligation_id
     WHERE o.client_id = $1
     ORDER BY p.fiscal_year DESC, p.fiscal_month DESC NULLS LAST, p.id`,
    [clientId],
  )
  return result.rows
}

/**
 * Obtiene los vencimientos impositivos registrados para todos los clientes
 * dentro del rango solicitado, incluyendo sus datos de identificación.
 */

export async function listAllTaxObligationDueDates(from: string, to: string) {
  const result = await pool.query(
    `SELECT
       p.id,
       o.id AS "obligationId",
       o.client_id AS "clientId",
       c.name AS "clientName",
       c.cuit,
       o.name AS "obligationName",
       p.frequency,
       CASE WHEN p.fiscal_month IS NULL
         THEN lpad(p.fiscal_year::text, 4, '0')
         ELSE lpad(p.fiscal_year::text, 4, '0') || '-' || lpad(p.fiscal_month::text, 2, '0')
       END AS period,
       to_char(p.due_date, 'YYYY-MM-DD') AS "dueDate",
       p.status,
       p.observations
     FROM tax_obligation_periods p
     JOIN tax_obligations o ON o.id = p.obligation_id
     JOIN clients c ON c.id = o.client_id
     WHERE p.due_date >= $1::date
       AND p.due_date < $2::date
     ORDER BY p.due_date, lower(c.name), lower(o.name)`,
    [from, to],
  )

  return result.rows
}

export async function listTaxDueDateSuggestions(filters: ListTaxDueDateSuggestionsQuery) {
  const conditions: string[] = []
  const values: (string | number)[] = []
  const addFilter = (column: string, value: string | number) => {
    values.push(value)
    conditions.push(`${column} = $${values.length}`)
  }

  if (filters.clientId) addFilter('s.client_id', filters.clientId)
  if (filters.obligationId) addFilter('s.obligation_id', filters.obligationId)
  if (filters.fiscalYear !== undefined) addFilter('s.fiscal_year', filters.fiscalYear)
  if (filters.fiscalMonth !== undefined) addFilter('s.fiscal_month', filters.fiscalMonth)
  if (filters.status) addFilter('s.status', filters.status)

  const result = await pool.query<TaxDueDateSuggestionRow>(
    `SELECT ${suggestionProjection}
     FROM tax_due_date_suggestions s
     JOIN clients c ON c.id = s.client_id
     JOIN tax_obligations o ON o.id = s.obligation_id
     ${conditions.length ? `WHERE ${conditions.join(' AND ')}` : ''}
     ORDER BY CASE s.status
                WHEN 'pending' THEN 0
                WHEN 'confirmed' THEN 1
                WHEN 'rejected' THEN 2
                ELSE 3
              END,
              s.consulted_at DESC,
              s.id`,
    values,
  )

  return result.rows
}

export async function findTaxDueDateSuggestion(
  suggestionId: string,
  connection: Pool | PoolClient = pool,
) {
  const result = await connection.query<TaxDueDateSuggestionRow>(
    `SELECT ${suggestionProjection}
     FROM tax_due_date_suggestions s
     JOIN clients c ON c.id = s.client_id
     JOIN tax_obligations o ON o.id = s.obligation_id
     WHERE s.id = $1`,
    [suggestionId],
  )
  return result.rows[0] ?? null
}

export async function listTaxDueDateSuggestionEvents(suggestionId: string) {
  const result = await pool.query<TaxDueDateSuggestionEventRow>(
    `SELECT ${suggestionEventProjection}
     FROM tax_due_date_suggestion_events e
     LEFT JOIN admin_users a ON a.id = e.actor_admin_id
     WHERE e.suggestion_id = $1
     ORDER BY e.occurred_at, e.id`,
    [suggestionId],
  )
  return result.rows
}

export async function createArcaDueDateSuggestion(
  input: CreateTaxDueDateSuggestionInput,
  actor: TaxDueDateSuggestionActor,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const obligation = await client.query<{ frequency: 'monthly' | 'annual' }>(
      `SELECT frequency
       FROM tax_obligations
       WHERE id = $1 AND client_id = $2
       FOR UPDATE`,
      [input.obligationId, input.clientId],
    )
    if (!obligation.rows[0]) {
      throw new ApiError(404, 'No se encontró la obligación para ese cliente.', 'TAX_OBLIGATION_NOT_FOUND')
    }
    if (obligation.rows[0].frequency !== input.frequency) {
      throw new ApiError(400, 'La frecuencia de la sugerencia no coincide con la obligación.', 'VALIDATION_ERROR')
    }

    const exactSuggestion = await client.query<{ id: string; status: string }>(
      `SELECT id, status
       FROM tax_due_date_suggestions
       WHERE client_id = $1
         AND obligation_id = $2
         AND fiscal_year = $3
         AND fiscal_month IS NOT DISTINCT FROM $4
         AND suggested_due_date = $5
         AND source = $6
       FOR UPDATE`,
      [
        input.clientId,
        input.obligationId,
        input.fiscalYear,
        input.fiscalMonth,
        input.suggestedDueDate,
        arcaDueDateSuggestionSource,
      ],
    )

    const existing = exactSuggestion.rows[0]
    if (existing) {
      const suggestion = await findTaxDueDateSuggestion(existing.id, client)
      if (!suggestion) throw new Error('No se pudo recuperar la sugerencia existente.')
      await client.query('COMMIT')
      return suggestion
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO tax_due_date_suggestions
         (client_id, obligation_id, frequency, fiscal_year, fiscal_month,
          suggested_due_date, source, source_url, source_record_key, source_data, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, 'pending')
       RETURNING id`,
      [
        input.clientId,
        input.obligationId,
        input.frequency,
        input.fiscalYear,
        input.fiscalMonth,
        input.suggestedDueDate,
        arcaDueDateSuggestionSource,
        input.sourceUrl,
        input.sourceRecordKey,
        JSON.stringify(input.sourceData),
      ],
    )
    const suggestionId = inserted.rows[0]!.id
    await insertTaxDueDateSuggestionEvent(client, {
      suggestionId,
      clientId: input.clientId,
      eventType: 'created',
      actor,
      previousStatus: null,
      newStatus: 'pending',
      metadata: {
        sourceUrl: input.sourceUrl,
        sourceRecordKey: input.sourceRecordKey,
      },
    })

    const superseded = await client.query<{ id: string }>(
      `SELECT id
       FROM tax_due_date_suggestions
       WHERE client_id = $1
         AND obligation_id = $2
         AND fiscal_year = $3
         AND fiscal_month IS NOT DISTINCT FROM $4
         AND suggested_due_date <> $5
         AND source = $6
         AND status = 'pending'
       FOR UPDATE`,
      [
        input.clientId,
        input.obligationId,
        input.fiscalYear,
        input.fiscalMonth,
        input.suggestedDueDate,
        arcaDueDateSuggestionSource,
      ],
    )
    for (const prior of superseded.rows) {
      const updated = await client.query<{ id: string }>(
        `UPDATE tax_due_date_suggestions
         SET status = 'superseded'
         WHERE id = $1 AND status = 'pending'
         RETURNING id`,
        [prior.id],
      )
      if (updated.rowCount !== 1) continue
      await insertTaxDueDateSuggestionEvent(client, {
        suggestionId: prior.id,
        clientId: input.clientId,
        eventType: 'superseded',
        actor,
        previousStatus: 'pending',
        newStatus: 'superseded',
        relatedSuggestionId: suggestionId,
        metadata: {},
      })
    }

    const suggestion = await findTaxDueDateSuggestion(suggestionId, client)
    if (!suggestion) throw new Error('No se pudo recuperar la sugerencia recién registrada.')
    await client.query('COMMIT')
    return suggestion
  } catch (error) {
    await client.query('ROLLBACK')
    throw mapTaxObligationConflict(error)
  } finally {
    client.release()
  }
}

export async function confirmArcaDueDateSuggestion(
  suggestionId: string,
  adminUserId: string,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const scope = await client.query<{ client_id: string; obligation_id: string }>(
      `SELECT client_id, obligation_id
       FROM tax_due_date_suggestions
       WHERE id = $1`,
      [suggestionId],
    )
    const suggestionScope = scope.rows[0]
    if (!suggestionScope) {
      await client.query('ROLLBACK')
      return null
    }

    const obligation = await client.query<{ frequency: 'monthly' | 'annual' }>(
      `SELECT frequency
       FROM tax_obligations
       WHERE id = $1 AND client_id = $2
       FOR UPDATE`,
      [suggestionScope.obligation_id, suggestionScope.client_id],
    )
    if (!obligation.rows[0]) {
      throw new ApiError(409, 'La sugerencia ya no coincide con la obligación fiscal.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    }

    const selected = await client.query<{
      client_id: string
      obligation_id: string
      frequency: 'monthly' | 'annual'
      fiscal_year: number
      fiscal_month: number | null
      suggested_due_date: string
      status: string
    }>(
      `SELECT client_id, obligation_id, frequency, fiscal_year, fiscal_month,
              to_char(suggested_due_date, 'YYYY-MM-DD') AS suggested_due_date, status
       FROM tax_due_date_suggestions
       WHERE id = $1
       FOR UPDATE`,
      [suggestionId],
    )
    const suggestion = selected.rows[0]
    if (!suggestion) throw new ApiError(409, 'La sugerencia cambió durante la revisión.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    if (
      suggestion.client_id !== suggestionScope.client_id ||
      suggestion.obligation_id !== suggestionScope.obligation_id ||
      suggestion.frequency !== obligation.rows[0].frequency
    ) {
      throw new ApiError(409, 'La sugerencia ya no coincide con la obligación fiscal.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    }
    if (suggestion.status !== 'pending') {
      throw new ApiError(409, 'La sugerencia ya fue revisada y no está pendiente.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    }

    const existingPeriod = await client.query<{
      id: string
      due_date: string | null
      presented_on: string | null
      status: 'pending' | 'in_progress' | 'presented'
      observations: string
    }>(
      `SELECT id,
              to_char(due_date, 'YYYY-MM-DD') AS due_date,
              to_char(presented_on, 'YYYY-MM-DD') AS presented_on,
              status,
              observations
       FROM tax_obligation_periods
       WHERE obligation_id = $1
         AND frequency = $2
         AND fiscal_year = $3
         AND fiscal_month IS NOT DISTINCT FROM $4
       FOR UPDATE`,
      [
        suggestion.obligation_id,
        suggestion.frequency,
        suggestion.fiscal_year,
        suggestion.fiscal_month,
      ],
    )

    const period = existingPeriod.rows[0]
    let periodId: string
    if (period?.due_date && period.due_date !== suggestion.suggested_due_date) {
      throw new ApiError(409, 'El período ya tiene una fecha distinta; no se modificó la fecha existente.', 'TAX_OBLIGATION_PERIOD_CONFLICT')
    }

    const periodLabel = formatFiscalPeriod(suggestion.fiscal_year, suggestion.fiscal_month)
    if (!period) {
      const insertedPeriod = await client.query<{ id: string }>(
        `INSERT INTO tax_obligation_periods
           (obligation_id, frequency, fiscal_year, fiscal_month, due_date, presented_on, status, observations, created_by)
         VALUES ($1, $2, $3, $4, $5, NULL, 'pending', '', $6)
         RETURNING id`,
        [
          suggestion.obligation_id,
          suggestion.frequency,
          suggestion.fiscal_year,
          suggestion.fiscal_month,
          suggestion.suggested_due_date,
          adminUserId,
        ],
      )
      periodId = insertedPeriod.rows[0]!.id
      await insertTaxObligationPeriodHistory(client, periodId, adminUserId, {}, {
        period: periodLabel,
        dueDate: suggestion.suggested_due_date,
        presentedOn: null,
        status: 'pending',
        observations: '',
        source: arcaDueDateSuggestionSource,
        suggestionId,
      })
    } else {
      periodId = period.id
      if (period.due_date === null) {
        const previousValues = {
          period: periodLabel,
          dueDate: null,
          presentedOn: period.presented_on,
          status: period.status,
          observations: period.observations,
        }
        const newValues = {
          ...previousValues,
          dueDate: suggestion.suggested_due_date,
          source: arcaDueDateSuggestionSource,
          suggestionId,
        }
        await insertTaxObligationPeriodHistory(client, periodId, adminUserId, previousValues, newValues)
        await client.query(
          'UPDATE tax_obligation_periods SET due_date = $2 WHERE id = $1',
          [periodId, suggestion.suggested_due_date],
        )
      }
    }

    const reviewed = await client.query(
      `UPDATE tax_due_date_suggestions
       SET status = 'confirmed',
           reviewed_by = $2,
           reviewed_at = NOW(),
           confirmed_period_id = $3
       WHERE id = $1 AND status = 'pending'
       RETURNING id`,
      [suggestionId, adminUserId, periodId],
    )
    if (reviewed.rowCount !== 1) {
      throw new ApiError(409, 'La sugerencia ya fue revisada y no está pendiente.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    }
    await insertTaxDueDateSuggestionEvent(client, {
      suggestionId,
      clientId: suggestion.client_id,
      eventType: 'confirmed',
      actor: { type: 'admin', adminUserId },
      previousStatus: 'pending',
      newStatus: 'confirmed',
      periodId,
      metadata: {},
    })

    const result = await findTaxDueDateSuggestion(suggestionId, client)
    if (!result) throw new Error('No se pudo recuperar la sugerencia confirmada.')
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw mapTaxObligationConflict(error)
  } finally {
    client.release()
  }
}

export async function rejectArcaDueDateSuggestion(
  suggestionId: string,
  adminUserId: string,
  reviewNotes: string,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const selected = await client.query<{ status: string; client_id: string }>(
      `SELECT status, client_id
       FROM tax_due_date_suggestions
       WHERE id = $1
       FOR UPDATE`,
      [suggestionId],
    )
    if (!selected.rows[0]) {
      await client.query('ROLLBACK')
      return null
    }
    if (selected.rows[0].status !== 'pending') {
      throw new ApiError(409, 'La sugerencia ya fue revisada y no está pendiente.', 'TAX_DUE_DATE_SUGGESTION_CONFLICT')
    }

    await client.query(
      `UPDATE tax_due_date_suggestions
       SET status = 'rejected',
           reviewed_by = $2,
           reviewed_at = NOW(),
           review_notes = $3
       WHERE id = $1`,
      [suggestionId, adminUserId, reviewNotes],
    )
    await insertTaxDueDateSuggestionEvent(client, {
      suggestionId,
      clientId: selected.rows[0].client_id,
      eventType: 'rejected',
      actor: { type: 'admin', adminUserId },
      previousStatus: 'pending',
      newStatus: 'rejected',
      metadata: { reviewNotes },
    })

    const result = await findTaxDueDateSuggestion(suggestionId, client)
    if (!result) throw new Error('No se pudo recuperar la sugerencia rechazada.')
    await client.query('COMMIT')
    return result
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

async function insertTaxObligationPeriodHistory(
  client: PoolClient,
  periodId: string,
  adminUserId: string,
  previousValues: Record<string, unknown>,
  newValues: Record<string, unknown>,
) {
  await client.query(
    `INSERT INTO tax_obligation_period_history
       (period_id, changed_by, previous_values, new_values)
     VALUES ($1, $2, $3::jsonb, $4::jsonb)`,
    [periodId, adminUserId, JSON.stringify(previousValues), JSON.stringify(newValues)],
  )
}

async function insertTaxDueDateSuggestionEvent(
  client: PoolClient,
  event: {
    suggestionId: string
    clientId: string
    eventType: 'created' | 'confirmed' | 'rejected' | 'superseded'
    actor: TaxDueDateSuggestionActor
    previousStatus: 'pending' | null
    newStatus: 'pending' | 'confirmed' | 'rejected' | 'superseded'
    relatedSuggestionId?: string
    periodId?: string
    metadata: Record<string, unknown>
  },
) {
  await client.query(
    `INSERT INTO tax_due_date_suggestion_events
       (suggestion_id, client_id, event_type, actor_type, actor_admin_id,
        previous_status, new_status, related_suggestion_id, period_id, metadata)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
    [
      event.suggestionId,
      event.clientId,
      event.eventType,
      event.actor.type,
      event.actor.type === 'admin' ? event.actor.adminUserId : null,
      event.previousStatus,
      event.newStatus,
      event.relatedSuggestionId ?? null,
      event.periodId ?? null,
      JSON.stringify(event.metadata),
    ],
  )
}

function formatFiscalPeriod(year: number, month: number | null) {
  return month === null
    ? String(year).padStart(4, '0')
    : `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}`
}


export async function findClientTaxObligation(clientId: string, obligationId: string) {
  const result = await pool.query(
    `SELECT ${obligationProjection}
     FROM tax_obligations
     WHERE client_id = $1 AND id = $2`,
    [clientId, obligationId],
  )
  return result.rows[0] ?? null
}

export async function createClientTaxObligations(
  clientId: string,
  obligations: CreateTaxObligationInput[],
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const owner = await client.query('SELECT id FROM clients WHERE id = $1 FOR SHARE', [clientId])
    if (!owner.rows[0]) {
      await client.query('ROLLBACK')
      return null
    }

    const created = []
    for (const obligation of obligations) {
      const result = await client.query(
        `INSERT INTO tax_obligations (client_id, name, frequency, fiscal_year_end_month)
         VALUES ($1, $2, $3, $4)
         RETURNING ${obligationProjection}`,
        [clientId, obligation.name, obligation.frequency, obligation.fiscalYearEndMonth],
      )
      created.push(result.rows[0])
    }
    await client.query('COMMIT')
    return created
  } catch (error) {
    await client.query('ROLLBACK')
    throw mapTaxObligationConflict(error)
  } finally {
    client.release()
  }
}

export async function createTaxObligationPeriod(
  clientId: string,
  obligationId: string,
  parts: FiscalPeriodParts,
  input: CreateTaxObligationPeriodInput,
  adminUserId: string,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const owner = await client.query(
      'SELECT id FROM tax_obligations WHERE id = $1 AND client_id = $2 FOR SHARE',
      [obligationId, clientId],
    )
    if (!owner.rows[0]) {
      await client.query('ROLLBACK')
      return null
    }

    const result = await client.query(
      `INSERT INTO tax_obligation_periods
         (obligation_id, frequency, fiscal_year, fiscal_month, due_date, presented_on, status, observations, created_by)
       SELECT o.id, o.frequency, $3, $4, $5, $6, $7, $8, $9
       FROM tax_obligations o
       WHERE o.id = $1 AND o.client_id = $2
       RETURNING id`,
      [
        obligationId,
        clientId,
        parts.year,
        parts.month,
        input.dueDate,
        input.presentedOn,
        input.status,
        input.observations,
        adminUserId,
      ],
    )
    const period = await findTaxObligationPeriod(clientId, result.rows[0]!.id, client)
    await client.query('COMMIT')
    return period
  } catch (error) {
    await client.query('ROLLBACK')
    throw mapTaxObligationConflict(error)
  } finally {
    client.release()
  }
}

export async function findTaxObligationPeriod(
  clientId: string,
  periodId: string,
  connection: Pool | PoolClient = pool,
) {
  const result = await connection.query(
    `SELECT ${periodProjection}
     FROM tax_obligation_periods p
     JOIN tax_obligations o ON o.id = p.obligation_id
     WHERE o.client_id = $1 AND p.id = $2`,
    [clientId, periodId],
  )
  return result.rows[0] ?? null
}

export async function updateTaxObligationPeriod(
  clientId: string,
  periodId: string,
  input: CreateTaxObligationPeriodInput,
  adminUserId: string,
  expectedUpdatedAt: string | Date,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const selected = await client.query(
      `SELECT p.id, p.obligation_id, p.frequency, p.fiscal_year, p.fiscal_month,
              to_char(p.due_date, 'YYYY-MM-DD') AS due_date,
              to_char(p.presented_on, 'YYYY-MM-DD') AS presented_on,
              p.status, p.observations, p.updated_at
       FROM tax_obligation_periods p
       JOIN tax_obligations o ON o.id = p.obligation_id
       WHERE o.client_id = $1 AND p.id = $2
       FOR UPDATE OF p`,
      [clientId, periodId],
    )
    const old = selected.rows[0]
    if (!old) {
      await client.query('ROLLBACK')
      return null
    }
    if (new Date(old.updated_at).getTime() !== new Date(expectedUpdatedAt).getTime()) {
      throw new ApiError(409, 'El período cambió desde que se abrió esta ficha. Actualizá los datos e intentá nuevamente.', 'TAX_OBLIGATION_PERIOD_CONFLICT')
    }

    const [yearText, monthText] = input.period.split('-')
    const year = Number(yearText)
    const month = monthText === undefined ? null : Number(monthText)
    const previousValues = {
      period: old.fiscal_month === null
        ? String(old.fiscal_year).padStart(4, '0')
        : `${String(old.fiscal_year).padStart(4, '0')}-${String(old.fiscal_month).padStart(2, '0')}`,
      dueDate: old.due_date,
      presentedOn: old.presented_on,
      status: old.status,
      observations: old.observations,
    }
    const newValues = {
      period: input.period,
      dueDate: input.dueDate,
      presentedOn: input.presentedOn,
      status: input.status,
      observations: input.observations,
    }

    if (JSON.stringify(previousValues) !== JSON.stringify(newValues)) {
      await client.query(
        `INSERT INTO tax_obligation_period_history
           (period_id, changed_by, previous_values, new_values)
         VALUES ($1, $2, $3, $4)`,
        [periodId, adminUserId, previousValues, newValues],
      )
      await client.query(
        `UPDATE tax_obligation_periods
         SET fiscal_year = $2, fiscal_month = $3, due_date = $4, presented_on = $5,
             status = $6, observations = $7
         WHERE id = $1`,
        [
          periodId,
          year,
          month,
          input.dueDate,
          input.presentedOn,
          input.status,
          input.observations,
        ],
      )
    }

    const updated = await findTaxObligationPeriod(clientId, periodId, client)
    await client.query('COMMIT')
    return updated
  } catch (error) {
    await client.query('ROLLBACK')
    throw mapTaxObligationConflict(error)
  } finally {
    client.release()
  }
}

export async function listTaxObligationPeriodHistory(clientId: string, periodId: string) {
  const result = await pool.query(
    `SELECT h.id,
            h.period_id AS "periodId",
            h.changed_by AS "changedBy",
            a.email AS "changedByEmail",
            h.previous_values AS "previousValues",
            h.new_values AS "newValues",
            h.changed_at AS "changedAt"
     FROM tax_obligation_period_history h
     JOIN tax_obligation_periods p ON p.id = h.period_id
     JOIN tax_obligations o ON o.id = p.obligation_id
     JOIN admin_users a ON a.id = h.changed_by
     WHERE o.client_id = $1 AND p.id = $2
     ORDER BY h.changed_at DESC, h.id`,
    [clientId, periodId],
  )
  return result.rows
}

function mapTaxObligationConflict(error: unknown) {
  if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== '23505') {
    return error
  }

  const constraint = 'constraint' in error && typeof error.constraint === 'string'
    ? error.constraint
    : ''
  if (constraint === 'tax_obligations_client_name_unique') {
    return new ApiError(409, 'El cliente ya tiene una obligación con ese nombre.', 'TAX_OBLIGATION_CONFLICT')
  }
  if (
    constraint === 'tax_obligation_periods_monthly_unique' ||
    constraint === 'tax_obligation_periods_annual_unique'
  ) {
    return new ApiError(409, 'Ese período ya está registrado para la obligación.', 'TAX_OBLIGATION_PERIOD_CONFLICT')
  }
  if (constraint === 'tax_due_date_suggestions_dedup_idx') {
    return new ApiError(409, 'La sugerencia de vencimiento ya está registrada.', 'TAX_DUE_DATE_SUGGESTION_DUPLICATE')
  }
  return error
}
