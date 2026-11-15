import { pool } from '../config/database.js'

export async function findAdminByEmail(email: string) {
  const result = await pool.query<{ id: string; email: string; password_hash: string }>(
    'SELECT id, email, password_hash FROM admin_users WHERE email = $1',
    [email],
  )

  return result.rows[0] ?? null
}
