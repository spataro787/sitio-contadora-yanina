import { pool } from '../config/database.js'

export async function listServices() {
  const result = await pool.query(
    `SELECT id, name, description, active, created_at, updated_at
     FROM services
     ORDER BY lower(name), id`,
  )
  return result.rows
}

export async function createService(input: { name: string; description: string }) {
  const result = await pool.query(
    `INSERT INTO services (name, description)
     VALUES ($1, $2)
     RETURNING id, name, description, active, created_at, updated_at`,
    [input.name, input.description],
  )
  return result.rows[0]
}

export async function updateService(
  id: string,
  input: { name?: string; description?: string },
) {
  const result = await pool.query(
    `UPDATE services
     SET name = COALESCE($2, name),
         description = COALESCE($3, description),
         updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, description, active, created_at, updated_at`,
    [id, input.name ?? null, input.description ?? null],
  )
  return result.rows[0] ?? null
}

export async function updateServiceActive(id: string, active: boolean) {
  const result = await pool.query(
    `UPDATE services
     SET active = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, name, description, active, created_at, updated_at`,
    [id, active],
  )
  return result.rows[0] ?? null
}

export async function isActiveService(id: string) {
  const result = await pool.query<{ active: boolean }>(
    'SELECT active FROM services WHERE id = $1',
    [id],
  )
  return result.rows[0]?.active === true
}
