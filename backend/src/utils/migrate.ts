import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { pool } from '../config/database.js'

const migrationsDirectory = resolve(process.cwd(), 'database', 'migrations')
const migrationNamePattern = /^\d{3,}_[a-z0-9_]+\.sql$/
const advisoryLockId = 7_140_220_614

async function migrate() {
  const client = await pool.connect()
  try {
    await client.query('SELECT pg_advisory_lock($1)', [advisoryLockId])
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version TEXT PRIMARY KEY,
        checksum TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    const files = (await readdir(migrationsDirectory))
      .filter((file) => migrationNamePattern.test(file))
      .sort()

    for (const file of files) {
      const sql = await readFile(resolve(migrationsDirectory, file), 'utf8')
      const checksum = createHash('sha256').update(sql).digest('hex')

      await client.query('BEGIN')
      try {
        const prior = await client.query<{ checksum: string }>(
          'SELECT checksum FROM schema_migrations WHERE version = $1',
          [file],
        )

        if (prior.rows[0]) {
          if (prior.rows[0].checksum !== checksum) {
            throw new Error(`La migración aplicada ${file} fue modificada. Creá una migración nueva en su lugar.`)
          }
          await client.query('COMMIT')
          console.info(`Ya aplicada: ${file}`)
          continue
        }

        await client.query(sql)
        await client.query(
          'INSERT INTO schema_migrations (version, checksum) VALUES ($1, $2)',
          [file, checksum],
        )
        await client.query('COMMIT')
        console.info(`Aplicada: ${file}`)
      } catch (error) {
        await client.query('ROLLBACK')
        throw error
      }
    }

    console.info('Migraciones finalizadas.')
  } finally {
    await client.query('SELECT pg_advisory_unlock($1)', [advisoryLockId])
    client.release()
    await pool.end()
  }
}

void migrate().catch((error: unknown) => {
  console.error('No se pudieron ejecutar las migraciones:', error)
  process.exitCode = 1
})
