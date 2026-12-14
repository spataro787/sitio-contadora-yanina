import { createHash } from 'node:crypto'
import type { PoolClient } from 'pg'
import { testPool, readExpectedMigrations, assertTestDatabase } from './testDatabase.js'

const advisoryLockId = 7_140_220_614

async function migrateTestDatabase() {
  let client: PoolClient | undefined
  let lockAcquired = false

  try {
    client = await testPool.connect()
    await assertTestDatabase(client)

    await client.query('SELECT pg_advisory_lock($1)', [advisoryLockId])
    lockAcquired = true
    await assertTestDatabase(client)
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    const migrations = await readExpectedMigrations()
    for (const migration of migrations) {
      await assertTestDatabase(client)
      const checksum = createHash('sha256').update(migration.sql).digest('hex')
      await client.query('BEGIN')
      try {
        const prior = await client.query<{ checksum: string }>(
          'SELECT checksum FROM schema_migrations WHERE version = $1',
          [migration.version],
        )

        if (prior.rows[0]) {
          if (prior.rows[0].checksum !== checksum) {
            throw new Error(`El checksum de la migración ${migration.version} no coincide.`)
          }
          await client.query('COMMIT')
          continue
        }

        await client.query(migration.sql)
        await client.query(
          'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)',
          [migration.version, checksum],
        )
        await client.query('COMMIT')
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
    }
  } finally {
    try {
      if (client && lockAcquired) {
        await assertTestDatabase(client)
        await client.query('SELECT pg_advisory_unlock($1)', [advisoryLockId])
      }
    } finally {
      try {
        client?.release()
      } finally {
        await testPool.end()
      }
    }
  }
}

void migrateTestDatabase().catch((error: unknown) => {
  console.error('No se pudieron aplicar las migraciones a la base de testing.')
  console.error(
    'Detalle del error:',
    error instanceof Error ? error.message : error,
  )
  process.exitCode = 1
})