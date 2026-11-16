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
    if (inFlightInquiryRequests.get(url) === request) inFlightInquiryRequests.delete(url)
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
      headers: { 'Content-Type': 'application/json' },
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

async function fetchAdminInquiries(url: string, onUnauthorized: () => void) {
  const payload = await authorizedRequest(url, { method: 'GET' }, onUnauthorized)
  if (!isAdminInquiriesResponse(payload)) {
    throw new ApiClientError('El servidor devolvió una respuesta de consultas no válida.')
  }
  return payload
}

async function authorizedRequest(url: string, init: RequestInit, onUnauthorized: () => void) {
  const payload = await requestJson(url, init, onUnauthorized)
  return payload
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
