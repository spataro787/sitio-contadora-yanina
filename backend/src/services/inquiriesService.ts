import { createInquiry, createInquiryNote, listInquiries, updateInquiryStatus } from '../repositories/inquiriesRepository.js'
import { isActiveService } from '../repositories/servicesRepository.js'
import { ApiError } from '../utils/apiError.js'

export type InquiryStatus = 'pending' | 'in_progress' | 'responded' | 'closed'

export async function submitInquiry(input: {
  name: string
  email: string
  phone: string
  subject: string
  message: string
  serviceId?: string | undefined
}) {
  if (input.serviceId && !(await isActiveService(input.serviceId))) {
    throw new ApiError(400, 'El servicio indicado no existe o no está disponible.', 'INVALID_SERVICE')
  }

  return createInquiry({
    name: input.name,
    email: input.email,
    phone: input.phone,
    ...(input.serviceId ? { serviceId: input.serviceId } : {}),
    subject: input.subject,
    message: input.message,
  })
}

export async function getInquiries(input: {
  limit: number
  offset: number
  status?: InquiryStatus | undefined
}) {
  return listInquiries(input)
}

export async function changeInquiryStatus(id: string, status: InquiryStatus) {
  const inquiry = await updateInquiryStatus(id, status)
  if (!inquiry) throw new ApiError(404, 'No se encontró la consulta.', 'INQUIRY_NOT_FOUND')
  return inquiry
}

export async function addInquiryNote(input: {
  inquiryId: string
  adminUserId: string
  note: string
}) {
  try {
    return await createInquiryNote(input)
  } catch (error) {
    if (isForeignKeyViolation(error)) {
      throw new ApiError(404, 'No se encontró la consulta.', 'INQUIRY_NOT_FOUND')
    }
    throw error
  }
}

function isForeignKeyViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23503'
}
