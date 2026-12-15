import {
  createClientTaxObligations as insertClientTaxObligations,
  createArcaDueDateSuggestion as insertArcaDueDateSuggestion,
  createTestFixtureDueDateSuggestion as insertTestFixtureDueDateSuggestion,
  createTaxObligationPeriod as insertTaxObligationPeriod,
  confirmArcaDueDateSuggestion as confirmArcaDueDateSuggestionRecord,
  findTaxDueDateSuggestion,
  findClientTaxObligation,
  getCurrentDatabaseName,
  findTaxObligationPeriod,
  listTaxDueDateSuggestionEvents,
  listTaxDueDateSuggestions,
  listClientTaxObligations,
  listTaxObligationPeriodHistory,
  listTaxObligationPeriods,
  rejectArcaDueDateSuggestion as rejectArcaDueDateSuggestionRecord,
  updateArcaObligationMapping as saveArcaObligationMapping,
  updateTaxObligationPeriod as updateTaxObligationPeriodRecord,
} from '../repositories/adminTaxObligationsRepository.js'
import { findClientById } from '../repositories/clientsRepository.js'
import type {
  CreateTaxDueDateSuggestionBodyInput,
  CreateTaxDueDateSuggestionFixtureInput,
  CreateTaxObligationInput,
  CreateTaxObligationPeriodInput,
  ListTaxDueDateSuggestionsQuery,
  RejectTaxDueDateSuggestionBody,
  TaxDueDateSuggestionActor,
  UpdateArcaObligationMappingInput,
  UpdateTaxObligationPeriodInput,
} from '../schemas/adminTaxObligationSchemas.js'
import {
  createTaxDueDateSuggestionFixtureSchema,
  createTaxDueDateSuggestionBodySchema,
  createTaxObligationPeriodSchema,
  taxDueDateSuggestionScopeParamsSchema,
  updateArcaObligationMappingSchema,
} from '../schemas/adminTaxObligationSchemas.js'
import { env } from '../config/env.js'
import { ApiError } from '../utils/apiError.js'
import { parseInput } from '../utils/validate.js'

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

export async function getTaxDueDateSuggestions(filters: ListTaxDueDateSuggestionsQuery) {
  const includeTestFixtures = filters.includeTestFixtures === true
  if (includeTestFixtures) await assertTestFixturesAvailable()
  return listTaxDueDateSuggestions(filters, includeTestFixtures)
}

export async function getTaxDueDateSuggestion(suggestionId: string) {
  const includeTestFixtures = await canAccessTestFixtures()
  return findTaxDueDateSuggestion(suggestionId, undefined, includeTestFixtures)
}

export async function getTaxDueDateSuggestionHistory(suggestionId: string) {
  const includeTestFixtures = await canAccessTestFixtures()
  if (!await findTaxDueDateSuggestion(suggestionId, undefined, includeTestFixtures)) return null
  return listTaxDueDateSuggestionEvents(suggestionId, includeTestFixtures)
}

export async function recordArcaDueDateSuggestion(
  clientId: string,
  obligationId: string,
  input: CreateTaxDueDateSuggestionBodyInput,
  actor: TaxDueDateSuggestionActor,
) {
  const scope = parseInput(taxDueDateSuggestionScopeParamsSchema, { clientId, obligationId })
  const body = parseInput(createTaxDueDateSuggestionBodySchema, input)
  return insertArcaDueDateSuggestion({ ...scope, ...body }, actor)
}

export async function recordTestFixtureDueDateSuggestion(
  clientId: string,
  obligationId: string,
  input: CreateTaxDueDateSuggestionFixtureInput,
  actor: TaxDueDateSuggestionActor,
) {
  await assertTestFixturesAvailable()
  const scope = parseInput(taxDueDateSuggestionScopeParamsSchema, { clientId, obligationId })
  const body = parseInput(createTaxDueDateSuggestionFixtureSchema, input)
  return insertTestFixtureDueDateSuggestion(scope.clientId, scope.obligationId, body, actor)
}

export async function updateClientArcaObligationMapping(
  clientId: string,
  obligationId: string,
  input: UpdateArcaObligationMappingInput,
  adminUserId: string,
) {
  const scope = parseInput(taxDueDateSuggestionScopeParamsSchema, { clientId, obligationId })
  const mapping = parseInput(updateArcaObligationMappingSchema, input)
  return saveArcaObligationMapping(
    scope.clientId,
    scope.obligationId,
    mapping,
    adminUserId,
  )
}

export async function confirmArcaDueDateSuggestion(
  suggestionId: string,
  adminUserId: string,
) {
  await getTaxDueDateSuggestionOrThrow(suggestionId)
  return confirmArcaDueDateSuggestionRecord(suggestionId, adminUserId)
}

export async function rejectArcaDueDateSuggestion(
  suggestionId: string,
  adminUserId: string,
  input: RejectTaxDueDateSuggestionBody,
) {
  await getTaxDueDateSuggestionOrThrow(suggestionId)
  return rejectArcaDueDateSuggestionRecord(suggestionId, adminUserId, input.reviewNotes)
}

async function getTaxDueDateSuggestionOrThrow(suggestionId: string) {
  const suggestion = await getTaxDueDateSuggestion(suggestionId)
  if (!suggestion) {
    throw new ApiError(404, 'No se encontró la sugerencia de vencimiento.', 'TAX_DUE_DATE_SUGGESTION_NOT_FOUND')
  }
  return suggestion
}

async function canAccessTestFixtures() {
  if (!env.ARCA_TEST_FIXTURES_ENABLED) return false
  return await getCurrentDatabaseName() === fixtureDatabaseName()
}

async function assertTestFixturesAvailable() {
  if (!env.ARCA_TEST_FIXTURES_ENABLED) {
    throw new ApiError(403, 'Los fixtures de prueba están deshabilitados.', 'ARCA_TEST_FIXTURES_DISABLED')
  }
  if (await getCurrentDatabaseName() !== fixtureDatabaseName()) {
    throw new ApiError(403, 'Los fixtures sólo están disponibles en una base de revisión o testing autorizada.', 'ARCA_TEST_FIXTURES_DATABASE_FORBIDDEN')
  }
}

function fixtureDatabaseName() {
  return env.NODE_ENV === 'test' ? 'yanina_spataro_test' : 'yanina_spataro_review'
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
