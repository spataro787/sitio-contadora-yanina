import { pool } from '../config/database.js'
import type { InquiryStatus } from '../services/inquiriesService.js'

type CreateInquiryInput = {
  name: string
  email: string
  phone: string
  serviceId?: string | undefined
  subject: string
  message: string
}

export async function createInquiry(input: CreateInquiryInput) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const clientResult = await client.query<{ id: string }>(
      `INSERT INTO clients (name, email, phone)
       VALUES ($1, $2, $3)
       ON CONFLICT ((lower(email))) DO UPDATE
         SET name = EXCLUDED.name,
             phone = EXCLUDED.phone,
             updated_at = NOW()
       RETURNING id`,
      [input.name, input.email, input.phone],
    )
    const result = await client.query<{ id: string; created_at: Date }>(
      `INSERT INTO inquiries (client_id, service_id, subject, message)
       VALUES ($1, $2, $3, $4)
       RETURNING id, created_at`,
      [clientResult.rows[0]!.id, input.serviceId ?? null, input.subject, input.message],
    )
    await client.query('COMMIT')
    return result.rows[0]!
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function listInquiries(input: {
  limit: number
  offset: number
  status?: InquiryStatus | undefined
}) {
  const result = await pool.query(
    `SELECT i.id, i.subject, i.message, i.status, i.created_at, i.updated_at,
            c.id AS client_id, c.name AS client_name,
            COALESCE(c.email, '') AS client_email, COALESCE(c.phone, '') AS client_phone,
            s.id AS service_id, s.name AS service_name
     FROM inquiries i
     JOIN clients c ON c.id = i.client_id
     LEFT JOIN services s ON s.id = i.service_id
     WHERE ($1::inquiry_status IS NULL OR i.status = $1::inquiry_status)
     ORDER BY i.created_at DESC, i.id
     LIMIT $2 OFFSET $3`,
    [input.status ?? null, input.limit, input.offset],
  )

  return result.rows
}

export async function updateInquiryStatus(id: string, status: InquiryStatus) {
  const result = await pool.query(
    `UPDATE inquiries SET status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING id, status, updated_at`,
    [id, status],
  )

  return result.rows[0] ?? null
}

export async function createInquiryNote(input: {
  inquiryId: string
  adminUserId: string
  note: string
}) {
  const result = await pool.query(
    `INSERT INTO inquiry_notes (inquiry_id, admin_user_id, note)
     VALUES ($1, $2, $3)
     RETURNING id, inquiry_id, admin_user_id, note, created_at`,
    [input.inquiryId, input.adminUserId, input.note],
  )

  return result.rows[0]
}
