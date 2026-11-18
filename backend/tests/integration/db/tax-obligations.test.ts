import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { app } from '../../../src/app.js'
import { testPool } from './testDatabase.js'
import { allowedTestOrigin, seedTestAdmin, testAdmin, testAdminCookie } from './helpers.js'

const clientInput = { name: 'KANQUI SAS', cuit: '30-71825342-6' }
const initialObligations = [
  { name: 'DDJJ SICOSS', frequency: 'monthly' },
  { name: 'DDJJ IVA', frequency: 'monthly' },
  { name: 'DDJJ Ingresos Brutos Córdoba', frequency: 'monthly' },
  { name: 'DDJJ Municipalidad de Córdoba', frequency: 'monthly' },
  { name: 'DDJJ Ganancias', frequency: 'annual', fiscalYearEndMonth: 12 },
  { name: 'DDJJ Acciones y participaciones societarias', frequency: 'annual' },
  { name: 'DDJJ Rentas Pasivas', frequency: 'annual' },
  { name: 'DDJJ Publicación Balance Único', frequency: 'annual' },
]

function adminRequest(method: 'get' | 'post' | 'patch', path: string) {
  let call = request(app)[method](path)
    .set('Origin', allowedTestOrigin())
    .set('Cookie', testAdminCookie())
  if (method !== 'get') call = call.set('X-CSRF-Protection', '1')
  return call
}

async function createKanqui() {
  return adminRequest('post', '/api/admin/clients').send(clientInput)
}

describe('PostgreSQL: clientes y obligaciones fiscales', () => {
  it('creates KANQUI and its eight definitions without inventing contact or tax dates', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()

    expect(createdClient.status).toBe(201)
    expect(createdClient.body.data).toMatchObject({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })

    const definitions = await adminRequest('post', `/api/admin/clients/${createdClient.body.data.id}/tax-obligations`)
      .send({ obligations: initialObligations })
    expect(definitions.status).toBe(201)
    expect(definitions.body.data).toHaveLength(8)

    const storedClient = await testPool.query(
      'SELECT name, cuit, email, phone FROM clients WHERE id = $1',
      [createdClient.body.data.id],
    )
    expect(storedClient.rows[0]).toEqual({
      name: 'KANQUI SAS',
      cuit: '30718253426',
      email: null,
      phone: null,
    })

    const storedDefinitions = await testPool.query(
      'SELECT name, frequency, fiscal_year_end_month FROM tax_obligations WHERE client_id = $1 ORDER BY lower(name)',
      [createdClient.body.data.id],
    )
    expect(storedDefinitions.rowCount).toBe(8)
    expect(storedDefinitions.rows.find((row) => row.name === 'DDJJ Ganancias')?.fiscal_year_end_month).toBe(12)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(0)
  })

  it('persists periods, validates presentation state, and records each modification with its administrator', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string

    const createdPeriod = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`)
      .send({ period: '2026-03' })
    expect(createdPeriod.status).toBe(201)
    expect(createdPeriod.body.data).toMatchObject({
      period: '2026-03',
      dueDate: null,
      presentedOn: null,
      status: 'pending',
      observations: '',
    })
    const periodId = createdPeriod.body.data.id as string

    const dueDateUpdate = await adminRequest('patch', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}`)
      .send({ dueDate: '2026-04-15', observations: 'Fecha informada por la profesional.' })
    expect(dueDateUpdate.status).toBe(200)
    expect(dueDateUpdate.body.data.dueDate).toBe('2026-04-15')

    const submitted = await adminRequest('patch', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}`)
      .send({ status: 'presented', presentedOn: '2026-04-14' })
    expect(submitted.status).toBe(200)
    expect(submitted.body.data.status).toBe('presented')
    expect(submitted.body.data.presentedOn).toBe('2026-04-14')

    const persisted = await testPool.query(
      'SELECT due_date, presented_on, status FROM tax_obligation_periods WHERE id = $1',
      [periodId],
    )
    expect(persisted.rows[0]).toEqual({
      due_date: new Date('2026-04-15T00:00:00.000Z'),
      presented_on: new Date('2026-04-14T00:00:00.000Z'),
      status: 'presented',
    })

    const history = await adminRequest('get', `/api/admin/clients/${clientId}/tax-obligations/periods/${periodId}/history`)
    expect(history.status).toBe(200)
    expect(history.body.data).toHaveLength(2)
    expect(history.body.data[0]).toMatchObject({
      changedBy: testAdmin.id,
      changedByEmail: testAdmin.email,
      previousValues: expect.objectContaining({ status: 'pending', presentedOn: null }),
      newValues: expect.objectContaining({ status: 'presented', presentedOn: '2026-04-14' }),
    })
  })

  it('rejects duplicate fiscal periods and invalid presentation states without partial persistence', async () => {
    await seedTestAdmin()
    const createdClient = await createKanqui()
    const clientId = createdClient.body.data.id as string
    const definitions = await adminRequest('post', `/api/admin/clients/${clientId}/tax-obligations`)
      .send({ obligations: [initialObligations[0]] })
    const obligationId = definitions.body.data[0].id as string
    const path = `/api/admin/clients/${clientId}/tax-obligations/${obligationId}/periods`

    const invalid = await adminRequest('post', path).send({ period: '2026-03', status: 'presented' })
    expect(invalid.status).toBe(400)
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(0)

    const first = await adminRequest('post', path).send({ period: '2026-03' })
    expect(first.status).toBe(201)
    const duplicate = await adminRequest('post', path).send({ period: '2026-03' })
    expect(duplicate.status).toBe(409)
    expect(duplicate.body.error.code).toBe('TAX_OBLIGATION_PERIOD_CONFLICT')
    expect((await testPool.query('SELECT id FROM tax_obligation_periods')).rowCount).toBe(1)
  })
})
