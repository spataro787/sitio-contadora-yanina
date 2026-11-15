import type { RequestHandler } from 'express'
import { loginSchema } from '../schemas/authSchemas.js'
import { authenticateAdmin as login } from '../services/authService.js'
import { parseInput } from '../utils/validate.js'

export const loginAdmin: RequestHandler = async (request, response) => {
  const input = parseInput(loginSchema, request.body)
  const session = await login(input.email, input.password)
  response.status(200).json({ data: session })
}
