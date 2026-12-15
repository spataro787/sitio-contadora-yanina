
import { randomUUID } from 'node:crypto'
import { pool } from '../config/database.js'
import type { Pool, PoolClient, QueryResultRow } from 'pg'
import type {
  CreateTaxDueDateSuggestionInput,
  CreateTaxDueDateSuggestionFixtureInput,
  CreateTaxObligationInput,
  CreateTaxObligationPeriodInput,
  UpdateArcaObligationMappingInput,
  TaxDueDateSuggestionActor,
  TaxDueDateSuggestionEventResponse,
  ListTaxDueDateSuggestionsQuery,
  TaxDueDateSuggestionResponse,
  TaxDueDateSuggestionSource,
} from '../schemas/adminTaxObligationSchemas.js'
import {
  arcaDueDateSuggestionSource,
  testFixtureDueDateSuggestionSource,
} from '../schemas/adminTaxObligationSchemas.js'
import { ApiError } from '../utils/apiError.js'
import { isValidCuit } from '../utils/cuit.js'

const obligationProjection = `
  id,
  client_id AS "clientId",
  name,
  frequency,
  fiscal_year_end_month AS "fiscalYearEndMonth",
  arca_tax_identifier AS "arcaTaxIdentifier",
  arca_tax_name AS "arcaTaxName",
  arca_regime AS "arcaRegime",
  arca_source_url AS "arcaSourceUrl",
  arca_requires_cuit_ending AS "arcaRequiresCuitEnding",
  arca_mapped_by AS "arcaMappedBy",
  to_char(arca_mapped_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS "arcaMappedAt",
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
  p.is_test_fixture AS "isTestFixture",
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
  s.source_tax_identifier AS "sourceTaxIdentifier",
  s.source_tax_name AS "sourceTaxName",
  s.source_description AS "sourceDescription",
  s.cuit_ending AS "cuitEnding",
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
       AND p.is_test_fixture = FALSE
     ORDER BY p.due_date, lower(c.name), lower(o.name)`,
    [from, to],
  )

  return result.rows
}

export async function listTaxDueDateSuggestions(
  filters: ListTaxDueDateSuggestionsQuery,
  includeTestFixtures = false,
) {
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
  conditions.push(includeTestFixtures
    ? "s.source IN ('arca_official', 'test_fixture')"
    : "s.source = 'arca_official'")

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
  includeTestFixtures = false,
) {
  const result = await connection.query<TaxDueDateSuggestionRow>(
    `SELECT ${suggestionProjection}
     FROM tax_due_date_suggestions s
     JOIN clients c ON c.id = s.client_id
     JOIN tax_obligations o ON o.id = s.obligation_id
     WHERE s.id = $1
       AND ($2::boolean OR s.source <> 'test_fixture')`,
    [suggestionId, includeTestFixtures],
  )
  return result.rows[0] ?? null
}

export async function listTaxDueDateSuggestionEvents(
  suggestionId: string,
  includeTestFixtures = false,
) {
  const result = await pool.query<TaxDueDateSuggestionEventRow>(
    `SELECT ${suggestionEventProjection}
     FROM tax_due_date_suggestion_events e
     JOIN tax_due_date_suggestions s ON s.id = e.suggestion_id
     LEFT JOIN admin_users a ON a.id = e.actor_admin_id
     WHERE e.suggestion_id = $1
       AND ($2::boolean OR s.source <> 'test_fixture')
     ORDER BY e.occurred_at, e.id`,
    [suggestionId, includeTestFixtures],
  )
  return result.rows
}

export async function getCurrentDatabaseName() {
  const result = await pool.query<{ databaseName: string }>(
    'SELECT current_database() AS "databaseName"',
  )
  return result.rows[0]?.databaseName ?? null
}

export async function updateArcaObligationMapping(
  clientId: string,
  obligationId: string,
  mapping: UpdateArcaObligationMappingInput,
  adminUserId: string,
) {
  const result = await pool.query(
    `UPDATE tax_obligations
     SET arca_tax_identifier = $3,
         arca_tax_name = $4,
         arca_regime = $5,
         arca_source_url = $6,
         arca_requires_cuit_ending = $7,
         arca_mapped_by = $8,
         arca_mapped_at = NOW()
     WHERE client_id = $1 AND id = $2
     RETURNING ${obligationProjection}`,
    [
      clientId,
      obligationId,
      mapping.taxIdentifier,
      mapping.taxName,
      mapping.regime,
      mapping.sourceUrl,
      mapping.requiresCuitEnding,
      adminUserId,
    ],
  )
  return result.rows[0] ?? null
}

export async function createArcaDueDateSuggestion(
  input: CreateTaxDueDateSuggestionInput,
  actor: TaxDueDateSuggestionActor,
) {
  return createDueDateSuggestion(input, actor, arcaDueDateSuggestionSource)
}

export async function createTestFixtureDueDateSuggestion(
  clientId: string,
  obligationId: string,
  input: CreateTaxDueDateSuggestionFixtureInput,
  actor: TaxDueDateSuggestionActor,
) {
  const fixtureId = randomUUID()
  return createDueDateSuggestion({
    clientId,
    obligationId,
    ...input,
    sourceUrl: `https://example.test/fixtures/arca-suggestion/${fixtureId}`,
    sourceRecordKey: `fixture:${fixtureId}`,
    sourceTaxIdentifier: 'TEST_FIXTURE',
    sourceTaxName: 'PRUEBA — NO OFICIAL',
    sourceDescription: input.fixtureLabel,
    cuitEnding: null,
    consultedAt: new Date().toISOString(),
    sourceData: {
      fixture: true,
      fixtureLabel: input.fixtureLabel,
      warning: 'PRUEBA — NO OFICIAL. No representa datos publicados por ARCA.',
    },
  }, actor, testFixtureDueDateSuggestionSource)
}

type SuggestionWriteInput = {
  clientId: string
  obligationId: string
  frequency: 'monthly' | 'annual'
  fiscalYear: number
  fiscalMonth: number | null
  suggestedDueDate: string
  sourceUrl: string
  sourceRecordKey: string
  sourceTaxIdentifier: string
  sourceTaxName: string
  sourceDescription: string
  cuitEnding: number | null
  consultedAt: string
  sourceData: Record<string, unknown>
}

async function createDueDateSuggestion(
  input: SuggestionWriteInput,
  actor: TaxDueDateSuggestionActor,
  source: TaxDueDateSuggestionSource,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const obligation = await client.query<{
      frequency: 'monthly' | 'annual'
      cuit: string | null
      arca_tax_identifier: string | null
      arca_tax_name: string | null
      arca_requires_cuit_ending: boolean | null
    }>(
      `SELECT o.frequency, c.cuit, o.arca_tax_identifier, o.arca_tax_name,
              o.arca_requires_cuit_ending
       FROM tax_obligations o
       JOIN clients c ON c.id = o.client_id
       WHERE o.id = $1 AND o.client_id = $2
       FOR UPDATE OF o`,
      [input.obligationId, input.clientId],
    )
    if (!obligation.rows[0]) {
      throw new ApiError(404, 'No se encontró la obligación para ese cliente.', 'TAX_OBLIGATION_NOT_FOUND')
    }
    if (obligation.rows[0].frequency !== input.frequency) {
      throw new ApiError(400, 'La frecuencia de la sugerencia no coincide con la obligación.', 'VALIDATION_ERROR')
    }
    if (source === arcaDueDateSuggestionSource) {
      const owner = obligation.rows[0]
      if (owner.cuit && !isValidCuit(owner.cuit)) {
        throw new ApiError(
          409,
          'El CUIT del cliente no es válido y debe corregirse antes de registrar una consulta oficial.',
          'ARCA_INVALID_CLIENT_CUIT',
        )
      }
      if (
        owner.arca_tax_identifier !== input.sourceTaxIdentifier ||
        owner.arca_tax_name?.toLocaleLowerCase('es') !== input.sourceTaxName.toLocaleLowerCase('es')
      ) {
        throw new ApiError(
          409,
          'El impuesto de la fuente no coincide con la clasificación ARCA confirmada de esta obligación.',
          'ARCA_OBLIGATION_MAPPING_CONFLICT',
        )
      }
      if (owner.arca_requires_cuit_ending) {
        if (!owner.cuit || !isValidCuit(owner.cuit) || input.cuitEnding === null) {
          throw new ApiError(
            409,
            'La obligación requiere un CUIT válido y su terminación para consultar este vencimiento.',
            'ARCA_CUIT_REQUIRED',
          )
        }
        if (Number(owner.cuit.at(-1)) !== input.cuitEnding) {
          throw new ApiError(
            409,
            'La terminación de CUIT de la fuente no coincide con el cliente.',
            'ARCA_CUIT_ENDING_CONFLICT',
          )
        }
      } else if (input.cuitEnding !== null) {
        throw new ApiError(
          400,
          'La clasificación de esta obligación indica que la terminación de CUIT no aplica.',
          'VALIDATION_ERROR',
        )
      }
    }

    const exactSuggestion = await client.query<{
      id: string
      status: string
      source_url: string
      source_record_key: string | null
      source_tax_identifier: string | null
      source_tax_name: string | null
      source_description: string | null
      cuit_ending: number | null
      source_data: Record<string, unknown>
      consulted_at: Date
    }>(
      `SELECT id, status, source_url, source_record_key, source_tax_identifier,
              source_tax_name, source_description, cuit_ending, source_data, consulted_at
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
        source,
      ],
    )

    const existing = exactSuggestion.rows[0]
    if (existing) {
      if (existing.status === 'superseded') {
        await client.query(
          `UPDATE tax_due_date_suggestions
           SET status = 'pending',
               source_url = $2,
               source_record_key = $3,
               source_tax_identifier = $4,
               source_tax_name = $5,
               source_description = $6,
               cuit_ending = $7,
               source_data = $8::jsonb,
               consulted_at = $9
           WHERE id = $1`,
          [
            existing.id,
            input.sourceUrl,
            input.sourceRecordKey,
            input.sourceTaxIdentifier,
            input.sourceTaxName,
            input.sourceDescription,
            input.cuitEnding,
            JSON.stringify(input.sourceData),
            input.consultedAt,
          ],
        )
        await insertTaxDueDateSuggestionEvent(client, {
          suggestionId: existing.id,
          clientId: input.clientId,
          eventType: 'reopened',
          actor,
          previousStatus: 'superseded',
          newStatus: 'pending',
          metadata: {
            previous: {
              sourceUrl: existing.source_url,
              sourceRecordKey: existing.source_record_key,
              sourceTaxIdentifier: existing.source_tax_identifier,
              sourceTaxName: existing.source_tax_name,
              sourceDescription: existing.source_description,
              cuitEnding: existing.cuit_ending,
              sourceData: existing.source_data,
              consultedAt: existing.consulted_at.toISOString(),
            },
            current: {
              sourceUrl: input.sourceUrl,
              sourceRecordKey: input.sourceRecordKey,
              sourceTaxIdentifier: input.sourceTaxIdentifier,
              sourceTaxName: input.sourceTaxName,
              sourceDescription: input.sourceDescription,
              cuitEnding: input.cuitEnding,
              sourceData: input.sourceData,
              consultedAt: input.consultedAt,
            },
          },
        })
      } else if (existing.status === 'pending') {
        const sourceChanged =
          existing.source_url !== input.sourceUrl ||
          existing.source_record_key !== input.sourceRecordKey ||
          existing.source_tax_identifier !== input.sourceTaxIdentifier ||
          existing.source_tax_name !== input.sourceTaxName ||
          existing.source_description !== input.sourceDescription ||
          existing.cuit_ending !== input.cuitEnding ||
          JSON.stringify(existing.source_data) !== JSON.stringify(input.sourceData) ||
          existing.consulted_at.toISOString() !== new Date(input.consultedAt).toISOString()
        await client.query(
          `UPDATE tax_due_date_suggestions
           SET source_url = $2,
               source_record_key = $3,
               source_tax_identifier = $4,
               source_tax_name = $5,
               source_description = $6,
               cuit_ending = $7,
               source_data = $8::jsonb,
               consulted_at = $9
           WHERE id = $1`,
          [
            existing.id,
            input.sourceUrl,
            input.sourceRecordKey,
            input.sourceTaxIdentifier,
            input.sourceTaxName,
            input.sourceDescription,
            input.cuitEnding,
            JSON.stringify(input.sourceData),
            input.consultedAt,
          ],
        )
        if (sourceChanged) {
          await insertTaxDueDateSuggestionEvent(client, {
            suggestionId: existing.id,
            clientId: input.clientId,
            eventType: 'source_updated',
            actor,
            previousStatus: 'pending',
            newStatus: 'pending',
            metadata: {
              previous: {
                sourceUrl: existing.source_url,
                sourceRecordKey: existing.source_record_key,
                sourceTaxIdentifier: existing.source_tax_identifier,
                sourceTaxName: existing.source_tax_name,
                sourceDescription: existing.source_description,
                cuitEnding: existing.cuit_ending,
                sourceData: existing.source_data,
                consultedAt: existing.consulted_at.toISOString(),
              },
              current: {
                sourceUrl: input.sourceUrl,
                sourceRecordKey: input.sourceRecordKey,
                sourceTaxIdentifier: input.sourceTaxIdentifier,
                sourceTaxName: input.sourceTaxName,
                sourceDescription: input.sourceDescription,
                cuitEnding: input.cuitEnding,
                sourceData: input.sourceData,
                consultedAt: input.consultedAt,
              },
            },
          })
        }
      }
      if (existing.status === 'superseded' || existing.status === 'pending') {
        await supersedeCompetingPendingSuggestions(
          client,
          input,
          actor,
          source,
          existing.id,
        )
      }
      const suggestion = await findTaxDueDateSuggestion(existing.id, client, true)
      if (!suggestion) throw new Error('No se pudo recuperar la sugerencia existente.')
      await client.query('COMMIT')
      return suggestion
    }

    const inserted = await client.query<{ id: string }>(
      `INSERT INTO tax_due_date_suggestions
         (client_id, obligation_id, frequency, fiscal_year, fiscal_month,
          suggested_due_date, source, source_url, source_record_key,
          source_tax_identifier, source_tax_name, source_description, cuit_ending,
          source_data, consulted_at, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14::jsonb, $15, 'pending')
       RETURNING id`,
      [
        input.clientId,
        input.obligationId,
        input.frequency,
        input.fiscalYear,
        input.fiscalMonth,
        input.suggestedDueDate,
        source,
        input.sourceUrl,
        input.sourceRecordKey,
        input.sourceTaxIdentifier,
        input.sourceTaxName,
        input.sourceDescription,
        input.cuitEnding,
        JSON.stringify(input.sourceData),
        input.consultedAt,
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
        sourceTaxIdentifier: input.sourceTaxIdentifier,
        sourceTaxName: input.sourceTaxName,
        sourceDescription: input.sourceDescription,
        cuitEnding: input.cuitEnding,
        consultedAt: input.consultedAt,
        sourceData: input.sourceData,
      },
    })

    await supersedeCompetingPendingSuggestions(
      client,
      input,
      actor,
      source,
      suggestionId,
    )

    const suggestion = await findTaxDueDateSuggestion(suggestionId, client, true)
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

async function supersedeCompetingPendingSuggestions(
  client: PoolClient,
  input: SuggestionWriteInput,
  actor: TaxDueDateSuggestionActor,
  source: TaxDueDateSuggestionSource,
  activeSuggestionId: string,
) {
  const pending = await client.query<{ id: string }>(
    `SELECT id
     FROM tax_due_date_suggestions
     WHERE client_id = $1
       AND obligation_id = $2
       AND fiscal_year = $3
       AND fiscal_month IS NOT DISTINCT FROM $4
       AND suggested_due_date <> $5
       AND source = $6
       AND status = 'pending'
       AND id <> $7
     FOR UPDATE`,
    [
      input.clientId,
      input.obligationId,
      input.fiscalYear,
      input.fiscalMonth,
      input.suggestedDueDate,
      source,
      activeSuggestionId,
    ],
  )
  for (const prior of pending.rows) {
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
      relatedSuggestionId: activeSuggestionId,
      metadata: {},
    })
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
      source: TaxDueDateSuggestionSource
      frequency: 'monthly' | 'annual'
      fiscal_year: number
      fiscal_month: number | null
      suggested_due_date: string
      status: string
    }>(
      `SELECT client_id, obligation_id, source, frequency, fiscal_year, fiscal_month,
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
      is_test_fixture: boolean
    }>(
      `SELECT id,
              to_char(due_date, 'YYYY-MM-DD') AS due_date,
              to_char(presented_on, 'YYYY-MM-DD') AS presented_on,
              status,
              observations,
              is_test_fixture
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
           (obligation_id, frequency, fiscal_year, fiscal_month, due_date, presented_on,
            status, observations, created_by, is_test_fixture)
         VALUES ($1, $2, $3, $4, $5, NULL, 'pending', '', $6, $7)
         RETURNING id`,
        [
          suggestion.obligation_id,
          suggestion.frequency,
          suggestion.fiscal_year,
          suggestion.fiscal_month,
          suggestion.suggested_due_date,
          adminUserId,
          suggestion.source === testFixtureDueDateSuggestionSource,
        ],
      )
      periodId = insertedPeriod.rows[0]!.id
      await insertTaxObligationPeriodHistory(client, periodId, adminUserId, {}, {
        period: periodLabel,
        dueDate: suggestion.suggested_due_date,
        presentedOn: null,
        status: 'pending',
        observations: '',
        isTestFixture: suggestion.source === testFixtureDueDateSuggestionSource,
        source: suggestion.source,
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
          isTestFixture: period.is_test_fixture,
        }
        const newValues = {
          ...previousValues,
          dueDate: suggestion.suggested_due_date,
          isTestFixture: suggestion.source === testFixtureDueDateSuggestionSource,
          source: suggestion.source,
          suggestionId,
        }
        await insertTaxObligationPeriodHistory(client, periodId, adminUserId, previousValues, newValues)
        await client.query(
          `UPDATE tax_obligation_periods
           SET due_date = $2, is_test_fixture = $3
           WHERE id = $1`,
          [
            periodId,
            suggestion.suggested_due_date,
            suggestion.source === testFixtureDueDateSuggestionSource,
          ],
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
      metadata: {
        source: suggestion.source,
        suggestedDueDate: suggestion.suggested_due_date,
      },
    })

    const result = await findTaxDueDateSuggestion(suggestionId, client, true)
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

    const result = await findTaxDueDateSuggestion(suggestionId, client, true)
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
    eventType: 'created' | 'confirmed' | 'rejected' | 'superseded' | 'reopened' | 'source_updated'
    actor: TaxDueDateSuggestionActor
    previousStatus: 'pending' | 'superseded' | null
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
