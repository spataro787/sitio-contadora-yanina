import {
  createClientTaxObligations as insertClientTaxObligations,
  createTaxObligationPeriod as insertTaxObligationPeriod,
  findClientTaxObligation,
  findTaxObligationPeriod,
  listClientTaxObligations,
  listTaxObligationPeriodHistory,
  listTaxObligationPeriods,
  updateTaxObligationPeriod as updateTaxObligationPeriodRecord,
} from '../repositories/adminTaxObligationsRepository.js'
import { findClientById } from '../repositories/clientsRepository.js'
import type {
  CreateTaxObligationInput,
  CreateTaxObligationPeriodInput,
  UpdateTaxObligationPeriodInput,
} from '../schemas/adminTaxObligationSchemas.js'
import { createTaxObligationPeriodSchema } from '../schemas/adminTaxObligationSchemas.js'
import { ApiError } from '../utils/apiError.js'

export async function getClientTaxObligations(clientId: string) {
  if (!await findClientById(clientId)) return null
  const [obligations, periods] = await Promise.all([
    listClientTaxObligations(clientId),
    listTaxObligationPeriods(clientId),
  ])
  const periodsByObligation = new Map<string, typeof periods>()
  for (const period of periods) {
    const current = periodsByObligation.get(period.obligationId) ?? []
    current.push(period)
    periodsByObligation.set(period.obligationId, current)
  }
  return obligations.map((obligation) => ({
    ...obligation,
    periods: periodsByObligation.get(obligation.id) ?? [],
  }))
}

export async function createClientTaxObligationDefinitions(
  clientId: string,
  obligations: CreateTaxObligationInput[],
) {
  return insertClientTaxObligations(clientId, obligations)
}

export async function createClientTaxObligationPeriod(
  clientId: string,
  obligationId: string,
  input: CreateTaxObligationPeriodInput,
  adminUserId: string,
) {
  const obligation = await findClientTaxObligation(clientId, obligationId)
  if (!obligation) return null
  const parts = parseFiscalPeriod(input.period, obligation.frequency)
  return insertTaxObligationPeriod(clientId, obligationId, parts, input, adminUserId)
}

export async function editClientTaxObligationPeriod(
  clientId: string,
  periodId: string,
  patch: UpdateTaxObligationPeriodInput,
  adminUserId: string,
) {
  const current = await findTaxObligationPeriod(clientId, periodId)
  if (!current) return null

  const merged = createTaxObligationPeriodSchema.parse({
    period: patch.period ?? current.period,
    dueDate: patch.dueDate === undefined ? current.dueDate : patch.dueDate,
    presentedOn: patch.presentedOn === undefined ? current.presentedOn : patch.presentedOn,
    status: patch.status ?? current.status,
    observations: patch.observations ?? current.observations,
  })
  parseFiscalPeriod(merged.period, current.frequency)
  return updateTaxObligationPeriodRecord(clientId, periodId, merged, adminUserId, current.updatedAt)
}

export async function getClientTaxObligationPeriodHistory(clientId: string, periodId: string) {
  if (!await findTaxObligationPeriod(clientId, periodId)) return null
  return listTaxObligationPeriodHistory(clientId, periodId)
}

function parseFiscalPeriod(period: string, frequency: 'monthly' | 'annual') {
  const matches = /^(\d{4})(?:-(\d{2}))?$/.exec(period)
  if (!matches) {
    throw new ApiError(400, 'El período debe tener formato AAAA-MM o AAAA.', 'VALIDATION_ERROR')
  }
  const year = Number(matches[1])
  const month = matches[2] === undefined ? null : Number(matches[2])
  if (
    (frequency === 'monthly' && month === null) ||
    (frequency === 'annual' && month !== null)
  ) {
    throw new ApiError(
      400,
      frequency === 'monthly'
        ? 'Las obligaciones mensuales requieren un período AAAA-MM.'
        : 'Las obligaciones anuales requieren un período AAAA.',
      'VALIDATION_ERROR',
    )
  }
  return { year, month }
}
