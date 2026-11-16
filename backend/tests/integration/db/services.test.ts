import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../../../src/app.js'
import { testPool } from './testDatabase.js'
import { allowedTestOrigin, testAdminCookie } from './helpers.js'

function adminRequest(method: 'get' | 'post' | 'patch', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedTestOrigin())
    .set('Cookie', testAdminCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

describe('PostgreSQL: servicios administrativos', () => {
  it('rejects administrative access without authentication', async () => {
    const response = await request(app)
      .get('/api/admin/services')
      .set('Origin', allowedTestOrigin())

    expect(response.status).toBe(401)
    expect(response.body.error).toMatchObject({
      code: 'UNAUTHENTICATED',
      message: expect.any(String),
    })
  })

  it('creates and lists a service', async () => {
    const created = await adminRequest('post', '/api/admin/services')
      .send({ name: 'Servicio de prueba', description: 'Descripción sintética' })

    expect(created.status).toBe(201)
    expect(created.body.data).toMatchObject({
      name: 'Servicio de prueba',
      description: 'Descripción sintética',
      active: true,
    })

    const listed = await adminRequest('get', '/api/admin/services')
    expect(listed.status).toBe(200)
    expect(listed.body.data).toContainEqual(created.body.data)
  })

  it('edits a service and activates/deactivates it persistently', async () => {
    const created = await adminRequest('post', '/api/admin/services')
      .send({ name: 'Servicio editable', description: 'Inicial' })
    const id = created.body.data.id as string

    const edited = await adminRequest('patch', `/api/admin/services/${id}`)
      .send({ name: 'Servicio editado', description: 'Actualizado' })
    expect(edited.status).toBe(200)
    expect(edited.body.data).toMatchObject({ name: 'Servicio editado', description: 'Actualizado' })

    const deactivated = await adminRequest('patch', `/api/admin/services/${id}/active`)
      .send({ active: false })
    expect(deactivated.status).toBe(200)
    expect(deactivated.body.data.active).toBe(false)

    const reactivated = await adminRequest('patch', `/api/admin/services/${id}/active`)
      .send({ active: true })
    expect(reactivated.status).toBe(200)
    expect(reactivated.body.data.active).toBe(true)

    const persisted = await testPool.query(
      'SELECT name, description, active FROM services WHERE id = $1',
      [id],
    )
    expect(persisted.rows[0]).toEqual({
      name: 'Servicio editado',
      description: 'Actualizado',
      active: true,
    })
  })

  it('rejects duplicate names case-insensitively and reports missing IDs', async () => {
    const created = await adminRequest('post', '/api/admin/services')
      .send({ name: 'Nombre unico', description: '' })
    expect(created.status).toBe(201)

    const duplicate = await adminRequest('post', '/api/admin/services')
      .send({ name: 'NOMBRE UNICO', description: '' })
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('SERVICE_NAME_CONFLICT')

    const missingId = 'c8c42f87-dd4c-4c8f-b282-1e85b90e4f98'
    const missing = await adminRequest('patch', `/api/admin/services/${missingId}`)
      .send({ name: 'No existe' })
    expect(missing.status).toBe(404)
    expect(missing.body.error.code).toBe('SERVICE_NOT_FOUND')
  })
})
