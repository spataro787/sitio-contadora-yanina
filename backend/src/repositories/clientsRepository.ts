import { pool } from '../config/database.js'
import type { CreateClientInput, UpdateClientInput } from '../schemas/clientSchemas.js'
import { ApiError } from '../utils/apiError.js'

const clientProjection = `
  id, name, email, phone, cuit, created_at, updated_at
`

export async function listClients(input: { limit: number; offset: number }) {
  const result = await pool.query(
    `SELECT ${clientProjection}
     FROM clients
     ORDER BY created_at DESC, id
     LIMIT $1 OFFSET $2`,
    [input.limit, input.offset],
  )

  return result.rows
}

export async function findClientById(id: string) {
  const result = await pool.query(
    `SELECT ${clientProjection}
     FROM clients WHERE id = $1`,
    [id],
  )

  return result.rows[0] ?? null
}

export async function createClient(input: CreateClientInput) {
  try {
    const result = await pool.query(
      `INSERT INTO clients (name, email, phone, cuit)
       VALUES ($1, $2, $3, $4)
       RETURNING ${clientProjection}`,
      [input.name, input.email, input.phone, input.cuit],
    )
    return result.rows[0]
  } catch (error) {
    throw mapClientConflict(error)
  }
}

export async function updateClient(id: string, input: UpdateClientInput) {
  const result = await pool.query(
    `UPDATE clients
     SET name = COALESCE($2, name),
         email = CASE WHEN $3::boolean THEN $4 ELSE email END,
         phone = CASE WHEN $5::boolean THEN $6 ELSE phone END,
         cuit = CASE WHEN $7::boolean THEN $8 ELSE cuit END
     WHERE id = $1
     RETURNING ${clientProjection}`,
    [
      id,
      input.name ?? null,
      Object.hasOwn(input, 'email'),
      input.email ?? null,
      Object.hasOwn(input, 'phone'),
      input.phone ?? null,
      Object.hasOwn(input, 'cuit'),
      input.cuit ?? null,
    ],
  ).catch((error: unknown) => {
    throw mapClientConflict(error)
  })

  return result.rows[0] ?? null
}

function mapClientConflict(error: unknown) {
  if (typeof error !== 'object' || error === null || !('code' in error) || error.code !== '23505') {
    return error
  }

  const constraint = 'constraint' in error && typeof error.constraint === 'string'
    ? error.constraint
    : ''
  if (constraint === 'clients_cuit_unique') {
    return new ApiError(409, 'Ya existe un cliente con ese CUIT.', 'CLIENT_CUIT_CONFLICT')
  }
  if (constraint === 'clients_email_lower_unique') {
    return new ApiError(409, 'Ya existe un cliente con ese correo electrónico.', 'CLIENT_EMAIL_CONFLICT')
  }
  return error
}
