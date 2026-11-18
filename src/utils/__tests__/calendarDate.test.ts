import { describe, expect, it } from 'vitest'
import {
  addCalendarDays,
  argentinaLocalDateTimeToIso,
  formatArgentinaDateTimeInput,
  getVisibleCalendarDates,
} from '../calendarDate'

describe('Argentina calendar date helpers', () => {
  it('converts an Argentina wall-clock time to the correct UTC instant and back', () => {
    const instant = argentinaLocalDateTimeToIso('2026-03-16T09:30')

    expect(instant).toBe('2026-03-16T12:30:00.000Z')
    expect(formatArgentinaDateTimeInput(instant)).toBe('2026-03-16T09:30')
  })

  it('adds calendar dates without depending on the machine timezone', () => {
    expect(addCalendarDays('2026-03-31', 1)).toBe('2026-04-01')
    expect(addCalendarDays('2026-01-01', -1)).toBe('2025-12-31')
  })

  it('returns Monday-first week and six-week month grids', () => {
    const week = getVisibleCalendarDates('week', '2026-03-18')
    expect(week).toHaveLength(7)
    expect(week[0]).toBe('2026-03-16')
    expect(week[6]).toBe('2026-03-22')

    const month = getVisibleCalendarDates('month', '2026-03-18')
    expect(month).toHaveLength(42)
    expect(month[0]).toBe('2026-02-23')
  })
})
