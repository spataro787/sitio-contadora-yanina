import argon2 from 'argon2'
import { z } from 'zod'
import { pool } from '../config/database.js'
import { createAdmin } from '../repositories/adminUsersRepository.js'
import { assertInteractiveTerminal, promptHidden, promptText } from './terminalPrompt.js'

const credentialsSchema = z.object({
  name: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres.').max(120),
  email: z.string().trim().email('Ingresá un email válido.').max(254).transform((email) => email.toLowerCase()),
  password: z.string()
    .min(12, 'La contraseña debe tener al menos 12 caracteres.')
    .max(128, 'La contraseña no puede superar los 128 caracteres.')
    .regex(/[a-z]/, 'La contraseña debe incluir una letra minúscula.')
    .regex(/[A-Z]/, 'La contraseña debe incluir una letra mayúscula.')
    .regex(/[0-9]/, 'La contraseña debe incluir un número.')
    .regex(/[^A-Za-z0-9]/, 'La contraseña debe incluir un símbolo.'),
})

async function run() {
  try {
    assertInteractiveTerminal()
    console.info('Aprovisionamiento interno de administrador')
    const name = await promptText('Nombre del administrador: ')
    const email = await promptText('Email: ')
    const password = await promptHidden('Contraseña: ')
    const confirmation = await promptHidden('Confirmá la contraseña: ')

    const result = credentialsSchema.safeParse({ name, email, password })
    if (!result.success) {
      for (const issue of result.error.issues) {
        console.error(`Dato inválido: ${issue.message}`)
      }
      process.exitCode = 1
      return
    }

    if (password !== confirmation) {
      console.error('Las contraseñas no coinciden.')
      process.exitCode = 1
      return
    }

    const passwordHash = await argon2.hash(result.data.password, {
      type: argon2.argon2id,
      memoryCost: 19_456,
      timeCost: 2,
      parallelism: 1,
    })

    const created = await createAdmin({
      name: result.data.name,
      email: result.data.email,
      passwordHash,
    })

    if (!created) {
      console.error('Ya existe una cuenta administrativa con ese email. No se realizaron cambios.')
      process.exitCode = 1
      return
    }

    console.info('Administrador creado correctamente.')
  } finally {
    await pool.end()
  }
}

void run().catch((error: unknown) => {
  console.error('No se pudo completar el aprovisionamiento:', getSafeErrorMessage(error))
  process.exitCode = 1
})

function getSafeErrorMessage(error: unknown) {
  if (error instanceof Error && error.message === 'Operación cancelada.') {
    return error.message
  }
  if (error instanceof Error && error.message === 'El aprovisionamiento requiere una terminal interactiva.') {
    return error.message
  }
  return 'Ocurrió un error interno. Revisá la conexión a PostgreSQL y la configuración del backend.'
}
