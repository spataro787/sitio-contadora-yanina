import request from 'supertest'
import jwt from 'jsonwebtoken'
import { describe, expect, it, vi } from 'vitest'
import { ADMIN_SESSION_COOKIE } from '../../src/config/authCookie.js'

vi.mock('../../src/config/database.js', () => ({
  pool: {
    query: vi.fn(),
    connect: vi.fn(),
  },
}))

import { app } from '../../src/app.js'

function adminCookie() {
  const token = jwt.sign({ role: 'admin' }, process.env.SESSION_SECRET ?? '', {
    algorithm: 'HS256',
    subject: '00000000-0000-0000-0000-000000000000',
    expiresIn: '5m',
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
  return `${ADMIN_SESSION_COOKIE}=${token}`
}

describe('admin extended routes', () => {
  it('allows browser preflight for PUT requests used by settings and tax liquidations', async () => {
    const response = await request(app)
      .options('/api/admin/tax-liquidations')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'PUT')
      .set('Access-Control-Request-Headers', 'content-type,x-csrf-protection')

    expect(response.status).toBe(204)
    expect(response.headers['access-control-allow-methods']).toContain('PUT')
    expect(response.headers['access-control-allow-headers']).toContain('X-CSRF-Protection')
  })

  it('registers the assistant interactions GET behind admin authentication', async () => {
    const response = await request(app)
      .get('/api/admin/assistant/interactions')
      .set('Origin', 'http://localhost:5173')

    expect(response.status).toBe(401)
    expect(response.body.error.code).toBe('UNAUTHENTICATED')
  })

  it('registers the extended mutation methods and validates invalid requests before database access', async () => {
    const mutations = [
      request(app).post('/api/admin/work-items'),
      request(app).put('/api/admin/tax-liquidations'),
      request(app).patch('/api/admin/tax-liquidations/36a205f9-6d3e-4e51-95be-c58a3b8bb1b6'),
      request(app).post('/api/admin/payroll/employees'),
      request(app).patch('/api/admin/payroll/employees/36a205f9-6d3e-4e51-95be-c58a3b8bb1b6'),
      request(app).post('/api/admin/documents'),
      request(app).patch('/api/admin/documents/36a205f9-6d3e-4e51-95be-c58a3b8bb1b6'),
      request(app).post('/api/admin/fees'),
      request(app).patch('/api/admin/fees/36a205f9-6d3e-4e51-95be-c58a3b8bb1b6'),
      request(app).post('/api/admin/automations'),
      request(app).patch('/api/admin/automations/36a205f9-6d3e-4e51-95be-c58a3b8bb1b6'),
      request(app).put('/api/admin/settings'),
      request(app).post('/api/admin/assistant/interactions'),
      request(app).delete('/api/admin/work-items/not-a-uuid'),
    ]

    for (const mutation of mutations) {
      const response = await mutation
        .set('Origin', 'http://localhost:5173')
        .set('Cookie', adminCookie())
        .set('X-CSRF-Protection', '1')
        .send({})
      expect(response.status).toBe(400)
      expect(response.body.error.code).toBe('VALIDATION_ERROR')
    }
  })
})
