import dotenv from 'dotenv'
import pg, { type PoolClient } from 'pg'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const expectedDatabaseName = 'yanina_spataro_test'
const testEnvironmentPath = resolve(dirname(fileURLToPath(import.meta.url)), '../../../.env.test')
const testEnvironment = dotenv.config({ path: testEnvironmentPath })
if (testEnvironment.error && (testEnvironment.error as NodeJS.ErrnoException).code !== 'ENOENT') {
  throw new Error('No se pudo leer el archivo local backend/.env.test.')
}

const connectionString = getTestDatabaseUrl()
const parsedConnection = parseAndValidateConnectionString(connectionString)
const { Pool } = pg

export const testPool = new Pool({
  connectionString,
  options: '-c search_path=public',
  max: 2,
  connectionTimeoutMillis: 5_000,
  idleTimeoutMillis: 5_000,
  statement_timeout: 10_000,
  application_name: 'yanina-spataro-integration-tests',
})

testPool.on('error', () => {
  console.error('Error inesperado en el pool PostgreSQL de testing.')
})

export async function assertTestDatabase(client?: PoolClient) {
  if (parsedConnection.database !== expectedDatabaseName) {
    throw new Error('La URL de testing no apunta a la base autorizada.')
  }

  const ownedClient = client ?? await testPool.connect()
  try {
    const result = await ownedClient.query<{ database_name: string }>(
      'SELECT current_database() AS database_name',
    )
    if (result.rows[0]?.database_name !== expectedDatabaseName) {
      throw new Error('Se rechazó la operación: la conexión no está en la base de testing autorizada.')
    }
  } finally {
    if (!client) ownedClient.release()
  }
}

export async function withVerifiedTestDatabase<T>(
  operation: (client: PoolClient) => Promise<T>,
) {
  const client = await testPool.connect()
  try {
    await assertTestDatabase(client)
    return await operation(client)
  } finally {
    client.release()
  }
}

export async function clearTestData() {
  await withVerifiedTestDatabase(async (client) => {
    await client.query('BEGIN')
    try {
      await client.query('DELETE FROM admin_notifications')
      await client.query('DELETE FROM calendar_events')
      await client.query('ALTER TABLE tax_due_date_suggestion_events DISABLE TRIGGER USER')
      await client.query('DELETE FROM tax_due_date_suggestion_events')
      await client.query('ALTER TABLE tax_due_date_suggestion_events ENABLE TRIGGER USER')
      await client.query('DELETE FROM tax_due_date_suggestions')
      await client.query('DELETE FROM tax_obligation_period_history')
      await client.query('DELETE FROM tax_obligation_periods')
      await client.query('DELETE FROM tax_obligations')
      await client.query('DELETE FROM inquiry_notes')
      await client.query('DELETE FROM inquiries')
      await client.query('DELETE FROM clients')
      await client.query('DELETE FROM services')
      await client.query('DELETE FROM admin_users')
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  })
}

export async function assertTestSchemaIsCurrent() {
  await withVerifiedTestDatabase(async (client) => {
    const table = await client.query<{ migration_table: string | null }>(
      `SELECT to_regclass('public.schema_migrations')::text AS migration_table`,
    )
    if (!table.rows[0]?.migration_table) {
      throw new Error('Falta el esquema de testing. Ejecutá npm run db:test:migrate explícitamente.')
    }

    const applied = await client.query<{ version: string; checksum: string }>(
      'SELECT version, checksum FROM public.schema_migrations',
    )
    const appliedByVersion = new Map(applied.rows.map((row) => [row.version, row.checksum]))
    const expected = await readExpectedMigrations()
    if (expected.length === 0) {
      throw new Error('No se encontraron archivos de migración para la base de testing.')
    }

    for (const migration of expected) {
      if (appliedByVersion.get(migration.version) !== migration.checksum) {
        throw new Error('El esquema PostgreSQL de testing está incompleto o desactualizado. Ejecutá npm run db:test:migrate explícitamente.')
      }
    }
  })
}

export async function closeTestPool() {
  await testPool.end()
}

export async function readExpectedMigrations() {
  const { readdir, readFile } = await import('node:fs/promises')
  const { createHash } = await import('node:crypto')
  const { dirname, resolve } = await import('node:path')
  const { fileURLToPath } = await import('node:url')
  const migrationsDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../../../database/migrations')
  const files = (await readdir(migrationsDirectory))
    .filter((file) => /^\d{3,}_[a-z0-9_]+\.sql$/.test(file))
    .sort()

  return Promise.all(files.map(async (version) => {
    const sql = await readFile(resolve(migrationsDirectory, version), 'utf8')
    return { version, checksum: createHash('sha256').update(sql).digest('hex'), sql }
  }))
}

function getTestDatabaseUrl() {
  const value = process.env.TEST_DATABASE_URL?.trim()
  if (!value) {
    throw new Error('TEST_DATABASE_URL es obligatoria para usar la infraestructura PostgreSQL de testing.')
  }
  return value
}

function parseAndValidateConnectionString(value: string) {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error('TEST_DATABASE_URL no es una URL PostgreSQL válida.')
  }

  if (url.protocol !== 'postgres:' && url.protocol !== 'postgresql:') {
    throw new Error('TEST_DATABASE_URL debe usar el protocolo PostgreSQL.')
  }

  if (!url.hostname || !url.port || !url.username || !url.password) {
    throw new Error('TEST_DATABASE_URL debe incluir host, puerto y credenciales explícitos.')
  }

  const ambiguousParameters = ['host', 'port', 'user', 'password', 'db']
  if (ambiguousParameters.some((parameter) => url.searchParams.has(parameter))) {
    throw new Error('TEST_DATABASE_URL contiene parámetros de conexión ambiguos.')
  }

  let database: string
  try {
    database = decodeURIComponent(url.pathname.slice(1))
  } catch {
    throw new Error('TEST_DATABASE_URL tiene un nombre de base inválido.')
  }

  if (database !== expectedDatabaseName) {
    throw new Error('TEST_DATABASE_URL debe apuntar exactamente a yanina_spataro_test.')
  }

  return { database }
}
