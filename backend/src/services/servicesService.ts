import {
  createService as insertService,
  listServices,
  updateService as updateServiceRecord,
  updateServiceActive as updateServiceActiveRecord,
} from '../repositories/servicesRepository.js'
import { ApiError } from '../utils/apiError.js'

export async function getServices() {
  return listServices()
}

export async function addService(input: { name: string; description: string }) {
  try {
    return await insertService(input)
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'Ya existe un servicio con ese nombre.', 'SERVICE_NAME_CONFLICT')
    }
    throw error
  }
}

export async function editService(id: string, input: { name?: string; description?: string }) {
  try {
    const service = await updateServiceRecord(id, input)
    if (!service) throw new ApiError(404, 'No se encontró el servicio.', 'SERVICE_NOT_FOUND')
    return service
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new ApiError(409, 'Ya existe un servicio con ese nombre.', 'SERVICE_NAME_CONFLICT')
    }
    throw error
  }
}

export async function setServiceActive(id: string, active: boolean) {
  const service = await updateServiceActiveRecord(id, active)
  if (!service) throw new ApiError(404, 'No se encontró el servicio.', 'SERVICE_NOT_FOUND')
  return service
}

function isUniqueViolation(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === '23505'
}
