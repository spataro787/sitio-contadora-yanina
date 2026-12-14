import type { Request, RequestHandler } from 'express'
import {
  calendarEventIdSchema,
  calendarEventRangeSchema,
  createCalendarEventSchema,
  normalizeCalendarEventInput,
  notificationIdSchema,
  updateCalendarEventSchema,
} from '../schemas/adminCalendarSchemas.js'
import {
  createCalendarEvent,
  editCalendarEvent,
  getAdminNotifications as loadAdminNotifications,
  getCalendarClientOptions,
  getCalendarEvents,
  refreshAdminNotifications as refreshAdminNotificationRecords,
  readAdminNotification,
  removeCalendarEvent,
} from '../services/adminCalendarService.js'
import { ApiError } from '../utils/apiError.js'
import { parseInput } from '../utils/validate.js'

function getAdminUserId(request: Request) {
  const adminUserId = request.adminUser?.id
  if (!adminUserId) throw new ApiError(401, 'Se requiere autenticación.', 'UNAUTHENTICATED')
  return adminUserId
}

export const getAdminCalendarEvents: RequestHandler = async (request, response) => {
  const { from, to } = parseInput(calendarEventRangeSchema, request.query)
  const events = await getCalendarEvents(from, to)
  response.status(200).json({ data: events })
}

export const postAdminCalendarEvent: RequestHandler = async (request, response) => {
  const input = parseInput(createCalendarEventSchema, request.body)
  const event = await createCalendarEvent(
    normalizeCalendarEventInput(input),
    getAdminUserId(request),
  )
  response.status(201).json({ data: event })
}

export const patchAdminCalendarEvent: RequestHandler = async (request, response) => {
  const { id } = parseInput(calendarEventIdSchema, request.params)
  const patch = parseInput(updateCalendarEventSchema, request.body)
  const event = await editCalendarEvent(id, patch)
  if (!event) throw new ApiError(404, 'No se encontró el evento.', 'CALENDAR_EVENT_NOT_FOUND')
  response.status(200).json({ data: event })
}

export const deleteAdminCalendarEvent: RequestHandler = async (request, response) => {
  const { id } = parseInput(calendarEventIdSchema, request.params)
  const removed = await removeCalendarEvent(id)
  if (!removed) throw new ApiError(404, 'No se encontró el evento.', 'CALENDAR_EVENT_NOT_FOUND')
  response.status(204).end()
}

export const getAdminCalendarClients: RequestHandler = async (_request, response) => {
  const clients = await getCalendarClientOptions()
  response.status(200).json({ data: clients })
}

export const getAdminNotifications: RequestHandler = async (request, response) => {
  const notifications = await loadAdminNotifications(getAdminUserId(request))
  response.status(200).json({ data: notifications })
}

export const postRefreshAdminNotifications: RequestHandler = async (request, response) => {
  const notifications = await refreshAdminNotificationRecords(getAdminUserId(request))
  response.status(200).json({ data: notifications })
}

export const patchAdminNotificationRead: RequestHandler = async (request, response) => {
  const { id } = parseInput(notificationIdSchema, request.params)
  const notification = await readAdminNotification(id, getAdminUserId(request))
  if (!notification) throw new ApiError(404, 'No se encontró la notificación.', 'NOTIFICATION_NOT_FOUND')
  response.status(200).json({ data: notification })
}
