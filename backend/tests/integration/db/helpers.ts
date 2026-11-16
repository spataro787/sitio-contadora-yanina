import jwt from 'jsonwebtoken'
import { ADMIN_SESSION_COOKIE } from '../../../src/config/authCookie.js'
import { env } from '../../../src/config/env.js'
import { testPool } from './testDatabase.js'

export const testAdmin = {
  id: '4f7f6a58-739a-4a2c-8de6-1605fa8bfeba',
  name: 'Administradora de prueba',
  email: 'admin@example.test',
}

export async function seedTestAdmin() {
  await testPool.query(
    `INSERT INTO admin_users (id, name, email, password_hash)
     VALUES ($1, $2, $3, $4)`,
    [testAdmin.id, testAdmin.name, testAdmin.email, 'synthetic-test-hash'],
  )
}

export function testAdminCookie() {
  const token = jwt.sign({ role: 'admin' }, env.SESSION_SECRET, {
    algorithm: 'HS256',
    subject: testAdmin.id,
    expiresIn: '30m',
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })
  return `${ADMIN_SESSION_COOKIE}=${token}`
}

export function allowedTestOrigin() {
  return env.allowedOrigins[0]!
}
