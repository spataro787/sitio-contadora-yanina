import { describe, expect, it } from 'vitest'
import {
  calendarEventRangeSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
} from '../../src/schemas/adminCalendarSchemas.js'

const validEvent = {
  title: 'Reunión de seguimiento',
  eventType: 'appointment' as const,
  startsAt: '2099-04-04T12:00:00-03:00',
  endsAt: '2099-04-04T13:00:00-03:00',
  allDay: false,
}

describe('admin calendar schemas', () => {
  it('accepts a valid event and applies safe optional-field defaults', () => {
    const result = createCalendarEventSchema.parse(validEvent)

    expect(result).toMatchObject({
      ...validEvent,
      description: '',
      status: 'pending',
      clientId: null,
      reminderType: 'none',
      customReminderAt: null,
    })
  })

  it('rejects unknown fields in event creation and editing', () => {
    expect(createCalendarEventSchema.safeParse({ ...validEvent, privateNote: 'unexpected' }).success).toBe(false)
    expect(updateCalendarEventSchema.safeParse({ title: 'Actualizado', extra: true }).success).toBe(false)
  })

  it('accepts optional tax details for deadlines only', () => {
    const deadline = createCalendarEventSchema.safeParse({
      ...validEvent,
      eventType: 'deadline',
      taxType: 'IVA',
      taxAgency: 'ARCA',
      taxPeriod: '2026-10',
    })
    expect(deadline.success).toBe(true)

    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      taxType: 'IVA',
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      eventType: 'deadline',
      taxAgency: '   ',
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      eventType: 'deadline',
      taxPeriod: 'x'.repeat(41),
    }).success).toBe(false)
  })

  it('requires a valid time interval and Argentina midnight boundaries for all-day events', () => {
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      endsAt: '2099-04-04T11:00:00-03:00',
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      allDay: true,
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      startsAt: '2099-04-04T00:00:00-03:00',
      endsAt: '2099-04-05T00:00:00-03:00',
      allDay: true,
    }).success).toBe(true)
  })

  it('requires a custom reminder before the event and rejects unrelated reminder timestamps', () => {
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      reminderType: 'custom',
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      reminderType: 'custom',
      customReminderAt: '2099-04-04T12:00:00-03:00',
    }).success).toBe(false)
    expect(createCalendarEventSchema.safeParse({
      ...validEvent,
      customReminderAt: '2099-04-04T12:30:00-03:00',
    }).success).toBe(false)
  })

  it('validates strictly ordered calendar query ranges up to 62 days', () => {
    expect(calendarEventRangeSchema.safeParse({
      from: '2099-04-01T00:00:00-03:00',
      to: '2099-05-01T00:00:00-03:00',
    }).success).toBe(true)
    expect(calendarEventRangeSchema.safeParse({
      from: '2099-04-01T00:00:00-03:00',
      to: '2099-04-01T00:00:00-03:00',
    }).success).toBe(false)
    expect(calendarEventRangeSchema.safeParse({
      from: '2099-01-01T00:00:00-03:00',
      to: '2099-04-01T00:00:00-03:00',
    }).success).toBe(false)
  })

  it('rejects empty patches and accepts a non-empty event patch', () => {
    expect(updateCalendarEventSchema.safeParse({}).success).toBe(false)
    expect(updateCalendarEventSchema.safeParse({ status: 'completed' }).success).toBe(true)
  })
})
