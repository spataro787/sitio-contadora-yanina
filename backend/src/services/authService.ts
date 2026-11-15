import argon2 from 'argon2'
import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'
import { findAdminByEmail } from '../repositories/adminUsersRepository.js'
import { ApiError } from '../utils/apiError.js'

export async function authenticateAdmin(email: string, password: string) {
  const admin = await findAdminByEmail(email)
  const passwordMatches = admin
    ? await argon2.verify(admin.password_hash, password)
    : await verifyDummyPassword(password)

  if (!admin || !passwordMatches) {
    throw new ApiError(401, 'Correo o contraseña incorrectos.', 'INVALID_CREDENTIALS')
  }

  const token = jwt.sign({ role: 'admin' }, env.SESSION_SECRET, {
    algorithm: 'HS256',
    subject: admin.id,
    expiresIn: '8h',
    issuer: 'yanina-spataro-api',
    audience: 'yanina-spataro-admin',
  })

  return { token, tokenType: 'Bearer' as const, expiresIn: 28_800 }
}

async function verifyDummyPassword(password: string) {
  const dummyHash = process.env.DUMMY_ARGON2_HASH
  if (dummyHash) return argon2.verify(dummyHash, password)

  await argon2.hash(password)
  return false
}
