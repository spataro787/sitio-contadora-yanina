
import {
  createCalendarEvent as insertCalendarEvent,
  deleteCalendarEvent as deleteCalendarEventRecord,
  findCalendarEvent,
  listCalendarClientOptions,
  listCalendarEvents as selectCalendarEvents,
  listDueAdminNotifications,
  markAdminNotificationRead,
  refreshDueAdminNotifications,
  updateCalendarEvent as updateCalendarEventRecord,
} from '../repositories/adminCalendarRepository.js'
import {
  listAllTaxObligationDueDates,
} from '../repositories/adminTaxObligationsRepository.js'
import {
  createCalendarEventSchema,
  normalizeCalendarEventInput,
  type CalendarEventPatch,
} from '../schemas/adminCalendarSchemas.js'

export async function getCalendarEvents(from: string, to: string) {
  const [calendarEvents, taxDueDates] = await Promise.all([
    selectCalendarEvents(from, to),
    listAllTaxObligationDueDates(from, to),
  ])

  const taxEvents = taxDueDates.map((item) => {
    const startsAt = `${item.dueDate}T12:00:00.000Z`

    return {
      id: `tax-due-${item.id}`,
      title: `${item.obligationName} — ${item.clientName}`,
      description: [
        `CUIT: ${item.cuit}`,
        `Período: ${item.period}`,
        `Estado: ${item.status}`,
        item.observations ? `Observaciones: ${item.observations}` : null,
      ].filter(Boolean).join('\n'),
      eventType: 'deadline' as const,
      startsAt,
      endsAt: null,
      allDay: true,
      status: item.status === 'presented' ? 'completed' as const : 'pending' as const,
      clientId: item.clientId,
      clientName: item.clientName,
      reminderType: 'none' as const,
      customReminderAt: null,
      taxType: item.obligationName,
      taxAgency: null,
      taxPeriod: item.period,
      readOnly: true,
      source: 'tax_obligation' as const,
    }
  })

  return [...calendarEvents, ...taxEvents]
}

export async function createCalendarEvent(
  input: ReturnType<typeof normalizeCalendarEventInput>,
  adminUserId: string,
) {
  return insertCalendarEvent(input, adminUserId)
}

export async function editCalendarEvent(id: string, patch: CalendarEventPatch) {
  const current = await findCalendarEvent(id)
  if (!current) return null

  const merged = createCalendarEventSchema.parse({
    title: patch.title ?? current.title,
    description: patch.description ?? current.description,
    eventType: patch.eventType ?? current.eventType,
    startsAt: toIsoString(current.startsAt, patch.startsAt),
    endsAt: patch.endsAt === undefined
      ? current.endsAt === null ? null : toIsoString(current.endsAt)
      : patch.endsAt,
    allDay: patch.allDay ?? current.allDay,
    status: patch.status ?? current.status,
    clientId: patch.clientId === undefined ? current.clientId : patch.clientId,
    reminderType: patch.reminderType ?? current.reminderType,
    customReminderAt: patch.customReminderAt === undefined
      ? current.customReminderAt === null ? null : toIsoString(current.customReminderAt)
      : patch.customReminderAt,
    taxType: patch.taxType === undefined ? current.taxType : patch.taxType,
    taxAgency: patch.taxAgency === undefined ? current.taxAgency : patch.taxAgency,
    taxPeriod: patch.taxPeriod === undefined ? current.taxPeriod : patch.taxPeriod,
  })

  return updateCalendarEventRecord(id, normalizeCalendarEventInput(merged))
}

export async function removeCalendarEvent(id: string) {
  return deleteCalendarEventRecord(id)
}

export async function getCalendarClientOptions() {
  return listCalendarClientOptions()
}

export async function getAdminNotifications(adminUserId: string) {
  return listDueAdminNotifications(adminUserId)
}

export async function refreshAdminNotifications(adminUserId: string) {
  return refreshDueAdminNotifications(adminUserId)
}

export async function readAdminNotification(id: string, adminUserId: string) {
  return markAdminNotificationRead(id, adminUserId)
}

function toIsoString(value: Date | string, override?: string) {
  if (override !== undefined) return override
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}
