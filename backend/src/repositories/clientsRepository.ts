import { pool } from '../config/database.js'

export async function listClients(input: { limit: number; offset: number }) {
  const result = await pool.query(
    `SELECT id, name, email, phone, created_at, updated_at
     FROM clients
     ORDER BY created_at DESC, id
     LIMIT $1 OFFSET $2`,
    [input.limit, input.offset],
  )

  return result.rows
}

export async function findClientById(id: string) {
  const result = await pool.query(
    `SELECT id, name, email, phone, created_at, updated_at
     FROM clients WHERE id = $1`,
    [id],
  )

  return result.rows[0] ?? null
}
