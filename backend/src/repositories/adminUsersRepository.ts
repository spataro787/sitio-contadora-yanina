import { pool } from '../config/database.js'

export async function createAdmin(input: {
  name: string
  email: string
  passwordHash: string
}) {
  const result = await pool.query<{ id: string }>(
    `INSERT INTO admin_users (name, email, password_hash)
     VALUES ($1, $2, $3)
     ON CONFLICT (email) DO NOTHING
     RETURNING id`,
    [input.name, input.email, input.passwordHash],
  )

  return result.rowCount === 1
}

export async function findAdminByEmail(email: string) {
  const result = await pool.query<{ id: string; name: string | null; email: string; password_hash: string }>(
    'SELECT id, name, email, password_hash FROM admin_users WHERE email = $1',
    [email],
  )

  return result.rows[0] ?? null
}

export async function findAdminById(id: string) {
  const result = await pool.query<{ id: string; name: string | null; email: string }>(
    'SELECT id, name, email FROM admin_users WHERE id = $1',
    [id],
  )

  return result.rows[0] ?? null
}
