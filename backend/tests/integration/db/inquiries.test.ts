import request from 'supertest'
import { describe, expect, it, vi } from 'vitest'
import { app } from '../../../src/app.js'
import { testPool } from './testDatabase.js'
import { allowedTestOrigin, seedTestAdmin, testAdminCookie, testAdmin } from './helpers.js'

const validInquiry = {
  name: 'Cliente de prueba',
  email: 'cliente@example.test',
  phone: '351 1234567',
  subject: 'Consulta de testing',
  message: 'Mensaje sintético para probar persistencia.',
}

describe('PostgreSQL: consultas públicas', () => {
  it('creates a client and its inquiry persistently', async () => {
    const response = await request(app).post('/api/public/inquiries').send(validInquiry)

    expect(response.status).toBe(201)
    const clients = await testPool.query('SELECT id, name, email FROM clients')
    const inquiries = await testPool.query('SELECT id, client_id, subject FROM inquiries')
    expect(clients.rowCount).toBe(1)
    expect(clients.rows[0]).toMatchObject({ name: validInquiry.name, email: validInquiry.email })
    expect(inquiries.rowCount).toBe(1)
    expect(inquiries.rows[0]).toMatchObject({ client_id: clients.rows[0].id, subject: validInquiry.subject })
    expect(response.body.data.id).toBe(inquiries.rows[0].id)
  })

  it('reuses a client when the same email is submitted with different casing', async () => {
    const first = await request(app).post('/api/public/inquiries').send(validInquiry)
    const second = await request(app).post('/api/public/inquiries').send({
      ...validInquiry,
      name: 'Nombre actualizado',
      email: 'CLIENTE@EXAMPLE.TEST',
      subject: 'Segunda consulta',
    })

    expect(first.status).toBe(201)
    expect(second.status).toBe(201)
    const clients = await testPool.query('SELECT id, name, email FROM clients')
    const inquiries = await testPool.query('SELECT client_id FROM inquiries')
    expect(clients.rowCount).toBe(1)
    expect(clients.rows[0]).toMatchObject({ name: 'Nombre actualizado', email: 'cliente@example.test' })
    expect(inquiries.rowCount).toBe(2)
    expect(inquiries.rows[0].client_id).toBe(inquiries.rows[1].client_id)
  })

  it('rejects invalid input and does not persist rows', async () => {
    const response = await request(app).post('/api/public/inquiries').send({
      ...validInquiry,
      email: 'invalid',
    })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('VALIDATION_ERROR')
    expect((await testPool.query('SELECT id FROM clients')).rowCount).toBe(0)
    expect((await testPool.query('SELECT id FROM inquiries')).rowCount).toBe(0)
  })

  it('rejects an inactive service and does not persist client or inquiry', async () => {
    const inactiveService = await testPool.query<{ id: string }>(
      `INSERT INTO services (name, description, active)
       VALUES ('Servicio inactivo de prueba', '', FALSE)
       RETURNING id`,
    )

    const response = await request(app)
      .post('/api/public/inquiries')
      .send({ ...validInquiry, serviceId: inactiveService.rows[0]!.id })

    expect(response.status).toBe(400)
    expect(response.body.error.code).toBe('INVALID_SERVICE')
    expect((await testPool.query('SELECT id FROM clients')).rowCount).toBe(0)
    expect((await testPool.query('SELECT id FROM inquiries')).rowCount).toBe(0)
  })

  it('rolls back the client insert when the inquiry insert fails', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    try {
      const response = await request(app).post('/api/public/inquiries').send({
        ...validInquiry,
        email: 'rollback@example.test',
        subject: `invalid\u0000subject`,
      })

      expect(response.status).toBe(500)
      const clients = await testPool.query('SELECT id FROM clients WHERE email = $1', ['rollback@example.test'])
      const inquiries = await testPool.query('SELECT id FROM inquiries')
      expect(clients.rowCount).toBe(0)
      expect(inquiries.rowCount).toBe(0)
    } finally {
      consoleError.mockRestore()
    }
  })
})

describe('PostgreSQL: administración de consultas', () => {
  it('lists, filters, and paginates persisted inquiries', async () => {
    await seedTestAdmin()
    const first = await request(app).post('/api/public/inquiries').send(validInquiry)
    const second = await request(app).post('/api/public/inquiries').send({
      ...validInquiry,
      email: 'otro-cliente@example.test',
      subject: 'Otra consulta',
    })
    expect(first.status).toBe(201)
    expect(second.status).toBe(201)

    const changed = await request(app)
      .patch(`/api/admin/inquiries/${first.body.data.id}/status`)
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
      .set('X-CSRF-Protection', '1')
      .send({ status: 'in_progress' })
    expect(changed.status).toBe(200)

    const filtered = await request(app)
      .get('/api/admin/inquiries?page=1&limit=1&status=in_progress')
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
    expect(filtered.status).toBe(200)
    expect(filtered.body.pagination).toEqual({ page: 1, limit: 1 })
    expect(filtered.body.data).toHaveLength(1)
    expect(filtered.body.data[0].id).toBe(first.body.data.id)

    const firstPage = await request(app)
      .get('/api/admin/inquiries?page=1&limit=1')
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
    expect(firstPage.status).toBe(200)
    expect(firstPage.body.data).toHaveLength(1)

    const secondPage = await request(app)
      .get('/api/admin/inquiries?page=2&limit=1')
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
    expect(secondPage.status).toBe(200)
    expect(secondPage.body.data).toHaveLength(1)
    expect(secondPage.body.data[0].id).not.toBe(firstPage.body.data[0].id)
    expect(new Set([
      firstPage.body.data[0].id,
      secondPage.body.data[0].id,
    ])).toEqual(new Set([first.body.data.id, second.body.data.id]))
  })

  it('updates and persists an inquiry status', async () => {
    await seedTestAdmin()
    const created = await request(app).post('/api/public/inquiries').send(validInquiry)
    const id = created.body.data.id as string
    const response = await request(app)
      .patch(`/api/admin/inquiries/${id}/status`)
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
      .set('X-CSRF-Protection', '1')
      .send({ status: 'responded' })

    expect(response.status).toBe(200)
    expect(response.body.data.status).toBe('responded')
    const persisted = await testPool.query('SELECT status FROM inquiries WHERE id = $1', [id])
    expect(persisted.rows[0]?.status).toBe('responded')
  })

  it('creates and persists an administrative note', async () => {
    await seedTestAdmin()
    const created = await request(app).post('/api/public/inquiries').send(validInquiry)
    const inquiryId = created.body.data.id as string
    const response = await request(app)
      .post(`/api/admin/inquiries/${inquiryId}/notes`)
      .set('Origin', allowedTestOrigin())
      .set('Cookie', testAdminCookie())
      .set('X-CSRF-Protection', '1')
      .send({ note: 'Nota sintética de seguimiento' })

    expect(response.status).toBe(201)
    expect(response.body.data).toMatchObject({
      inquiry_id: inquiryId,
      admin_user_id: testAdmin.id,
      note: 'Nota sintética de seguimiento',
    })
    const persisted = await testPool.query(
      'SELECT note FROM inquiry_notes WHERE inquiry_id = $1',
      [inquiryId],
    )
    expect(persisted.rows).toEqual([{ note: 'Nota sintética de seguimiento' }])
  })
})
