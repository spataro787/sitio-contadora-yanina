import type { RequestHandler } from 'express'
import { parseInput } from '../utils/validate.js'
import { toOffset } from '../utils/pagination.js'
import { ApiError } from '../utils/apiError.js'
import {
  automationRulePatchSchema, automationRuleSchema, assistantPromptSchema,
  clientDocumentPatchSchema, clientDocumentSchema, feeMovementPatchSchema, feeMovementSchema,
  listQuerySchema, payrollEmployeePatchSchema, payrollEmployeeSchema, settingSchema,
  taxLiquidationPatchSchema, taxLiquidationSchema, uuidParamSchema,
  workItemPatchSchema, workItemSchema,
} from '../schemas/extendedAdminSchemas.js'
import * as repo from '../repositories/extendedAdminRepository.js'

function adminId(request: Parameters<RequestHandler>[0]) {
  const id = request.adminUser?.id
  if (!id) throw new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED')
  return id
}

function assertNonEmptyPatch(input: unknown) {
  if (
    typeof input !== 'object' ||
    input === null ||
    Array.isArray(input) ||
    Object.keys(input).length === 0
  ) {
    throw new ApiError(400, 'La solicitud contiene datos inválidos.', 'VALIDATION_ERROR')
  }
}

export const getWorkItems: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listWorkItems(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const postWorkItem: RequestHandler = async (request, response) => {
  const input = parseInput(workItemSchema, request.body)
  response.status(201).json({ data: await repo.createWorkItem(input, adminId(request)) })
}
export const patchWorkItem: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(workItemPatchSchema, request.body)
  const row = await repo.updateWorkItem(id, input, adminId(request))
  if (!row) throw new ApiError(404, 'No se encontró el trabajo.', 'WORK_ITEM_NOT_FOUND')
  response.json({ data: row })
}
export const deleteWorkItem: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  if (!await repo.deleteWorkItem(id)) throw new ApiError(404, 'No se encontró el trabajo.', 'WORK_ITEM_NOT_FOUND')
  response.status(204).end()
}

export const getTaxLiquidations: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listTaxLiquidations(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const putTaxLiquidation: RequestHandler = async (request, response) => {
  const input = parseInput(taxLiquidationSchema, request.body)
  response.status(200).json({ data: await repo.upsertTaxLiquidation(input, adminId(request)) })
}
export const patchTaxLiquidation: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(taxLiquidationPatchSchema, request.body)
  const row = await repo.updateTaxLiquidation(id, input)
  if (!row) throw new ApiError(404, 'No se encontró la liquidación.', 'TAX_LIQUIDATION_NOT_FOUND')
  response.json({ data: row })
}

export const getPayrollEmployees: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listPayrollEmployees(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const postPayrollEmployee: RequestHandler = async (request, response) => {
  const input = parseInput(payrollEmployeeSchema, request.body)
  response.status(201).json({ data: await repo.createPayrollEmployee(input) })
}
export const patchPayrollEmployee: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(payrollEmployeePatchSchema, request.body)
  const row = await repo.updatePayrollEmployee(id, input)
  if (!row) throw new ApiError(404, 'No se encontró el empleado.', 'PAYROLL_EMPLOYEE_NOT_FOUND')
  response.json({ data: row })
}

export const getDocuments: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listDocuments(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const postDocument: RequestHandler = async (request, response) => {
  const input = parseInput(clientDocumentSchema, request.body)
  response.status(201).json({ data: await repo.createDocument(input, adminId(request)) })
}
export const patchClientDocument: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(clientDocumentPatchSchema, request.body)
  const row = await repo.updateDocument(id, input)
  if (!row) throw new ApiError(404, 'No se encontró el documento.', 'CLIENT_DOCUMENT_NOT_FOUND')
  response.json({ data: row })
}

export const getFees: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listFees(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const postFeeMovement: RequestHandler = async (request, response) => {
  const input = parseInput(feeMovementSchema, request.body)
  response.status(201).json({ data: await repo.createFeeMovement(input, adminId(request)) })
}
export const patchFeeMovement: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(feeMovementPatchSchema, request.body)
  const row = await repo.updateFeeMovement(id, input)
  if (!row) throw new ApiError(404, 'No se encontró el movimiento.', 'FEE_MOVEMENT_NOT_FOUND')
  response.json({ data: row })
}

export const getAutomationRules: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({ data: await repo.listAutomationRules(limit, toOffset(page, limit)), pagination: { page, limit } })
}
export const postAutomationRule: RequestHandler = async (request, response) => {
  const input = parseInput(automationRuleSchema, request.body)
  response.status(201).json({ data: await repo.upsertAutomationRule(input, adminId(request)) })
}
export const patchAutomationRule: RequestHandler = async (request, response) => {
  const { id } = parseInput(uuidParamSchema, request.params)
  assertNonEmptyPatch(request.body)
  const input = parseInput(automationRulePatchSchema, request.body)
  const row = await repo.updateAutomationRule(id, input)
  if (!row) throw new ApiError(404, 'No se encontró la regla.', 'AUTOMATION_RULE_NOT_FOUND')
  response.json({ data: row })
}

export const getSettings: RequestHandler = async (_request, response) => {
  response.json({ data: await repo.listSettings() })
}
export const putSetting: RequestHandler = async (request, response) => {
  const input = parseInput(settingSchema, request.body)
  response.json({ data: await repo.upsertSetting(input.key, input.value, adminId(request)) })
}

export const postAssistantPrompt: RequestHandler = async (request, response) => {
  const input = parseInput(assistantPromptSchema, request.body)
  response.status(201).json({ data: await repo.createAssistantInteraction(adminId(request), input.prompt) })
}
export const getAssistantInteractions: RequestHandler = async (request, response) => {
  const { page, limit } = parseInput(listQuerySchema, request.query)
  response.json({
    data: await repo.listAssistantInteractions(adminId(request), limit, toOffset(page, limit)),
    pagination: { page, limit },
  })
}
export const getReports: RequestHandler = async (_request, response) => {
  response.json({ data: await repo.getReportSummary() })
}
