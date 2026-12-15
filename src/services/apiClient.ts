
const CSRF_HEADER = 'X-CSRF-Protection'

export type AdminUser = {
  id: string
  name: string | null
  email: string
}

export type AdminSession = {
  admin: AdminUser
  expiresIn: number
}

export type InquiryStatus = 'pending' | 'in_progress' | 'responded' | 'closed'

export type AdminInquiry = {
  id: string
  subject: string
  message: string
  status: InquiryStatus
  created_at: string
  updated_at: string
  client_id: string
  client_name: string
  client_email: string
  client_phone: string
  service_id: string | null
  service_name: string | null
}

export type AdminInquiriesResponse = {
  data: AdminInquiry[]
  pagination: {
    page: number
    limit: number
  }
}

export type AdminService = {
  id: string
  name: string
  description: string
  active: boolean
  created_at: string
  updated_at: string
}

export type AdminClient = {
  id: string
  name: string
  email: string | null
  phone: string | null
  cuit: string | null
  created_at: string
  updated_at: string
}

export type AdminTaxObligationPeriodStatus = 'pending' | 'in_progress' | 'presented'

export type AdminTaxObligationPeriod = {
  id: string
  clientId: string
  obligationId: string
  obligationName: string
  frequency: 'monthly' | 'annual'
  period: string
  dueDate: string | null
  presentedOn: string | null
  status: AdminTaxObligationPeriodStatus
  observations: string
  isTestFixture: boolean
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type AdminTaxObligation = {
  id: string
  clientId: string
  name: string
  frequency: 'monthly' | 'annual'
  fiscalYearEndMonth: number | null
  arcaTaxIdentifier: string | null
  arcaTaxName: string | null
  arcaRegime: string | null
  arcaSourceUrl: string | null
  arcaRequiresCuitEnding: boolean | null
  arcaMappedBy: string | null
  arcaMappedAt: string | null
  createdAt: string
  updatedAt: string
  periods: AdminTaxObligationPeriod[]
}

export type AdminTaxObligationHistory = {
  id: string
  periodId: string
  changedBy: string
  changedByEmail: string
  previousValues: Omit<AdminTaxObligationPeriod, 'id' | 'clientId' | 'obligationId' | 'obligationName' | 'frequency' | 'isTestFixture' | 'createdBy' | 'createdAt' | 'updatedAt'>
  newValues: Omit<AdminTaxObligationPeriod, 'id' | 'clientId' | 'obligationId' | 'obligationName' | 'frequency' | 'isTestFixture' | 'createdBy' | 'createdAt' | 'updatedAt'>
  changedAt: string
}

export type AdminTaxDueDateSuggestionStatus =
  | 'pending'
  | 'confirmed'
  | 'rejected'
  | 'superseded'

export type AdminTaxDueDateSuggestion = {
  id: string
  clientId: string
  clientName: string
  obligationId: string
  obligationName: string
  frequency: 'monthly' | 'annual'
  fiscalYear: number
  fiscalMonth: number | null
  suggestedDueDate: string
  source: 'arca_official' | 'test_fixture'
  sourceUrl: string
  sourceRecordKey: string | null
  sourceTaxIdentifier: string | null
  sourceTaxName: string | null
  sourceDescription: string | null
  cuitEnding: number | null
  sourceData: Record<string, unknown>
  consultedAt: string
  status: AdminTaxDueDateSuggestionStatus
  reviewedBy: string | null
  reviewedAt: string | null
  reviewNotes: string
  confirmedPeriodId: string | null
  createdAt: string
  updatedAt: string
}

export type AdminTaxDueDateSuggestionEvent = {
  id: string
  suggestionId: string
  clientId: string
  eventType: 'created' | 'confirmed' | 'rejected' | 'superseded' | 'reopened' | 'source_updated'
  actorType: 'admin' | 'system'
  actorAdminId: string | null
  actorAdminEmail: string | null
  occurredAt: string
  previousStatus: AdminTaxDueDateSuggestionStatus | null
  newStatus: AdminTaxDueDateSuggestionStatus
  relatedSuggestionId: string | null
  periodId: string | null
  metadata: Record<string, unknown>
}

export type AdminCalendarEvent = {
  id: string
  title: string
  description: string
  eventType: 'appointment' | 'task' | 'deadline'
  startsAt: string
  endsAt: string | null
  allDay: boolean
  status: 'pending' | 'completed' | 'cancelled'
  clientId: string | null
  clientName: string | null
  reminderType: 'none' | '24h' | '1h' | 'custom'
  customReminderAt: string | null
  taxType: string | null
  taxAgency: string | null
  taxPeriod: string | null
  createdAt: string
  updatedAt: string
}

export type AdminTaxDueDateEvent = Omit<
  AdminCalendarEvent,
  'createdAt' | 'updatedAt'
> & {
  readOnly: true
  source: 'tax_obligation'
}

export type AdminCalendarFeedItem = AdminCalendarEvent | AdminTaxDueDateEvent

export type CalendarEventDraft = Omit<
  AdminCalendarEvent,
  'id' | 'clientName' | 'createdAt' | 'updatedAt'
>

export type AdminCalendarClientOption = { id: string; name: string }

export type AdminNotification = {
  id: string
  eventId: string
  eventTitle: string
  eventType: AdminCalendarEvent['eventType']
  startsAt: string
  reminderAt: string
  createdAt: string
}

type ApiErrorResponse = {
  error?: {
    code?: string
    message?: string
  }
}

export class ApiClientError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string,
  ) {
    super(message)
    this.name = 'ApiClientError'
  }
}

const inFlightInquiryRequests = new Map<string, Promise<AdminInquiriesResponse>>()

export async function loginAdmin(email: string, password: string) {
  const payload = await requestJson('/api/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })

  if (!isAdminSessionResponse(payload)) {
    throw new ApiClientError('El servidor devolvió una respuesta de inicio de sesión no válida.')
  }

  return payload.data
}

export async function getAdminSession(): Promise<AdminSession | null> {
  let payload: unknown

  try {
    payload = await requestJson('/api/auth/session', { method: 'GET' })
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) return null
    throw error
  }

  if (!isAdminSessionResponse(payload)) {
    throw new ApiClientError('El servidor devolvió una respuesta de sesión no válida.')
  }

  return payload.data
}

export async function logoutAdmin() {
  const payload = await requestJson('/api/auth/logout', {
    method: 'POST',
    headers: { [CSRF_HEADER]: '1' },
  })

  if (!isRecord(payload) || !isRecord(payload.data) || payload.data.loggedOut !== true) {
    throw new ApiClientError('El servidor no pudo confirmar el cierre de sesión.')
  }
}

export function getAdminInquiries(
  page: number,
  limit: number,
  status: InquiryStatus | null,
  onUnauthorized: () => void,
) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })

  if (status) query.set('status', status)

  const url = `/api/admin/inquiries?${query.toString()}`
  const existingRequest = inFlightInquiryRequests.get(url)

  if (existingRequest) return existingRequest

  const request = fetchAdminInquiries(url, onUnauthorized)

  inFlightInquiryRequests.set(url, request)

  void request.finally(() => {
    if (inFlightInquiryRequests.get(url) === request) {
      inFlightInquiryRequests.delete(url)
    }
  }).catch(() => undefined)

  return request
}

export async function updateAdminInquiryStatus(
  inquiryId: string,
  status: InquiryStatus,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/inquiries/${encodeURIComponent(inquiryId)}/status`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        [CSRF_HEADER]: '1',
      },
      body: JSON.stringify({ status }),
    },
    onUnauthorized,
  )

  if (!isStatusUpdateResponse(payload)) {
    throw new ApiClientError('El servidor devolvió una respuesta de actualización no válida.')
  }

  return payload.data
}

export async function getAdminServices(onUnauthorized: () => void) {
  const payload = await authorizedRequest('/api/admin/services', { method: 'GET' }, onUnauthorized)

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminService)) {
    throw new ApiClientError('El servidor devolvió una respuesta de servicios no válida.')
  }

  return payload.data
}

export async function getAdminClients(page: number, limit: number, onUnauthorized: () => void) {
  const query = new URLSearchParams({ page: String(page), limit: String(limit) })

  const payload = await authorizedRequest(
    `/api/admin/clients?${query}`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isAdminClient) ||
    !isRecord(payload.pagination) ||
    payload.pagination.page !== page ||
    payload.pagination.limit !== limit
  ) {
    throw new ApiClientError('El servidor devolvió una respuesta de clientes no válida.')
  }

  return payload.data
}

export async function createAdminClient(
  input: { name: string; cuit: string | null; email: string | null; phone: string | null },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest('/api/admin/clients', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  if (!isRecord(payload) || !isAdminClient(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de cliente no válida.')
  }

  return payload.data
}

export async function updateAdminClient(
  id: string,
  input: Partial<Pick<AdminClient, 'name' | 'cuit' | 'email' | 'phone'>>,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(`/api/admin/clients/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  if (!isRecord(payload) || !isAdminClient(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de cliente no válida.')
  }

  return payload.data
}

export async function getClientTaxObligations(clientId: string, onUnauthorized: () => void) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminTaxObligation)) {
    throw new ApiClientError('El servidor devolvió una respuesta de obligaciones no válida.')
  }

  return payload.data
}

export async function createClientTaxObligations(
  clientId: string,
  obligations: Array<{ name: string; frequency: 'monthly' | 'annual'; fiscalYearEndMonth: number | null }>,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ obligations }),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminTaxObligationDefinition)) {
    throw new ApiClientError('El servidor devolvió una respuesta de obligaciones no válida.')
  }

  return payload.data
}

export async function updateArcaObligationMapping(
  clientId: string,
  obligationId: string,
  input: {
    taxIdentifier: string
    taxName: string
    regime: string | null
    sourceUrl: string
    requiresCuitEnding: boolean
  },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/${encodeURIComponent(obligationId)}/arca-mapping`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isAdminTaxObligationDefinition(payload.data)) {
    throw new ApiClientError('El servidor devolvió una clasificación ARCA no válida.')
  }
  return payload.data
}

export async function createTestFixtureTaxDueDateSuggestion(
  clientId: string,
  obligationId: string,
  input: {
    frequency: 'monthly' | 'annual'
    fiscalYear: number
    fiscalMonth: number | null
    suggestedDueDate: string
    fixtureLabel: string
  },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/${encodeURIComponent(obligationId)}/arca-suggestions/test-fixtures`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )
  if (!isRecord(payload) || !isTaxDueDateSuggestion(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de fixture ARCA no válida.')
  }
  return payload.data
}

export async function createOfficialTaxDueDateSuggestion(
  clientId: string,
  obligationId: string,
  input: {
    frequency: 'monthly' | 'annual'
    fiscalYear: number
    fiscalMonth: number | null
    suggestedDueDate: string
    sourceUrl: string
    consultedAt: string
    sourceRecordKey: string
    sourceTaxIdentifier: string
    sourceTaxName: string
    sourceDescription: string
    sourceData: {
      originalText: string
      queriedTax: string
      period: string
      dueDate: string
      cuitEnding: number | null
    }
    cuitEnding: number | null
  },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/${encodeURIComponent(obligationId)}/arca-suggestions`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )
  if (!isRecord(payload) || !isTaxDueDateSuggestion(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de sugerencia ARCA no válida.')
  }
  return payload.data
}

export async function createTaxObligationPeriod(
  clientId: string,
  obligationId: string,
  input: {
    period: string
    dueDate: string | null
    presentedOn: string | null
    status: AdminTaxObligationPeriodStatus
    observations: string
  },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/${encodeURIComponent(obligationId)}/periods`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isAdminTaxObligationPeriod(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de período no válida.')
  }

  return payload.data
}

export async function updateTaxObligationPeriod(
  clientId: string,
  periodId: string,
  input: Partial<Pick<AdminTaxObligationPeriod, 'period' | 'dueDate' | 'presentedOn' | 'status' | 'observations'>>,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/periods/${encodeURIComponent(periodId)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isAdminTaxObligationPeriod(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de período no válida.')
  }

  return payload.data
}

export async function getTaxObligationPeriodHistory(
  clientId: string,
  periodId: string,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/clients/${encodeURIComponent(clientId)}/tax-obligations/periods/${encodeURIComponent(periodId)}/history`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminTaxObligationHistory)) {
    throw new ApiClientError('El servidor devolvió una respuesta de historial no válida.')
  }

  return payload.data
}

export async function getTaxDueDateSuggestions(
  filters: { status?: AdminTaxDueDateSuggestionStatus; includeTestFixtures?: boolean },
  onUnauthorized: () => void,
) {
  const query = new URLSearchParams()
  if (filters.status) query.set('status', filters.status)
  if (filters.includeTestFixtures) query.set('includeTestFixtures', 'true')
  const queryString = query.toString()
  const suffix = queryString ? `?${queryString}` : ''
  const payload = await authorizedRequest(
    `/api/admin/tax-due-date-suggestions${suffix}`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isTaxDueDateSuggestion)) {
    throw new ApiClientError('El servidor devolvió una respuesta de sugerencias ARCA no válida.')
  }

  return payload.data
}

export async function getTaxDueDateSuggestion(
  suggestionId: string,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/tax-due-date-suggestions/${encodeURIComponent(suggestionId)}`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isTaxDueDateSuggestion(payload.data)) {
    throw new ApiClientError('El servidor devolvió una sugerencia ARCA no válida.')
  }

  return payload.data
}

export async function getTaxDueDateSuggestionEvents(
  suggestionId: string,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/tax-due-date-suggestions/${encodeURIComponent(suggestionId)}/history`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isTaxDueDateSuggestionEvent)) {
    throw new ApiClientError('El servidor devolvió un historial de sugerencias no válido.')
  }

  return payload.data
}

export async function confirmTaxDueDateSuggestion(
  suggestionId: string,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/tax-due-date-suggestions/${encodeURIComponent(suggestionId)}/confirm`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({}),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isTaxDueDateSuggestion(payload.data)) {
    throw new ApiClientError('El servidor devolvió una sugerencia ARCA no válida.')
  }

  return payload.data
}

export async function rejectTaxDueDateSuggestion(
  suggestionId: string,
  reviewNotes: string,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/tax-due-date-suggestions/${encodeURIComponent(suggestionId)}/reject`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ reviewNotes }),
    },
    onUnauthorized,
  )

  if (!isRecord(payload) || !isTaxDueDateSuggestion(payload.data)) {
    throw new ApiClientError('El servidor devolvió una sugerencia ARCA no válida.')
  }

  return payload.data
}

export async function createAdminService(
  input: { name: string; description: string },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest('/api/admin/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  return readServiceResponse(payload)
}

export async function updateAdminService(
  id: string,
  input: { name?: string; description?: string },
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(`/api/admin/services/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  return readServiceResponse(payload)
}

export async function setAdminServiceActive(
  id: string,
  active: boolean,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/services/${encodeURIComponent(id)}/active`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify({ active }),
    },
    onUnauthorized,
  )

  return readServiceResponse(payload)
}

export async function getCalendarEvents(
  from: string,
  to: string,
  onUnauthorized: () => void,
) {
  const query = new URLSearchParams({ from, to })

  const payload = await authorizedRequest(
    `/api/admin/calendar/events?${query.toString()}`,
    { method: 'GET' },
    onUnauthorized,
  )

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isCalendarFeedItem)
  ) {
    throw new ApiClientError('El servidor devolvió una respuesta de agenda no válida.')
  }

  return payload.data
}

export async function getCalendarClientOptions(onUnauthorized: () => void) {
  const payload = await authorizedRequest(
    '/api/admin/calendar/clients',
    { method: 'GET' },
    onUnauthorized,
  )

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.data) ||
    !payload.data.every(isCalendarClientOption)
  ) {
    throw new ApiClientError('El servidor devolvió una respuesta de clientes no válida.')
  }

  return payload.data
}

export async function createCalendarEvent(
  input: CalendarEventDraft,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest('/api/admin/calendar/events', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  return readCalendarEventResponse(payload)
}

export async function updateCalendarEvent(
  id: string,
  input: Partial<CalendarEventDraft>,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(
    `/api/admin/calendar/events/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
      body: JSON.stringify(input),
    },
    onUnauthorized,
  )

  return readCalendarEventResponse(payload)
}

export async function deleteCalendarEvent(id: string, onUnauthorized: () => void) {
  await authorizedRequest(
    `/api/admin/calendar/events/${encodeURIComponent(id)}`,
    { method: 'DELETE', headers: { [CSRF_HEADER]: '1' } },
    onUnauthorized,
  )
}

export async function getAdminNotifications(onUnauthorized: () => void) {
  const payload = await authorizedRequest(
    '/api/admin/calendar/notifications',
    { method: 'GET' },
    onUnauthorized,
  )

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminNotification)) {
    throw new ApiClientError('El servidor devolvió una respuesta de notificaciones no válida.')
  }

  return payload.data
}

export async function refreshAdminNotifications(onUnauthorized: () => void) {
  const payload = await authorizedRequest('/api/admin/calendar/notifications/refresh', {
    method: 'POST',
    headers: { [CSRF_HEADER]: '1' },
  }, onUnauthorized)

  if (!isRecord(payload) || !Array.isArray(payload.data) || !payload.data.every(isAdminNotification)) {
    throw new ApiClientError('El servidor devolvió una respuesta de notificaciones no válida.')
  }

  return payload.data
}

export async function markAdminNotificationRead(id: string, onUnauthorized: () => void) {
  const payload = await authorizedRequest(
    `/api/admin/calendar/notifications/${encodeURIComponent(id)}/read`,
    {
      method: 'PATCH',
      headers: { [CSRF_HEADER]: '1' },
    },
    onUnauthorized,
  )

  if (
    !isRecord(payload) ||
    !isRecord(payload.data) ||
    payload.data.id !== id ||
    typeof payload.data.readAt !== 'string'
  ) {
    throw new ApiClientError('El servidor devolvió una respuesta de notificación no válida.')
  }
}

export async function getExtendedAdminResource(
  path: string,
  onUnauthorized: () => void,
): Promise<{ data: unknown[]; pagination?: { page: number; limit: number } }> {
  const payload = await authorizedRequest(`/api/admin/${path}`, { method: 'GET' }, onUnauthorized)

  if (!isRecord(payload) || (!Array.isArray(payload.data) && !isRecord(payload.data))) {
    throw new ApiClientError('El servidor devolvió una respuesta no válida.')
  }

  return {
    data: Array.isArray(payload.data) ? payload.data : [payload.data],
  }
}

export async function createExtendedAdminResource(
  path: string,
  input: Record<string, unknown>,
  onUnauthorized: () => void,
  method: 'POST' | 'PUT' = 'POST',
) {
  const payload = await authorizedRequest(`/api/admin/${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  if (!isRecord(payload) || !('data' in payload)) {
    throw new ApiClientError('El servidor no confirmó el registro.')
  }

  return payload.data
}

export async function updateExtendedAdminResource(
  path: string,
  id: string,
  input: Record<string, unknown>,
  onUnauthorized: () => void,
) {
  const payload = await authorizedRequest(`/api/admin/${path}/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', [CSRF_HEADER]: '1' },
    body: JSON.stringify(input),
  }, onUnauthorized)

  if (!isRecord(payload) || !('data' in payload)) {
    throw new ApiClientError('El servidor no confirmó la modificación.')
  }

  return payload.data
}

export async function deleteExtendedAdminResource(
  path: string,
  onUnauthorized: () => void,
) {
  await authorizedRequest(`/api/admin/${path}`, {
    method: 'DELETE',
    headers: { [CSRF_HEADER]: '1' },
  }, onUnauthorized)
}

async function fetchAdminInquiries(url: string, onUnauthorized: () => void) {
  const payload = await authorizedRequest(url, { method: 'GET' }, onUnauthorized)

  if (!isAdminInquiriesResponse(payload)) {
    throw new ApiClientError('El servidor devolvió una respuesta de consultas no válida.')
  }

  return payload
}

async function authorizedRequest(url: string, init: RequestInit, onUnauthorized: () => void) {
  return requestJson(url, init, onUnauthorized)
}

async function requestJson(url: string, init: RequestInit, onUnauthorized?: () => void) {
  let response: Response

  try {
    response = await fetch(url, {
      ...init,
      credentials: 'include',
      headers: {
        Accept: 'application/json',
        ...init.headers,
      },
    })
  } catch {
    throw new ApiClientError('No se pudo conectar con el servidor. Verificá que el backend esté iniciado e intentá nuevamente.')
  }

  const payload: unknown = await response.json().catch(() => null)

  if (response.status === 401) {
    onUnauthorized?.()
    const apiError = readApiError(payload)

    throw new ApiClientError(
      apiError?.message ?? 'Tu sesión venció. Volvé a iniciar sesión.',
      response.status,
      apiError?.code,
    )
  }

  if (!response.ok) {
    const apiError = readApiError(payload)

    throw new ApiClientError(
      apiError?.message ?? 'No se pudo completar la solicitud. Intentá nuevamente.',
      response.status,
      apiError?.code,
    )
  }

  return payload
}

function readServiceResponse(payload: unknown) {
  if (!isRecord(payload) || !isAdminService(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de servicio no válida.')
  }

  return payload.data
}

function readCalendarEventResponse(payload: unknown) {
  if (!isRecord(payload) || !isCalendarEvent(payload.data)) {
    throw new ApiClientError('El servidor devolvió una respuesta de evento no válida.')
  }

  return payload.data
}

function isCalendarFeedItem(value: unknown): value is AdminCalendarFeedItem {
  if (!isRecord(value)) return false

  if (value.source === 'tax_obligation') {
    return value.readOnly === true &&
      typeof value.id === 'string' &&
      typeof value.title === 'string' &&
      typeof value.description === 'string' &&
      isCalendarEventType(value.eventType) &&
      typeof value.startsAt === 'string' &&
      (typeof value.endsAt === 'string' || value.endsAt === null) &&
      typeof value.allDay === 'boolean' &&
      isCalendarEventStatus(value.status) &&
      (typeof value.clientId === 'string' || value.clientId === null) &&
      (typeof value.clientName === 'string' || value.clientName === null) &&
      isCalendarReminderType(value.reminderType) &&
      (typeof value.customReminderAt === 'string' || value.customReminderAt === null) &&
      (typeof value.taxType === 'string' || value.taxType === null) &&
      (typeof value.taxAgency === 'string' || value.taxAgency === null) &&
      (typeof value.taxPeriod === 'string' || value.taxPeriod === null)
  }

  return isCalendarEvent(value)
}

function isCalendarEvent(value: unknown): value is AdminCalendarEvent {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.title === 'string' &&
    typeof value.description === 'string' &&
    isCalendarEventType(value.eventType) &&
    typeof value.startsAt === 'string' &&
    (typeof value.endsAt === 'string' || value.endsAt === null) &&
    typeof value.allDay === 'boolean' &&
    isCalendarEventStatus(value.status) &&
    (typeof value.clientId === 'string' || value.clientId === null) &&
    (typeof value.clientName === 'string' || value.clientName === null) &&
    isCalendarReminderType(value.reminderType) &&
    (typeof value.customReminderAt === 'string' || value.customReminderAt === null) &&
    (typeof value.taxType === 'string' || value.taxType === null) &&
    (typeof value.taxAgency === 'string' || value.taxAgency === null) &&
    (typeof value.taxPeriod === 'string' || value.taxPeriod === null) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
}

function isAdminClient(value: unknown): value is AdminClient {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    (typeof value.email === 'string' || value.email === null) &&
    (typeof value.phone === 'string' || value.phone === null) &&
    (typeof value.cuit === 'string' || value.cuit === null) &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

function isAdminTaxObligationDefinition(value: unknown): value is Omit<AdminTaxObligation, 'periods'> {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.clientId === 'string' &&
    typeof value.name === 'string' &&
    isTaxObligationFrequency(value.frequency) &&
    (typeof value.fiscalYearEndMonth === 'number' || value.fiscalYearEndMonth === null) &&
    (typeof value.arcaTaxIdentifier === 'string' || value.arcaTaxIdentifier === null) &&
    (typeof value.arcaTaxName === 'string' || value.arcaTaxName === null) &&
    (typeof value.arcaRegime === 'string' || value.arcaRegime === null) &&
    (typeof value.arcaSourceUrl === 'string' || value.arcaSourceUrl === null) &&
    (typeof value.arcaRequiresCuitEnding === 'boolean' || value.arcaRequiresCuitEnding === null) &&
    (typeof value.arcaMappedBy === 'string' || value.arcaMappedBy === null) &&
    (typeof value.arcaMappedAt === 'string' || value.arcaMappedAt === null) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
}

function isAdminTaxObligation(value: unknown): value is AdminTaxObligation {
  return isAdminTaxObligationDefinition(value) &&
    'periods' in value &&
    Array.isArray(value.periods) &&
    value.periods.every(isAdminTaxObligationPeriod)
}

function isAdminTaxObligationPeriod(value: unknown): value is AdminTaxObligationPeriod {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.clientId === 'string' &&
    typeof value.obligationId === 'string' &&
    typeof value.obligationName === 'string' &&
    isTaxObligationFrequency(value.frequency) &&
    typeof value.period === 'string' &&
    (typeof value.dueDate === 'string' || value.dueDate === null) &&
    (typeof value.presentedOn === 'string' || value.presentedOn === null) &&
    isTaxObligationPeriodStatus(value.status) &&
    typeof value.observations === 'string' &&
    typeof value.isTestFixture === 'boolean' &&
    typeof value.createdBy === 'string' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
}

function isAdminTaxObligationHistory(value: unknown): value is AdminTaxObligationHistory {
  if (!isRecord(value) || !isTaxPeriodSnapshot(value.previousValues) || !isTaxPeriodSnapshot(value.newValues)) {
    return false
  }

  return typeof value.id === 'string' &&
    typeof value.periodId === 'string' &&
    typeof value.changedBy === 'string' &&
    typeof value.changedByEmail === 'string' &&
    typeof value.changedAt === 'string'
}

function isTaxPeriodSnapshot(value: unknown): value is AdminTaxObligationHistory['previousValues'] {
  if (!isRecord(value)) return false

  return typeof value.period === 'string' &&
    (typeof value.dueDate === 'string' || value.dueDate === null) &&
    (typeof value.presentedOn === 'string' || value.presentedOn === null) &&
    isTaxObligationPeriodStatus(value.status) &&
    typeof value.observations === 'string'
}

function isTaxObligationFrequency(value: unknown): value is AdminTaxObligation['frequency'] {
  return value === 'monthly' || value === 'annual'
}

function isTaxObligationPeriodStatus(value: unknown): value is AdminTaxObligationPeriodStatus {
  return value === 'pending' || value === 'in_progress' || value === 'presented'
}

function isTaxDueDateSuggestionStatus(value: unknown): value is AdminTaxDueDateSuggestionStatus {
  return value === 'pending' || value === 'confirmed' || value === 'rejected' || value === 'superseded'
}

function isTaxDueDateSuggestion(value: unknown): value is AdminTaxDueDateSuggestion {
  if (!isRecord(value) || !isRecord(value.sourceData)) return false

  return typeof value.id === 'string' &&
    typeof value.clientId === 'string' &&
    typeof value.clientName === 'string' &&
    typeof value.obligationId === 'string' &&
    typeof value.obligationName === 'string' &&
    isTaxObligationFrequency(value.frequency) &&
    Number.isInteger(value.fiscalYear) &&
    (Number.isInteger(value.fiscalMonth) || value.fiscalMonth === null) &&
    typeof value.suggestedDueDate === 'string' &&
    (value.source === 'arca_official' || value.source === 'test_fixture') &&
    typeof value.sourceUrl === 'string' &&
    (typeof value.sourceRecordKey === 'string' || value.sourceRecordKey === null) &&
    (typeof value.sourceTaxIdentifier === 'string' || value.sourceTaxIdentifier === null) &&
    (typeof value.sourceTaxName === 'string' || value.sourceTaxName === null) &&
    (typeof value.sourceDescription === 'string' || value.sourceDescription === null) &&
    (Number.isInteger(value.cuitEnding) || value.cuitEnding === null) &&
    typeof value.consultedAt === 'string' &&
    isTaxDueDateSuggestionStatus(value.status) &&
    (typeof value.reviewedBy === 'string' || value.reviewedBy === null) &&
    (typeof value.reviewedAt === 'string' || value.reviewedAt === null) &&
    typeof value.reviewNotes === 'string' &&
    (typeof value.confirmedPeriodId === 'string' || value.confirmedPeriodId === null) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
}

function isTaxDueDateSuggestionEvent(value: unknown): value is AdminTaxDueDateSuggestionEvent {
  if (!isRecord(value) || !isRecord(value.metadata)) return false

  return typeof value.id === 'string' &&
    typeof value.suggestionId === 'string' &&
    typeof value.clientId === 'string' &&
    (value.eventType === 'created' ||
      value.eventType === 'confirmed' ||
      value.eventType === 'rejected' ||
      value.eventType === 'superseded' ||
      value.eventType === 'reopened' ||
      value.eventType === 'source_updated') &&
    (value.actorType === 'admin' || value.actorType === 'system') &&
    (typeof value.actorAdminId === 'string' || value.actorAdminId === null) &&
    (typeof value.actorAdminEmail === 'string' || value.actorAdminEmail === null) &&
    typeof value.occurredAt === 'string' &&
    (isTaxDueDateSuggestionStatus(value.previousStatus) || value.previousStatus === null) &&
    isTaxDueDateSuggestionStatus(value.newStatus) &&
    (typeof value.relatedSuggestionId === 'string' || value.relatedSuggestionId === null) &&
    (typeof value.periodId === 'string' || value.periodId === null)
}

function isAdminNotification(value: unknown): value is AdminNotification {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.eventId === 'string' &&
    typeof value.eventTitle === 'string' &&
    isCalendarEventType(value.eventType) &&
    typeof value.startsAt === 'string' &&
    typeof value.reminderAt === 'string' &&
    typeof value.createdAt === 'string'
}

function isCalendarClientOption(value: unknown): value is AdminCalendarClientOption {
  return isRecord(value) && typeof value.id === 'string' && typeof value.name === 'string'
}

function isCalendarEventType(value: unknown): value is AdminCalendarEvent['eventType'] {
  return value === 'appointment' || value === 'task' || value === 'deadline'
}

function isCalendarEventStatus(value: unknown): value is AdminCalendarEvent['status'] {
  return value === 'pending' || value === 'completed' || value === 'cancelled'
}

function isCalendarReminderType(value: unknown): value is AdminCalendarEvent['reminderType'] {
  return value === 'none' || value === '24h' || value === '1h' || value === 'custom'
}

function readApiError(payload: unknown): ApiErrorResponse['error'] | null {
  if (!isRecord(payload) || !('error' in payload) || !isRecord(payload.error)) return null

  return {
    code: typeof payload.error.code === 'string' ? payload.error.code : undefined,
    message: typeof payload.error.message === 'string' ? payload.error.message : undefined,
  }
}

function isAdminSessionResponse(payload: unknown): payload is { data: AdminSession } {
  if (!isRecord(payload) || !isRecord(payload.data) || !isRecord(payload.data.admin)) return false

  const { admin, expiresIn } = payload.data

  return typeof admin.id === 'string' &&
    (typeof admin.name === 'string' || admin.name === null) &&
    typeof admin.email === 'string' &&
    typeof expiresIn === 'number' &&
    Number.isFinite(expiresIn) &&
    expiresIn > 0
}

function isAdminInquiriesResponse(payload: unknown): payload is AdminInquiriesResponse {
  if (!isRecord(payload) || !Array.isArray(payload.data) || !isRecord(payload.pagination)) return false

  return Number.isInteger(payload.pagination.page) &&
    Number.isInteger(payload.pagination.limit) &&
    payload.data.every(isAdminInquiry)
}

function isAdminInquiry(value: unknown): value is AdminInquiry {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.subject === 'string' &&
    typeof value.message === 'string' &&
    isInquiryStatus(value.status) &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string' &&
    typeof value.client_id === 'string' &&
    typeof value.client_name === 'string' &&
    typeof value.client_email === 'string' &&
    typeof value.client_phone === 'string' &&
    (typeof value.service_id === 'string' || value.service_id === null) &&
    (typeof value.service_name === 'string' || value.service_name === null)
}

function isStatusUpdateResponse(payload: unknown): payload is {
  data: { id: string; status: InquiryStatus; updated_at: string }
} {
  if (!isRecord(payload) || !isRecord(payload.data)) return false

  return typeof payload.data.id === 'string' &&
    isInquiryStatus(payload.data.status) &&
    typeof payload.data.updated_at === 'string'
}

function isAdminService(value: unknown): value is AdminService {
  if (!isRecord(value)) return false

  return typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.description === 'string' &&
    typeof value.active === 'boolean' &&
    typeof value.created_at === 'string' &&
    typeof value.updated_at === 'string'
}

function isInquiryStatus(value: unknown): value is InquiryStatus {
  return value === 'pending' || value === 'in_progress' || value === 'responded' || value === 'closed'
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}
