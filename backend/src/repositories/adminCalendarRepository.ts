import { pool } from '../config/database.js'
import type { normalizeCalendarEventInput } from '../schemas/adminCalendarSchemas.js'

type CalendarEventInput = ReturnType<typeof normalizeCalendarEventInput>

const eventProjection = `
  e.id,
  e.title,
  e.description,
  e.event_type AS "eventType",
  e.starts_at AS "startsAt",
  e.ends_at AS "endsAt",
  e.all_day AS "allDay",
  e.status,
  e.client_id AS "clientId",
  c.name AS "clientName",
  e.reminder_type AS "reminderType",
  e.custom_reminder_at AS "customReminderAt",
  e.tax_type AS "taxType",
  e.tax_agency AS "taxAgency",
  e.tax_period AS "taxPeriod",
  e.created_at AS "createdAt",
  e.updated_at AS "updatedAt"
`

export async function listCalendarEvents(from: string, to: string) {
  const result = await pool.query(
    `SELECT ${eventProjection}
     FROM calendar_events e
     LEFT JOIN clients c ON c.id = e.client_id
     WHERE e.starts_at < $2::timestamptz
       AND (e.ends_at > $1::timestamptz OR (e.ends_at IS NULL AND e.starts_at >= $1::timestamptz))
     ORDER BY e.starts_at, e.id`,
    [from, to],
  )

  return result.rows
}

export async function findCalendarEvent(id: string) {
  const result = await pool.query(
    `SELECT ${eventProjection}
     FROM calendar_events e
     LEFT JOIN clients c ON c.id = e.client_id
     WHERE e.id = $1`,
    [id],
  )
  return result.rows[0] ?? null
}

export async function createCalendarEvent(input: CalendarEventInput, adminUserId: string) {
  const result = await pool.query(
    `INSERT INTO calendar_events
       (created_by, client_id, title, description, event_type, starts_at, ends_at,
          all_day, status, reminder_type, custom_reminder_at, tax_type, tax_agency, tax_period)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
     RETURNING id`,
    [
      adminUserId,
      input.clientId,
      input.title,
      input.description,
      input.eventType,
      input.startsAt,
      input.endsAt,
      input.allDay,
      input.status,
      input.reminderType,
      input.customReminderAt,
      input.taxType,
      input.taxAgency,
      input.taxPeriod,
    ],
  )

  return findCalendarEvent(result.rows[0]!.id)
}

export async function updateCalendarEvent(
  id: string,
  input: CalendarEventInput,
) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const previous = await client.query<{
      starts_at: Date
      status: string
      reminder_type: string
      custom_reminder_at: Date | null
    }>(
      `SELECT starts_at, status, reminder_type, custom_reminder_at
       FROM calendar_events
       WHERE id = $1
       FOR UPDATE`,
      [id],
    )
    if (!previous.rows[0]) {
      await client.query('ROLLBACK')
      return null
    }

    const old = previous.rows[0]
    const scheduleChanged =
      old.starts_at.getTime() !== Date.parse(input.startsAt) ||
      old.status !== input.status ||
      old.reminder_type !== input.reminderType ||
      (old.custom_reminder_at?.getTime() ?? null) !==
        (input.customReminderAt ? Date.parse(input.customReminderAt) : null)

    if (scheduleChanged) {
      await client.query(
        'DELETE FROM admin_notifications WHERE calendar_event_id = $1 AND read_at IS NULL',
        [id],
      )
    }

    await client.query(
      `UPDATE calendar_events
       SET client_id = $2,
           title = $3,
           description = $4,
           event_type = $5,
           starts_at = $6,
           ends_at = $7,
           all_day = $8,
           status = $9,
           reminder_type = $10,
           custom_reminder_at = $11,
           tax_type = $12,
           tax_agency = $13,
           tax_period = $14
       WHERE id = $1`,
      [
        id,
        input.clientId,
        input.title,
        input.description,
        input.eventType,
        input.startsAt,
        input.endsAt,
        input.allDay,
        input.status,
        input.reminderType,
        input.customReminderAt,
        input.taxType,
        input.taxAgency,
        input.taxPeriod,
      ],
    )
    const result = await client.query(
      `SELECT ${eventProjection}
       FROM calendar_events e
       LEFT JOIN clients c ON c.id = e.client_id
       WHERE e.id = $1`,
      [id],
    )
    await client.query('COMMIT')
    return result.rows[0] ?? null
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function deleteCalendarEvent(id: string) {
  const result = await pool.query(
    'DELETE FROM calendar_events WHERE id = $1 RETURNING id',
    [id],
  )
  return result.rowCount === 1
}

export async function listCalendarClientOptions() {
  const result = await pool.query(
    `SELECT id, name
     FROM clients
     ORDER BY lower(name), id`,
  )
  return result.rows
}

export async function listDueAdminNotifications(adminUserId: string) {
  const result = await pool.query(
    `SELECT n.id,
            n.calendar_event_id AS "eventId",
            e.title AS "eventTitle",
            e.event_type AS "eventType",
            e.starts_at AS "startsAt",
            n.reminder_at AS "reminderAt",
            n.created_at AS "createdAt"
     FROM admin_notifications n
     JOIN calendar_events e ON e.id = n.calendar_event_id
     WHERE n.admin_user_id = $1 AND n.read_at IS NULL
     ORDER BY n.reminder_at, n.id
     LIMIT 100`,
    [adminUserId],
  )
  return result.rows
}

export async function refreshDueAdminNotifications(adminUserId: string) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query(
      `INSERT INTO admin_notifications (admin_user_id, calendar_event_id, reminder_at)
       SELECT $1,
              e.id,
              CASE e.reminder_type
                WHEN '24h' THEN e.starts_at - INTERVAL '24 hours'
                WHEN '1h' THEN e.starts_at - INTERVAL '1 hour'
                WHEN 'custom' THEN e.custom_reminder_at
              END
       FROM calendar_events e
       WHERE e.status = 'pending'
         AND e.reminder_type <> 'none'
         AND CASE e.reminder_type
               WHEN '24h' THEN e.starts_at - INTERVAL '24 hours'
               WHEN '1h' THEN e.starts_at - INTERVAL '1 hour'
               WHEN 'custom' THEN e.custom_reminder_at
             END <= NOW()
       ON CONFLICT (admin_user_id, calendar_event_id, reminder_at) DO NOTHING`,
      [adminUserId],
    )
    const result = await client.query(
      `SELECT n.id,
              n.calendar_event_id AS "eventId",
              e.title AS "eventTitle",
              e.event_type AS "eventType",
              e.starts_at AS "startsAt",
              n.reminder_at AS "reminderAt",
              n.created_at AS "createdAt"
       FROM admin_notifications n
       JOIN calendar_events e ON e.id = n.calendar_event_id
       WHERE n.admin_user_id = $1 AND n.read_at IS NULL
       ORDER BY n.reminder_at, n.id
       LIMIT 100`,
      [adminUserId],
    )
    await client.query('COMMIT')
    return result.rows
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function markAdminNotificationRead(id: string, adminUserId: string) {
  const result = await pool.query(
    `UPDATE admin_notifications
     SET read_at = COALESCE(read_at, NOW())
     WHERE id = $1 AND admin_user_id = $2
     RETURNING id, read_at AS "readAt"`,
    [id, adminUserId],
  )
  return result.rows[0] ?? null
}
