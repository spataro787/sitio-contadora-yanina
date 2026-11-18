export const ARGENTINA_TIME_ZONE = 'America/Argentina/Buenos_Aires'

type DateParts = { year: string; month: string; day: string }

export function getArgentinaDateKey(value: string | Date) {
  const date = value instanceof Date ? value : new Date(value)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ARGENTINA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const dateParts = Object.fromEntries(parts.map((part) => [part.type, part.value])) as DateParts
  return `${dateParts.year}-${dateParts.month}-${dateParts.day}`
}

export function formatArgentinaDateTimeInput(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: ARGENTINA_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`
}

export function argentinaLocalDateTimeToIso(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(value)
  if (!match) throw new Error('Ingresá una fecha y hora válidas.')

  const [, year, month, day, hour, minute] = match
  const intendedUtc = Date.UTC(Number(year), Number(month) - 1, Number(day), Number(hour), Number(minute))
  let timestamp = intendedUtc

  for (let attempt = 0; attempt < 3; attempt += 1) {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: ARGENTINA_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(new Date(timestamp))
    const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
    const representedUtc = Date.UTC(
      Number(values.year),
      Number(values.month) - 1,
      Number(values.day),
      Number(values.hour),
      Number(values.minute),
    )
    timestamp += intendedUtc - representedUtc
    if (representedUtc === intendedUtc) break
  }

  const result = new Date(timestamp)
  if (formatArgentinaDateTimeInput(result.toISOString()) !== value) {
    throw new Error('La hora ingresada no existe en la zona horaria de Argentina.')
  }
  return result.toISOString()
}

export function addCalendarDays(dateKey: string, amount: number) {
  const date = new Date(`${dateKey}T00:00:00.000Z`)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

export function getVisibleCalendarDates(view: 'month' | 'week' | 'day', cursor: string) {
  const cursorDate = new Date(`${cursor}T00:00:00.000Z`)
  let start = cursor
  let count = 1

  if (view === 'week') {
    const mondayOffset = (cursorDate.getUTCDay() + 6) % 7
    start = addCalendarDays(cursor, -mondayOffset)
    count = 7
  } else if (view === 'month') {
    const firstOfMonth = `${cursor.slice(0, 7)}-01`
    const weekday = new Date(`${firstOfMonth}T00:00:00.000Z`).getUTCDay()
    start = addCalendarDays(firstOfMonth, -((weekday + 6) % 7))
    count = 42
  }

  return Array.from({ length: count }, (_unused, index) => addCalendarDays(start, index))
}

export function getArgentinaRangeIso(startDate: string, endDateExclusive: string) {
  return {
    from: argentinaLocalDateTimeToIso(`${startDate}T00:00`),
    to: argentinaLocalDateTimeToIso(`${endDateExclusive}T00:00`),
  }
}

export function formatArgentinaDate(value: string | Date, options?: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: ARGENTINA_TIME_ZONE,
    ...options,
  }).format(value instanceof Date ? value : new Date(value))
}

export function formatArgentinaTime(value: string) {
  return formatArgentinaDate(value, { hour: '2-digit', minute: '2-digit' })
}
