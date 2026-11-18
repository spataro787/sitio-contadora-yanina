import { z } from 'zod'

export const calendarEventTypeSchema = z.enum(['appointment', 'task', 'deadline'])
export const calendarEventStatusSchema = z.enum(['pending', 'completed', 'cancelled'])
export const calendarReminderTypeSchema = z.enum(['none', '24h', '1h', 'custom'])

const dateTimeSchema = z.string().datetime({ offset: true })
const optionalTaxField = (maxLength: number) => z.string().trim().min(1).max(maxLength).nullable()

const calendarEventShape = {
  title: z.string().trim().min(1).max(180),
  description: z.string().trim().max(5_000).optional(),
  eventType: calendarEventTypeSchema,
  startsAt: dateTimeSchema,
  endsAt: dateTimeSchema.nullable().optional(),
  allDay: z.boolean(),
  status: calendarEventStatusSchema,
  clientId: z.string().uuid().nullable().optional(),
  reminderType: calendarReminderTypeSchema,
  customReminderAt: dateTimeSchema.nullable().optional(),
  taxType: optionalTaxField(120).optional(),
  taxAgency: optionalTaxField(120).optional(),
  taxPeriod: optionalTaxField(40).optional(),
}

function validateCalendarEvent(
  value: Partial<CalendarEventInput>,
  context: z.RefinementCtx,
) {
  if (value.startsAt && value.endsAt) {
    if (Date.parse(value.endsAt) <= Date.parse(value.startsAt)) {
      context.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'La finalización debe ser posterior al inicio.',
      })
    }
  }

  if (value.allDay) {
    if (!value.endsAt) {
      context.addIssue({
        code: 'custom',
        path: ['endsAt'],
        message: 'Los eventos de día completo requieren una fecha de finalización.',
      })
    } else if (
      !isArgentinaLocalMidnight(value.startsAt) ||
      !isArgentinaLocalMidnight(value.endsAt)
    ) {
      context.addIssue({
        code: 'custom',
        path: ['allDay'],
        message: 'Los eventos de día completo deben comenzar y finalizar a medianoche de Argentina.',
      })
    }
  }

  if (value.reminderType === 'custom') {
    if (!value.customReminderAt) {
      context.addIssue({
        code: 'custom',
        path: ['customReminderAt'],
        message: 'Indicá cuándo debe recordarse el evento.',
      })
    } else if (value.startsAt && Date.parse(value.customReminderAt) >= Date.parse(value.startsAt)) {
      context.addIssue({
        code: 'custom',
        path: ['customReminderAt'],
        message: 'El recordatorio debe ser anterior al inicio del evento.',
      })
    }
  } else if (value.customReminderAt) {
    context.addIssue({
      code: 'custom',
      path: ['customReminderAt'],
      message: 'La fecha personalizada sólo corresponde a ese tipo de recordatorio.',
    })
  }

  if (
    value.eventType !== 'deadline' &&
    (value.taxType || value.taxAgency || value.taxPeriod)
  ) {
    context.addIssue({
      code: 'custom',
      path: ['eventType'],
      message: 'Los datos impositivos sólo corresponden a un vencimiento.',
    })
  }
}

type CalendarEventInput = {
  title: string
  description: string
  eventType: z.infer<typeof calendarEventTypeSchema>
  startsAt: string
  endsAt: string | null
  allDay: boolean
  status: z.infer<typeof calendarEventStatusSchema>
  clientId: string | null
  reminderType: z.infer<typeof calendarReminderTypeSchema>
  customReminderAt: string | null
  taxType: string | null
  taxAgency: string | null
  taxPeriod: string | null
}

export const createCalendarEventSchema = z.object({
  ...calendarEventShape,
  status: calendarEventStatusSchema.default('pending'),
  description: calendarEventShape.description.default(''),
  endsAt: calendarEventShape.endsAt.default(null),
  allDay: z.boolean().default(false),
  clientId: calendarEventShape.clientId.default(null),
  reminderType: calendarReminderTypeSchema.default('none'),
  customReminderAt: calendarEventShape.customReminderAt.default(null),
  taxType: calendarEventShape.taxType.default(null),
  taxAgency: calendarEventShape.taxAgency.default(null),
  taxPeriod: calendarEventShape.taxPeriod.default(null),
}).strict().superRefine(validateCalendarEvent)

export const updateCalendarEventSchema = z.object({
  title: calendarEventShape.title.optional(),
  description: calendarEventShape.description.optional(),
  eventType: calendarEventTypeSchema.optional(),
  startsAt: dateTimeSchema.optional(),
  endsAt: calendarEventShape.endsAt.optional(),
  allDay: z.boolean().optional(),
  status: calendarEventStatusSchema.optional(),
  clientId: calendarEventShape.clientId.optional(),
  reminderType: calendarReminderTypeSchema.optional(),
  customReminderAt: calendarEventShape.customReminderAt.optional(),
  taxType: calendarEventShape.taxType.optional(),
  taxAgency: calendarEventShape.taxAgency.optional(),
  taxPeriod: calendarEventShape.taxPeriod.optional(),
}).strict().refine((value) => Object.keys(value).length > 0, {
  message: 'Indicá al menos un campo para actualizar.',
})
export type CalendarEventPatch = z.infer<typeof updateCalendarEventSchema>

export const calendarEventIdSchema = z.object({ id: z.string().uuid() }).strict()

export const calendarEventRangeSchema = z.object({
  from: dateTimeSchema,
  to: dateTimeSchema,
}).strict().superRefine((value, context) => {
  const from = Date.parse(value.from)
  const to = Date.parse(value.to)
  const maxRange = 62 * 24 * 60 * 60 * 1000

  if (to <= from) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'El fin del rango debe ser posterior al inicio.' })
  } else if (to - from > maxRange) {
    context.addIssue({ code: 'custom', path: ['to'], message: 'El rango no puede superar 62 días.' })
  }
})

export const notificationIdSchema = z.object({ id: z.string().uuid() }).strict()

export function normalizeCalendarEventInput(
  value: z.infer<typeof createCalendarEventSchema>,
): CalendarEventInput {
  return {
    title: value.title,
    description: value.description,
    eventType: value.eventType,
    startsAt: value.startsAt,
    endsAt: value.endsAt,
    allDay: value.allDay,
    status: value.status,
    clientId: value.clientId,
    reminderType: value.reminderType,
    customReminderAt: value.customReminderAt,
    taxType: value.taxType,
    taxAgency: value.taxAgency,
    taxPeriod: value.taxPeriod,
  }
}

function isArgentinaLocalMidnight(value: string | undefined) {
  if (!value) return false

  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Argentina/Buenos_Aires',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(value))
  const time = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return time.hour === '00' && time.minute === '00' && time.second === '00'
}
