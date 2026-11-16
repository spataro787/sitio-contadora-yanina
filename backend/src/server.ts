import { app } from './app.js'
import { env } from './config/env.js'
import { pool } from './config/database.js'

const server = app.listen(env.PORT, '0.0.0.0', () => {
  console.info(`API disponible en el puerto ${env.PORT}`)
})

async function shutdown(signal: string) {
  console.info(`Señal ${signal}: cerrando el servidor...`)
  server.close(async (error) => {
    if (error) {
      console.error('No se pudo cerrar el servidor correctamente:', error)
      process.exitCode = 1
    }

    try {
      await pool.end()
    } catch (poolError) {
      console.error('No se pudo cerrar el pool de PostgreSQL:', poolError)
      process.exitCode = 1
    } finally {
      process.exit()
    }
  })
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))
