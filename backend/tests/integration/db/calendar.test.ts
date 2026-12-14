import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../../../src/app.js'
import { testPool } from './testDatabase.js'
import { allowedTestOrigin, seedTestAdmin, testAdminCookie, testAdmin } from './helpers.js'

const eventInput = {
  title: 'Revisión impositiva de prueba',
  description: 'Evento sintético de testing.',
  eventType: 'appointment',
  startsAt: '2099-04-04T12:00:00-03:00',
  endsAt: '2099-04-04T13:00:00-03:00',
  allDay: false,
  status: 'pending',
  clientId: null,
  reminderType: 'none',
  customReminderAt: null,
  taxType: null,
  taxAgency: null,
  taxPeriod: null,
}

function adminRequest(method: 'get' | 'post' | 'patch' | 'delete', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedTestOrigin())
    .set('Cookie', testAdminCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

async function createEvent(input: Record<string, unknown> = eventInput) {
  return adminRequest('post', '/api/admin/calendar/events').send(input)
}

describe('PostgreSQL: agenda administrativa', () => {
  it('creates an event and persists its UTC instant and administrator', async () => {
    await seedTestAdmin()
    const response = await createEvent()

    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      title: eventInput.title,
      eventType: 'appointment',
      status: 'pending',
      allDay: false,
      clientId: null,
    })

    const persisted = await testPool.query(
      `SELECT e.title, e.starts_at, e.created_by, a.id AS admin_id
       FROM calendar_events e
       JOIN admin_users a ON a.id = e.created_by
       WHERE e.id = $1`,
      [response.body.data.id],
    )
    expect(persisted.rows).toHaveLength(1)
    expect(persisted.rows[0]).toMatchObject({
      title: eventInput.title,
      starts_at: new Date('2099-04-04T15:00:00.000Z'),
      created_by: testAdmin.id,
      admin_id: testAdmin.id,
    })
  })

  it('persists optional tax, agency, and fiscal period details for a deadline', async () => {
    await seedTestAdmin()
    const response = await createEvent({
      ...eventInput,
      eventType: 'deadline',
      endsAt: null,
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
    })

    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      eventType: 'deadline',
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
    })
    const persisted = await testPool.query(
      'SELECT tax_type, tax_agency, tax_period FROM calendar_events WHERE id = $1',
      [response.body.data.id],
    )
    expect(persisted.rows[0]).toEqual({
      tax_type: 'IVA',
      tax_agency: 'ARCA',
      tax_period: '2026-10',
    })
  })

  it('supports range listing, editing status, and deleting an event', async () => {
    await seedTestAdmin()
    const created = await createEvent()
    const id = created.body.data.id as string

    const listed = await adminRequest(
      'get',
      '/api/admin/calendar/events?from=2099-04-01T00%3A00%3A00Z&to=2099-04-08T00%3A00%3A00Z',
    )
    expect(listed.status).toBe(200)
    expect(listed.body.data.map((event: { id: string }) => event.id)).toContain(id)

    const updated = await adminRequest('patch', `/api/admin/calendar/events/${id}`)
      .send({ status: 'completed' })
    expect(updated.status).toBe(200)
    expect(updated.body.data.status).toBe('completed')
    const stored = await testPool.query('SELECT status FROM calendar_events WHERE id = $1', [id])
    expect(stored.rows[0]?.status).toBe('completed')

    const deleted = await adminRequest('delete', `/api/admin/calendar/events/${id}`)
    expect(deleted.status).toBe(204)
    expect((await testPool.query('SELECT id FROM calendar_events WHERE id = $1', [id])).rowCount).toBe(0)
  })

  it('associates a client but exposes only its id and name in the picker', async () => {
    await seedTestAdmin()
    const client = await testPool.query<{ id: string }>(
      `INSERT INTO clients (name, email, phone)
       VALUES ('Cliente de agenda', 'agenda@example.test', '3510000000')
       RETURNING id`,
    )
    const response = await adminRequest('get', '/api/admin/calendar/clients')

    expect(response.status).toBe(200)
    expect(response.body.data).toEqual([{ id: client.rows[0]!.id, name: 'Cliente de agenda' }])
    expect(response.body.data[0]).not.toHaveProperty('email')
    expect(response.body.data[0]).not.toHaveProperty('phone')

    const created = await createEvent({ ...eventInput, clientId: client.rows[0]!.id })
    expect(created.status).toBe(201)
    expect(created.body.data.clientId).toBe(client.rows[0]!.id)
  })

  it('keeps notification reads side-effect free and generates reminders only on explicit refresh', async () => {
    await seedTestAdmin()
    const created = await createEvent({
      ...eventInput,
      reminderType: 'custom',
      customReminderAt: '2000-04-04T09:00:00-03:00',
    })
    expect(created.status).toBe(201)

    const path = '/api/admin/calendar/notifications'
    const beforeRefresh = await adminRequest('get', path)
    expect(beforeRefresh.status).toBe(200)
    expect(beforeRefresh.body.data).toHaveLength(0)
    expect((await testPool.query('SELECT id FROM admin_notifications')).rowCount).toBe(0)

    const [first, second] = await Promise.all([
      adminRequest('post', `${path}/refresh`),
      adminRequest('post', `${path}/refresh`),
    ])
    expect(first.status).toBe(200)
    expect(second.status).toBe(200)
    expect(first.body.data).toHaveLength(1)
    expect(second.body.data).toHaveLength(1)
    expect(first.body.data[0].id).toBe(second.body.data[0].id)
    expect((await testPool.query('SELECT id FROM admin_notifications')).rowCount).toBe(1)

    const notificationId = first.body.data[0].id as string
    const unread = await adminRequest('get', path)
    expect(unread.body.data).toHaveLength(1)
    const marked = await adminRequest('patch', `/api/admin/calendar/notifications/${notificationId}/read`)
    expect(marked.status).toBe(200)
    expect((await testPool.query(
      'SELECT read_at FROM admin_notifications WHERE id = $1',
      [notificationId],
    )).rows[0]?.read_at).toBeInstanceOf(Date)
    const read = await adminRequest('get', path)
    expect(read.body.data).toHaveLength(0)
  })

  it('rejects invalid event input without persisting an event', async () => {
    await seedTestAdmin()
    const response = await createEvent({ ...eventInput, unknownField: 'not allowed' })
    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect((await testPool.query('SELECT id FROM calendar_events')).rowCount).toBe(0)
  })

  it('rejects missing authentication even when the request Origin is trusted', async () => {
    const response = await request(app)
      .get('/api/admin/calendar/notifications')
      .set('Origin', allowedTestOrigin())
    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })
})
