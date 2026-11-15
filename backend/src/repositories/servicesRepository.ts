import { pool } from '../config/database.js'

export async function isActiveService(id: string) {
  const result = await pool.query<{ active: boolean }>(
    'SELECT active FROM services WHERE id = $1',
    [id],
  )
  return result.rows[0]?.active === true
}
