import type { RequestHandler } from 'express'
import {
  createClient,
  findClientById,
  listClients,
  updateClient,
} from '../repositories/clientsRepository.js'
import {
  clientIdSchema,
  createClientSchema,
  updateClientSchema,
} from '../schemas/clientSchemas.js'
import { parsePagination, toOffset } from '../utils/pagination.js'
import { parseInput } from '../utils/validate.js'
import { ApiError } from '../utils/apiError.js'

export const getClients: RequestHandler = async (request, response) => {
  const { page, limit } = parsePagination(request.query)
  const clients = await listClients({ limit, offset: toOffset(page, limit) })
  response.status(200).json({ data: clients, pagination: { page, limit } })
}

export const getClient: RequestHandler = async (request, response) => {
  const { id } = parseInput(clientIdSchema, request.params)
  const client = await findClientById(id)
  if (!client) throw new ApiError(404, 'No se encontró el cliente.', 'CLIENT_NOT_FOUND')
  response.status(200).json({ data: client })
}

export const postClient: RequestHandler = async (request, response) => {
  const input = parseInput(createClientSchema, request.body)
  const client = await createClient(input)
  response.status(201).json({ data: client })
}

export const patchClient: RequestHandler = async (request, response) => {
  const { id } = parseInput(clientIdSchema, request.params)
  const input = parseInput(updateClientSchema, request.body)
  const client = await updateClient(id, input)
  if (!client) throw new ApiError(404, 'No se encontró el cliente.', 'CLIENT_NOT_FOUND')
  response.status(200).json({ data: client })
}
