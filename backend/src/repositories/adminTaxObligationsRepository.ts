
import { pool } from '../config/database.js'
import type { Pool, PoolClient } from 'pg'
import type {
  CreateTaxObligationInput,
  CreateTaxObligationPeriodInput,
} from '../schemas/adminTaxObligationSchemas.js'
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

type FiscalPeriodParts = { year: number; month: number | null }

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
  return error
}
