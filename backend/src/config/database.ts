import pg from 'pg'
import { env } from './env.js'

const { Pool } = pg

function getDatabaseUrl() {
  if (env.NODE_ENV === 'test') {
    throw new Error('El pool PostgreSQL normal está deshabilitado en NODE_ENV=test.')
  }

  const databaseUrl = env.DATABASE_URL
  if (!databaseUrl) {
    throw new Error('DATABASE_URL es obligatoria fuera del entorno de testing.')
  }
  return databaseUrl
}

export const pool = new Pool({
  connectionString: getDatabaseUrl(),
  ssl: {
    rejectUnauthorized: false,
  },
  max: 10,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 30_000,
  statement_timeout: 10_000,
  application_name: 'yanina-spataro-backend',
})

pool.on('error', (error: Error) => {
  console.error('Error inesperado en una conexión inactiva de PostgreSQL:', error)
})