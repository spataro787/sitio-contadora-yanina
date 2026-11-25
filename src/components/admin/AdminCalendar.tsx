
import { useEffect, useMemo, useState } from 'react'
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Plus,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  createCalendarEvent,
  deleteCalendarEvent,
  getCalendarClientOptions,
  getCalendarEvents,
  updateCalendarEvent,
  type AdminCalendarClientOption,
  type AdminCalendarEvent,
  type AdminCalendarFeedItem,
  type AdminTaxDueDateEvent,
  type CalendarEventDraft,
} from '../../services/apiClient'
import {
  addCalendarDays,
  argentinaLocalDateTimeToIso,
  formatArgentinaDate,
  formatArgentinaTime,
  getArgentinaDateKey,
  getArgentinaRangeIso,
  getVisibleCalendarDates,
} from '../../utils/calendarDate'
import { argentinaHolidays } from '../../data/argentinaHolidays'
import { CalendarEventForm } from './CalendarEventForm'

type View = 'month' | 'week' | 'day'

type EventFilter =
  | 'all'
  | 'deadlines'
  | 'tasks'
  | 'holidays'

type CalendarHolidayEvent = {
  id: string
  title: string
  description: string
  eventType: 'holiday'
  startsAt: string
  endsAt: string
  allDay: true
  status: 'pending'
  clientId: null
  clientName: null
  reminderType: 'none'
  customReminderAt: null
  taxType: null
  taxAgency: null
  taxPeriod: null
  readOnly: true
  source: 'holiday'
  holidayKind: 'holiday' | 'non-working'
  scope: 'national' | 'cordoba' | 'cordoba-city'
}

type CalendarDisplayEvent =
  | AdminCalendarFeedItem
  | CalendarHolidayEvent

type FormMode =
  | {
      kind: 'create'
      date: string
      eventType: AdminCalendarEvent['eventType']
    }
  | {
      kind: 'edit'
      event: AdminCalendarEvent
    }

const viewLabels: Record<View, string> = {
  month: 'Mes',
  week: 'Semana',
  day: 'Día',
}

const eventFilterLabels: Record<EventFilter, string> = {
  all: 'Todos',
  tasks: 'Tareas',
  deadlines: 'Vencimientos',
  holidays: 'Feriados',
}

const dayLabels = [
  'Lun',
  'Mar',
  'Mié',
  'Jue',
  'Vie',
  'Sáb',
  'Dom',
]

function getToday() {
  return getArgentinaDateKey(new Date())
}

function shiftCursor(
  cursor: string,
  view: View,
  direction: -1 | 1,
) {
  if (view === 'day') {
    return addCalendarDays(cursor, direction)
  }

  if (view === 'week') {
    return addCalendarDays(cursor, direction * 7)
  }

  const date = new Date(`${cursor}T00:00:00.000Z`)
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + direction)

  return date.toISOString().slice(0, 10)
}

function isReadOnlyEvent(
  event: CalendarDisplayEvent,
): event is AdminTaxDueDateEvent | CalendarHolidayEvent {
  return 'readOnly' in event && event.readOnly === true
}

function occursOnDate(
  event: CalendarDisplayEvent,
  dateKey: string,
) {
  const dayStart = argentinaLocalDateTimeToIso(
    `${dateKey}T00:00`,
  )

  const nextDate = addCalendarDays(dateKey, 1)

  const dayStartMs = Date.parse(dayStart)
  const dayEndMs = Date.parse(
    argentinaLocalDateTimeToIso(`${nextDate}T00:00`),
  )

  const eventStart = Date.parse(event.startsAt)
  const eventEnd = event.endsAt
    ? Date.parse(event.endsAt)
    : eventStart + 1

  return eventStart < dayEndMs && eventEnd > dayStartMs
}

function eventTimeLabel(event: CalendarDisplayEvent) {
  if (event.allDay) {
    return 'Todo el día'
  }

  const start = formatArgentinaTime(event.startsAt)

  return event.endsAt
    ? `${start}–${formatArgentinaTime(event.endsAt)}`
    : start
}

function eventTypeLabel(
  type: AdminCalendarEvent['eventType'] | 'holiday',
) {
  const labels = {
    appointment: 'Turno',
    task: 'Tarea',
    deadline: 'Vencimiento',
    holiday: 'Feriado / día no laborable',
  }

  return labels[type]
}

function eventStatusLabel(
  status: AdminCalendarEvent['status'],
) {
  const labels = {
    pending: 'Pendiente',
    completed: 'Realizado',
    cancelled: 'Cancelado',
  }

  return labels[status]
}

function taxDetailsLabel(event: CalendarDisplayEvent) {
  return [
    event.taxType,
    event.taxAgency,
    event.taxPeriod,
  ]
    .filter(Boolean)
    .join(' · ')
}

function holidayScopeLabel(
  scope: CalendarHolidayEvent['scope'],
) {
  const labels = {
    national: 'Argentina',
    cordoba: 'Provincia de Córdoba',
    'cordoba-city': 'Ciudad de Córdoba',
  }

  return labels[scope]
}

function holidayKindLabel(
  kind: CalendarHolidayEvent['holidayKind'],
) {
  return kind === 'holiday'
    ? 'Feriado'
    : 'Día no laborable'
}

function showReadOnlyDetails(
  event: AdminTaxDueDateEvent,
) {
  window.alert(
    [
      event.title,
      '',
      event.description,
      '',
      'Este vencimiento es informativo y no se puede editar ni eliminar desde la agenda.',
    ].join('\n'),
  )
}

function showHolidayDetails(
  event: CalendarHolidayEvent,
) {
  window.alert(
    [
      event.title,
      '',
      event.description,
      '',
      holidayKindLabel(event.holidayKind),
      `Alcance: ${holidayScopeLabel(event.scope)}`,
      '',
      'Este registro es informativo y no se puede editar ni eliminar desde la agenda.',
    ].join('\n'),
  )
}

function getEventClassName(
  event: CalendarDisplayEvent,
  readOnly: boolean,
) {
  const classes = [
    `event-${event.eventType}`,
    `status-${event.status}`,
  ]

  if (readOnly) {
    classes.push('is-read-only')
  }

  if (event.eventType === 'holiday') {
    classes.push(`holiday-${event.holidayKind}`)
    classes.push(`scope-${event.scope}`)
  }

  return classes.join(' ')
}

export function AdminCalendar({
  initialFilter = 'all',
  heading = 'Agenda',
  description = 'Turnos, tareas, vencimientos y feriados en un solo lugar.',
}: {
  initialFilter?: EventFilter
  heading?: string
  description?: string
}) {
  const { expireSession } = useAuth()

  const [view, setView] = useState<View>('month')
  const [eventFilter, setEventFilter] =
    useState<EventFilter>(initialFilter)

  const [cursor, setCursor] = useState(getToday)

  const [events, setEvents] =
    useState<AdminCalendarFeedItem[]>([])

  const [clients, setClients] =
    useState<AdminCalendarClientOption[]>([])

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  const [error, setError] = useState('')
  const [clientError, setClientError] = useState('')
  const [formError, setFormError] = useState('')

  const [formMode, setFormMode] =
    useState<FormMode | null>(null)

  const [reloadKey, setReloadKey] = useState(0)

  const visibleDates = useMemo(
    () => getVisibleCalendarDates(view, cursor),
    [view, cursor],
  )

  const range = useMemo(
    () =>
      getArgentinaRangeIso(
        visibleDates[0]!,
        addCalendarDays(
          visibleDates[visibleDates.length - 1]!,
          1,
        ),
      ),
    [visibleDates],
  )

  const holidayEvents = useMemo<CalendarHolidayEvent[]>(
    () =>
      argentinaHolidays
        .filter(
          (holiday) =>
            holiday.date >= visibleDates[0]! &&
            holiday.date <=
              visibleDates[visibleDates.length - 1]!,
        )
        .map((holiday) => ({
          id: holiday.id,
          title: holiday.name,
          description: holiday.description,
          eventType: 'holiday' as const,
          startsAt: argentinaLocalDateTimeToIso(
            `${holiday.date}T00:00`,
          ),
          endsAt: argentinaLocalDateTimeToIso(
            `${addCalendarDays(holiday.date, 1)}T00:00`,
          ),
          allDay: true as const,
          status: 'pending' as const,
          clientId: null,
          clientName: null,
          reminderType: 'none' as const,
          customReminderAt: null,
          taxType: null,
          taxAgency: null,
          taxPeriod: null,
          readOnly: true as const,
          source: 'holiday' as const,
          holidayKind: holiday.kind,
          scope: holiday.scope,
        })),
    [visibleDates],
  )

  const calendarEvents = useMemo<CalendarDisplayEvent[]>(
    () =>
      [...events, ...holidayEvents].sort((a, b) =>
        a.startsAt.localeCompare(b.startsAt),
      ),
    [events, holidayEvents],
  )

  const filteredEvents = useMemo<CalendarDisplayEvent[]>(
    () => {
      if (eventFilter === 'deadlines') {
        return calendarEvents.filter(
          (event) => event.eventType === 'deadline',
        )
      }

      if (eventFilter === 'tasks') {
        return calendarEvents.filter(
          (event) => event.eventType === 'task',
        )
      }

      if (eventFilter === 'holidays') {
        return calendarEvents.filter(
          (event) => event.eventType === 'holiday',
        )
      }

      return calendarEvents
    },
    [eventFilter, calendarEvents],
  )

  useEffect(() => {
    let active = true

    setLoading(true)
    setError('')

    getCalendarEvents(
      range.from,
      range.to,
      expireSession,
    )
      .then((result) => {
        if (active) {
          setEvents(result)
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return

        setEvents([])

        setError(
          requestError instanceof ApiClientError
            ? requestError.message
            : 'No se pudo cargar la agenda.',
        )
      })
      .finally(() => {
        if (active) {
          setLoading(false)
        }
      })

    return () => {
      active = false
    }
  }, [
    range.from,
    range.to,
    expireSession,
    reloadKey,
  ])

  useEffect(() => {
    let active = true

    getCalendarClientOptions(expireSession)
      .then((result) => {
        if (active) {
          setClients(result)
        }
      })
      .catch((requestError: unknown) => {
        if (!active) return

        setClientError(
          requestError instanceof ApiClientError
            ? requestError.message
            : 'No se pudieron cargar las opciones de clientes.',
        )
      })

    return () => {
      active = false
    }
  }, [expireSession])

  const title =
    view === 'month'
      ? formatArgentinaDate(
          new Date(`${cursor}T12:00:00.000Z`),
          {
            month: 'long',
            year: 'numeric',
          },
        )
      : view === 'day'
        ? formatArgentinaDate(
            argentinaLocalDateTimeToIso(`${cursor}T12:00`),
            {
              dateStyle: 'full',
            },
          )
        : `${formatArgentinaDate(
            argentinaLocalDateTimeToIso(
              `${visibleDates[0]}T12:00`,
            ),
            {
              day: 'numeric',
              month: 'short',
            },
          )} – ${formatArgentinaDate(
            argentinaLocalDateTimeToIso(
              `${visibleDates[visibleDates.length - 1]}T12:00`,
            ),
            {
              day: 'numeric',
              month: 'short',
              year: 'numeric',
            },
          )}`

  function openCreate(
    date: string,
    eventType: AdminCalendarEvent['eventType'] = 'appointment',
  ) {
    setFormError('')
    setFormMode({
      kind: 'create',
      date,
      eventType,
    })
  }

  function openEdit(event: AdminCalendarEvent) {
    setFormError('')
    setFormMode({
      kind: 'edit',
      event,
    })
  }

  function handleEventClick(event: CalendarDisplayEvent) {
    if (isReadOnlyEvent(event)) {
      if (event.source === 'holiday') {
        showHolidayDetails(event)
      } else {
        showReadOnlyDetails(event)
      }

      return
    }

    openEdit(event)
  }

  async function saveEvent(draft: CalendarEventDraft) {
    if (!formMode || saving) return

    setSaving(true)
    setFormError('')

    try {
      if (formMode.kind === 'edit') {
        const updated = await updateCalendarEvent(
          formMode.event.id,
          draft,
          expireSession,
        )

        setEvents((current) =>
          current.map((item) =>
            item.id === updated.id ? updated : item,
          ),
        )
      } else {
        const created = await createCalendarEvent(
          draft,
          expireSession,
        )

        setEvents((current) =>
          [...current, created].sort((a, b) =>
            a.startsAt.localeCompare(b.startsAt),
          ),
        )
      }

      setFormMode(null)
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setFormError(
        requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudo guardar el evento. Revisá las fechas y volvé a intentar.',
      )
    } finally {
      setSaving(false)
    }
  }

  async function removeEvent(
    event: AdminCalendarEvent,
    fromForm = false,
  ) {
    if (
      !window.confirm(
        `¿Querés eliminar el evento "${event.title}"?`,
      )
    ) {
      return
    }

    if (fromForm) {
      setSaving(true)
      setFormError('')
    } else {
      setError('')
    }

    try {
      await deleteCalendarEvent(
        event.id,
        expireSession,
      )

      setEvents((current) =>
        current.filter((item) => item.id !== event.id),
      )

      setFormMode(null)
    } catch (requestError) {
      const message =
        requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudo eliminar el evento.'

      if (fromForm) {
        setFormError(message)
      } else {
        setError(message)
      }
    } finally {
      if (fromForm) {
        setSaving(false)
      }
    }
  }

  function createEventType(): AdminCalendarEvent['eventType'] {
    if (eventFilter === 'deadlines') {
      return 'deadline'
    }

    if (eventFilter === 'tasks') {
      return 'task'
    }

    return 'appointment'
  }

  const emptyMessage =
    eventFilter === 'deadlines'
      ? 'No hay vencimientos en este período.'
      : eventFilter === 'tasks'
        ? 'No hay tareas en este período.'
        : eventFilter === 'holidays'
          ? 'No hay feriados en este período.'
          : 'No hay eventos en este período.'

  return (
    <section
      className="admin-calendar-page"
      aria-label={heading}
    >
      <div className="admin-page-heading admin-calendar-heading">
        <div>
          <p className="admin-eyebrow">
            ORGANIZACIÓN PROFESIONAL
          </p>

          <h1>{heading}</h1>

          <p className="admin-page-description">
            {description}
          </p>
        </div>

        <button
          type="button"
          className="admin-create-service-button"
          onClick={() =>
            openCreate(cursor, createEventType())
          }
        >
          <Plus size={16} />
          Nuevo evento
        </button>
      </div>

      <div className="admin-calendar-toolbar">
        <div className="admin-calendar-navigation">
          <button
            type="button"
            aria-label="Período anterior"
            onClick={() =>
              setCursor((date) =>
                shiftCursor(date, view, -1),
              )
            }
          >
            <ChevronLeft size={18} />
          </button>

          <button
            type="button"
            className="admin-calendar-today"
            onClick={() => setCursor(getToday())}
          >
            Hoy
          </button>

          <button
            type="button"
            aria-label="Período siguiente"
            onClick={() =>
              setCursor((date) =>
                shiftCursor(date, view, 1),
              )
            }
          >
            <ChevronRight size={18} />
          </button>

          <h2>{title}</h2>
        </div>

        <div className="admin-calendar-toolbar-actions">
          <div
            className="admin-calendar-view-switch admin-calendar-filter-switch"
            aria-label="Filtrar eventos"
          >
            {(
              Object.keys(eventFilterLabels) as EventFilter[]
            ).map((value) => (
              <button
                type="button"
                key={value}
                aria-pressed={eventFilter === value}
                className={
                  eventFilter === value
                    ? 'is-active'
                    : ''
                }
                onClick={() => setEventFilter(value)}
              >
                {eventFilterLabels[value]}
              </button>
            ))}
          </div>

          <div
            className="admin-calendar-view-switch"
            aria-label="Vista de agenda"
          >
            {(Object.keys(viewLabels) as View[]).map(
              (value) => (
                <button
                  type="button"
                  key={value}
                  aria-pressed={view === value}
                  className={
                    view === value
                      ? 'is-active'
                      : ''
                  }
                  onClick={() => setView(value)}
                >
                  {viewLabels[value]}
                </button>
              ),
            )}
          </div>

          <button
            type="button"
            className="admin-refresh-button"
            disabled={loading}
            onClick={() =>
              setReloadKey((key) => key + 1)
            }
          >
            <RefreshCw
              size={15}
              className={
                loading ? 'is-spinning' : ''
              }
            />
            <span>Actualizar</span>
          </button>
        </div>
      </div>

      {error && (
        <p
          className="admin-request-error"
          role="alert"
        >
          {error}
        </p>
      )}

      {clientError && (
        <p
          className="admin-request-error"
          role="alert"
        >
          {clientError}
        </p>
      )}

      {loading ? (
        <div
          className="admin-loading-state"
          role="status"
        >
          <span className="admin-content-spinner" />
          Cargando agenda...
        </div>
      ) : view === 'month' ? (
        <div className="admin-calendar-month">
          <div
            className="admin-calendar-weekdays"
            aria-hidden="true"
          >
            {dayLabels.map((label) => (
              <span key={label}>{label}</span>
            ))}
          </div>

          <div className="admin-calendar-month-grid">
            {visibleDates.map((date) => {
              const dateEvents = filteredEvents.filter(
                (event) => occursOnDate(event, date),
              )

              const outsideMonth =
                date.slice(0, 7) !== cursor.slice(0, 7)

              return (
                <div
                  className={`admin-calendar-day-cell${outsideMonth ? ' is-outside' : ''}${date === getToday() ? ' is-today' : ''}`}
                  key={date}
                >
                  <button
                    type="button"
                    className="admin-calendar-day-number"
                    onClick={() => {
                      setCursor(date)
                      setView('day')
                    }}
                  >
                    <span>{Number(date.slice(-2))}</span>

                    <span className="sr-only">
                      {formatArgentinaDate(
                        argentinaLocalDateTimeToIso(
                          `${date}T12:00`,
                        ),
                        {
                          dateStyle: 'full',
                        },
                      )}
                    </span>
                  </button>

                  <div className="admin-calendar-day-events">
                    {dateEvents
                      .slice(0, 3)
                      .map((event) => {
                        const readOnly =
                          isReadOnlyEvent(event)

                        return (
                          <button
                            type="button"
                            key={event.id}
                            className={`admin-calendar-event-chip ${getEventClassName(event, readOnly)}`}
                            onClick={() =>
                              handleEventClick(event)
                            }
                            title={`${eventTimeLabel(event)} · ${event.title}${readOnly ? ' · Solo lectura' : ''}`}
                          >
                            {event.allDay
                              ? ''
                              : `${formatArgentinaTime(event.startsAt)} `}

                            {event.title}

                            {readOnly ? ' 🔒' : ''}
                          </button>
                        )
                      })}

                    {dateEvents.length > 3 && (
                      <button
                        className="admin-calendar-more"
                        type="button"
                        onClick={() => {
                          setCursor(date)
                          setView('day')
                        }}
                      >
                        +{dateEvents.length - 3} más
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    className="admin-calendar-add-day"
                    aria-label={`Agregar evento: ${date}`}
                    onClick={() =>
                      openCreate(date, createEventType())
                    }
                  >
                    +
                  </button>
                </div>
              )
            })}
          </div>
        </div>
      ) : (
        <div
          className={`admin-calendar-agenda-view is-${view}`}
        >
          {visibleDates.map((date) => {
            const dateEvents = filteredEvents.filter(
              (event) => occursOnDate(event, date),
            )

            return (
              <section
                className={`admin-calendar-agenda-day${date === getToday() ? ' is-today' : ''}`}
                key={date}
              >
                <header>
                  <div>
                    <strong>
                      {formatArgentinaDate(
                        argentinaLocalDateTimeToIso(
                          `${date}T12:00`,
                        ),
                        {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                        },
                      )}
                    </strong>

                    <span>
                      {date === getToday() ? 'Hoy' : ''}
                    </span>
                  </div>

                  <button
                    type="button"
                    className="admin-calendar-add-button"
                    onClick={() =>
                      openCreate(date, createEventType())
                    }
                  >
                    <Plus size={15} />
                    Agregar
                  </button>
                </header>

                {dateEvents.length === 0 ? (
                  <p className="admin-calendar-day-empty">
                    Sin eventos
                  </p>
                ) : (
                  <ul>
                    {dateEvents.map((event) => {
                      const readOnly =
                        isReadOnlyEvent(event)

                      return (
                        <li
                          key={event.id}
                          className={getEventClassName(
                            event,
                            readOnly,
                          )}
                        >
                          <button
                            type="button"
                            className="admin-calendar-agenda-event"
                            onClick={() =>
                              handleEventClick(event)
                            }
                            title={
                              readOnly
                                ? 'Registro informativo: solo lectura'
                                : 'Editar evento'
                            }
                          >
                            <span className="admin-calendar-event-time">
                              {eventTimeLabel(event)}
                            </span>

                            <span className="admin-calendar-event-copy">
                              <strong>
                                {event.title}
                                {readOnly ? ' 🔒' : ''}
                              </strong>

                              <small>
                                {eventTypeLabel(event.eventType)}
                                {' · '}
                                {eventStatusLabel(event.status)}

                                {event.clientName
                                  ? ` · ${event.clientName}`
                                  : ''}

                                {taxDetailsLabel(event)
                                  ? ` · ${taxDetailsLabel(event)}`
                                  : ''}

                                {event.eventType === 'holiday'
                                  ? ` · ${holidayScopeLabel(event.scope)}`
                                  : ''}

                                {readOnly
                                  ? ' · Solo lectura'
                                  : ''}
                              </small>
                            </span>
                          </button>

                          {!readOnly && (
                            <button
                              type="button"
                              className="admin-calendar-delete-button"
                              aria-label={`Eliminar ${event.title}`}
                              onClick={() =>
                                void removeEvent(event)
                              }
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      )}

      {!loading && filteredEvents.length === 0 && (
        <div className="admin-calendar-empty">
          <CalendarDays size={23} />

          <p>{emptyMessage}</p>

          {eventFilter !== 'holidays' && (
            <button
              type="button"
              className="admin-text-link"
              onClick={() =>
                openCreate(cursor, createEventType())
              }
            >
              Agregá el primero
            </button>
          )}
        </div>
      )}

      {formMode && (
        <CalendarEventForm
          key={
            formMode.kind === 'edit'
              ? formMode.event.id
              : `new-${formMode.date}`
          }
          event={
            formMode.kind === 'edit'
              ? formMode.event
              : null
          }
          initialDate={
            formMode.kind === 'create'
              ? formMode.date
              : cursor
          }
          initialEventType={
            formMode.kind === 'create'
              ? formMode.eventType
              : undefined
          }
          clients={clients}
          saving={saving}
          error={formError}
          onCancel={() => {
            if (!saving) {
              setFormMode(null)
            }
          }}
          onSubmit={(draft) =>
            void saveEvent(draft)
          }
          onDelete={
            formMode.kind === 'edit'
              ? () =>
                  void removeEvent(
                    formMode.event,
                    true,
                  )
              : undefined
          }
        />
      )}
    </section>
  )
}
