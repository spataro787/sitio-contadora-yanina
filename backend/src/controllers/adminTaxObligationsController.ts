import type { Request, RequestHandler } from 'express'
import {
  clientObligationParamsSchema,
  clientTaxObligationsParamsSchema,
  createClientTaxObligationsSchema,
  createTaxObligationPeriodSchema,
  taxObligationPeriodParamsSchema,
  updateTaxObligationPeriodSchema,
} from '../schemas/adminTaxObligationSchemas.js'
import {
  createClientTaxObligationDefinitions,
  createClientTaxObligationPeriod,
  editClientTaxObligationPeriod,
  getClientTaxObligationPeriodHistory,
  getClientTaxObligations as loadClientTaxObligations,
} from '../services/adminTaxObligationsService.js'
import { ApiError } from '../utils/apiError.js'
import { parseInput } from '../utils/validate.js'

function getAdminUserId(request: Request) {
  const adminUserId = request.adminUser?.id
  if (!adminUserId) throw new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED')
  return adminUserId
}

export const getClientTaxObligations: RequestHandler = async (request, response) => {
  const { id } = parseInput(clientTaxObligationsParamsSchema, request.params)
  const obligations = await loadClientTaxObligations(id)
  if (!obligations) throw new ApiError(404, 'No se encontró el cliente.', 'CLIENT_NOT_FOUND')
  response.status(200).json({ data: obligations })
}

export const postClientTaxObligations: RequestHandler = async (request, response) => {
  const { id } = parseInput(clientTaxObligationsParamsSchema, request.params)
  const { obligations } = parseInput(createClientTaxObligationsSchema, request.body)
  const created = await createClientTaxObligationDefinitions(id, obligations)
  if (!created) throw new ApiError(404, 'No se encontró el cliente.', 'CLIENT_NOT_FOUND')
  response.status(201).json({ data: created })
}

export const postTaxObligationPeriod: RequestHandler = async (request, response) => {
  const { clientId, obligationId } = parseInput(clientObligationParamsSchema, request.params)
  const input = parseInput(createTaxObligationPeriodSchema, request.body)
  const period = await createClientTaxObligationPeriod(
    clientId,
    obligationId,
    input,
    getAdminUserId(request),
  )
  if (!period) throw new ApiError(404, 'No se encontró la obligación para ese cliente.', 'TAX_OBLIGATION_NOT_FOUND')
  response.status(201).json({ data: period })
}

export const patchTaxObligationPeriod: RequestHandler = async (request, response) => {
  const { clientId, periodId } = parseInput(taxObligationPeriodParamsSchema, request.params)
  const patch = parseInput(updateTaxObligationPeriodSchema, request.body)
  const period = await editClientTaxObligationPeriod(
    clientId,
    periodId,
    patch,
    getAdminUserId(request),
  )
  if (!period) throw new ApiError(404, 'No se encontró el período para ese cliente.', 'TAX_OBLIGATION_PERIOD_NOT_FOUND')
  response.status(200).json({ data: period })
}

export const getTaxObligationPeriodHistory: RequestHandler = async (request, response) => {
  const { clientId, periodId } = parseInput(taxObligationPeriodParamsSchema, request.params)
  const history = await getClientTaxObligationPeriodHistory(clientId, periodId)
  if (!history) throw new ApiError(404, 'No se encontró el período para ese cliente.', 'TAX_OBLIGATION_PERIOD_NOT_FOUND')
  response.status(200).json({ data: history })
}
