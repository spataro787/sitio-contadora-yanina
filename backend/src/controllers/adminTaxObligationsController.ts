import type { Request, RequestHandler } from 'express'
import {
  clientObligationParamsSchema,
  clientTaxObligationsParamsSchema,
  createClientTaxObligationsSchema,
  createTaxObligationPeriodSchema,
  confirmTaxDueDateSuggestionBodySchema,
  createTaxDueDateSuggestionBodySchema,
  createTaxDueDateSuggestionFixtureSchema,
  listTaxDueDateSuggestionsQuerySchema,
  rejectTaxDueDateSuggestionBodySchema,
  taxDueDateSuggestionIdParamsSchema,
  taxDueDateSuggestionEventsResponseSchema,
  taxDueDateSuggestionItemResponseSchema,
  taxDueDateSuggestionListResponseSchema,
  taxObligationPeriodParamsSchema,
  updateTaxObligationPeriodSchema,
  updateArcaObligationMappingSchema,
} from '../schemas/adminTaxObligationSchemas.js'
import {
  confirmArcaDueDateSuggestion,
  createClientTaxObligationDefinitions,
  createClientTaxObligationPeriod,
  editClientTaxObligationPeriod,
  getTaxDueDateSuggestion as loadTaxDueDateSuggestion,
  getTaxDueDateSuggestionHistory,
  getTaxDueDateSuggestions as loadTaxDueDateSuggestions,
  getClientTaxObligationPeriodHistory,
  getClientTaxObligations as loadClientTaxObligations,
  rejectArcaDueDateSuggestion,
  recordArcaDueDateSuggestion,
  recordTestFixtureDueDateSuggestion,
  updateClientArcaObligationMapping,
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

export const getTaxDueDateSuggestions: RequestHandler = async (request, response) => {
  const filters = parseInput(listTaxDueDateSuggestionsQuerySchema, request.query)
  const data = await loadTaxDueDateSuggestions(filters)
  response.status(200).json(taxDueDateSuggestionListResponseSchema.parse({ data }))
}

export const getTaxDueDateSuggestion: RequestHandler = async (request, response) => {
  const { id } = parseInput(taxDueDateSuggestionIdParamsSchema, request.params)
  const data = await loadTaxDueDateSuggestion(id)
  if (!data) {
    throw new ApiError(404, 'No se encontró la sugerencia de vencimiento.', 'TAX_DUE_DATE_SUGGESTION_NOT_FOUND')
  }
  response.status(200).json(taxDueDateSuggestionItemResponseSchema.parse({ data }))
}

export const getTaxDueDateSuggestionEvents: RequestHandler = async (request, response) => {
  const { id } = parseInput(taxDueDateSuggestionIdParamsSchema, request.params)
  const data = await getTaxDueDateSuggestionHistory(id)
  if (!data) {
    throw new ApiError(404, 'No se encontró la sugerencia de vencimiento.', 'TAX_DUE_DATE_SUGGESTION_NOT_FOUND')
  }
  response.status(200).json(taxDueDateSuggestionEventsResponseSchema.parse({ data }))
}

export const patchClientArcaObligationMapping: RequestHandler = async (request, response) => {
  const { clientId, obligationId } = parseInput(clientObligationParamsSchema, request.params)
  const input = parseInput(updateArcaObligationMappingSchema, request.body)
  const data = await updateClientArcaObligationMapping(
    clientId,
    obligationId,
    input,
    getAdminUserId(request),
  )
  if (!data) {
    throw new ApiError(404, 'No se encontró la obligación para ese cliente.', 'TAX_OBLIGATION_NOT_FOUND')
  }
  response.status(200).json({ data })
}

export const postArcaDueDateSuggestion: RequestHandler = async (request, response) => {
  const { clientId, obligationId } = parseInput(clientObligationParamsSchema, request.params)
  const input = parseInput(createTaxDueDateSuggestionBodySchema, request.body)
  const data = await recordArcaDueDateSuggestion(
    clientId,
    obligationId,
    input,
    { type: 'admin', adminUserId: getAdminUserId(request) },
  )
  response.status(201).json(taxDueDateSuggestionItemResponseSchema.parse({ data }))
}

export const postTestFixtureTaxDueDateSuggestion: RequestHandler = async (request, response) => {
  const { clientId, obligationId } = parseInput(clientObligationParamsSchema, request.params)
  const input = parseInput(createTaxDueDateSuggestionFixtureSchema, request.body)
  const data = await recordTestFixtureDueDateSuggestion(
    clientId,
    obligationId,
    input,
    { type: 'admin', adminUserId: getAdminUserId(request) },
  )
  response.status(201).json(taxDueDateSuggestionItemResponseSchema.parse({ data }))
}

export const postConfirmTaxDueDateSuggestion: RequestHandler = async (request, response) => {
  const { id } = parseInput(taxDueDateSuggestionIdParamsSchema, request.params)
  parseInput(confirmTaxDueDateSuggestionBodySchema, request.body ?? {})
  const data = await confirmArcaDueDateSuggestion(id, getAdminUserId(request))
  if (!data) {
    throw new ApiError(404, 'No se encontró la sugerencia de vencimiento.', 'TAX_DUE_DATE_SUGGESTION_NOT_FOUND')
  }
  response.status(200).json(taxDueDateSuggestionItemResponseSchema.parse({ data }))
}

export const postRejectTaxDueDateSuggestion: RequestHandler = async (request, response) => {
  const { id } = parseInput(taxDueDateSuggestionIdParamsSchema, request.params)
  const input = parseInput(rejectTaxDueDateSuggestionBodySchema, request.body ?? {})
  const data = await rejectArcaDueDateSuggestion(id, getAdminUserId(request), input)
  if (!data) {
    throw new ApiError(404, 'No se encontró la sugerencia de vencimiento.', 'TAX_DUE_DATE_SUGGESTION_NOT_FOUND')
  }
  response.status(200).json(taxDueDateSuggestionItemResponseSchema.parse({ data }))
}
