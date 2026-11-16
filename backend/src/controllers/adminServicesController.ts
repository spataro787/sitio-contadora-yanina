import type { RequestHandler } from 'express'
import {
  addService,
  editService,
  getServices,
  setServiceActive,
} from '../services/servicesService.js'
import {
  createServiceSchema,
  serviceIdSchema,
  updateServiceActiveSchema,
  updateServiceSchema,
} from '../schemas/serviceSchemas.js'
import { parseInput } from '../utils/validate.js'

export const getAdminServices: RequestHandler = async (_request, response) => {
  const services = await getServices()
  response.status(200).json({ data: services })
}

export const createAdminService: RequestHandler = async (request, response) => {
  const input = parseInput(createServiceSchema, request.body)
  const service = await addService(input)
  response.status(201).json({ data: service })
}

export const patchAdminService: RequestHandler = async (request, response) => {
  const { id } = parseInput(serviceIdSchema, request.params)
  const input = parseInput(updateServiceSchema, request.body)
  const service = await editService(id, {
    ...(input.name === undefined ? {} : { name: input.name }),
    ...(input.description === undefined ? {} : { description: input.description }),
  })
  response.status(200).json({ data: service })
}

export const patchAdminServiceActive: RequestHandler = async (request, response) => {
  const { id } = parseInput(serviceIdSchema, request.params)
  const { active } = parseInput(updateServiceActiveSchema, request.body)
  const service = await setServiceActive(id, active)
  response.status(200).json({ data: service })
}
