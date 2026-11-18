import { useState, type FormEvent } from 'react'
import type {
  AdminCalendarClientOption,
  AdminCalendarEvent,
  CalendarEventDraft,
} from '../../services/apiClient'
import {
  addCalendarDays,
  argentinaLocalDateTimeToIso,
  formatArgentinaDateTimeInput,
  getArgentinaDateKey,
} from '../../utils/calendarDate'

type Props = {
  event?: AdminCalendarEvent | null
  initialDate: string
  initialEventType?: AdminCalendarEvent['eventType']
  clients: AdminCalendarClientOption[]
  saving: boolean
  error: string
  onCancel: () => void
  onSubmit: (draft: CalendarEventDraft) => void
  onDelete?: () => void
}

type FormDraft = {
  title: string
  description: string
  eventType: AdminCalendarEvent['eventType']
  status: AdminCalendarEvent['status']
  allDay: boolean
  startsAt: string
  endsAt: string
  startDate: string
  endDate: string
  clientId: string
  reminderType: AdminCalendarEvent['reminderType']
  customReminderAt: string
  taxType: string
  taxAgency: string
  taxPeriod: string
}

function createDraft(
  event: AdminCalendarEvent | null | undefined,
  initialDate: string,
  initialEventType: AdminCalendarEvent['eventType'],
): FormDraft {
  if (event) {
    return {
      title: event.title,
      description: event.description,
      eventType: event.eventType,
      status: event.status,
      allDay: event.allDay,
      startsAt: formatArgentinaDateTimeInput(event.startsAt),
      endsAt: event.endsAt ? formatArgentinaDateTimeInput(event.endsAt) : '',
      startDate: getArgentinaDateKey(event.startsAt),
      endDate: event.endsAt
        ? addCalendarDays(getArgentinaDateKey(event.endsAt), event.allDay ? -1 : 0)
        : getArgentinaDateKey(event.startsAt),
      clientId: event.clientId ?? '',
      reminderType: event.reminderType,
      customReminderAt: event.customReminderAt
        ? formatArgentinaDateTimeInput(event.customReminderAt)
        : '',
      taxType: event.taxType ?? '',
      taxAgency: event.taxAgency ?? '',
      taxPeriod: event.taxPeriod ?? '',
    }
  }

  return {
    title: '',
    description: '',
    eventType: initialEventType,
    status: 'pending',
    allDay: false,
    startsAt: `${initialDate}T09:00`,
    endsAt: `${initialDate}T10:00`,
    startDate: initialDate,
    endDate: initialDate,
    clientId: '',
    reminderType: 'none',
    customReminderAt: '',
    taxType: '',
    taxAgency: '',
    taxPeriod: '',
  }
}

export function CalendarEventForm({
  event,
  initialDate,
  initialEventType = 'appointment',
  clients,
  saving,
  error,
  onCancel,
  onSubmit,
  onDelete,
}: Props) {
  const [draft, setDraft] = useState(() => createDraft(event, initialDate, initialEventType))
  const [dateError, setDateError] = useState('')

  function update<K extends keyof FormDraft>(key: K, value: FormDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
  }

  function handleSubmit(submitEvent: FormEvent<HTMLFormElement>) {
    submitEvent.preventDefault()
    try {
      const startsAt = draft.allDay
        ? argentinaLocalDateTimeToIso(`${draft.startDate}T00:00`)
        : argentinaLocalDateTimeToIso(draft.startsAt)
      const endsAt = draft.allDay
        ? argentinaLocalDateTimeToIso(`${addCalendarDays(draft.endDate, 1)}T00:00`)
        : draft.endsAt
          ? argentinaLocalDateTimeToIso(draft.endsAt)
          : null
      const customReminderAt = draft.reminderType === 'custom' && draft.customReminderAt
        ? argentinaLocalDateTimeToIso(draft.customReminderAt)
        : null

      setDateError('')
      onSubmit({
        title: draft.title.trim(),
        description: draft.description.trim(),
        eventType: draft.eventType,
        startsAt,
        endsAt,
        allDay: draft.allDay,
        status: draft.status,
        clientId: draft.clientId || null,
        reminderType: draft.reminderType,
        customReminderAt,
        taxType: draft.eventType === 'deadline' ? draft.taxType.trim() || null : null,
        taxAgency: draft.eventType === 'deadline' ? draft.taxAgency.trim() || null : null,
        taxPeriod: draft.eventType === 'deadline' ? draft.taxPeriod.trim() || null : null,
      })
    } catch (error) {
      setDateError(error instanceof Error ? error.message : 'Revisá las fechas y horas ingresadas.')
    }
  }

  return (
    <div className="admin-calendar-dialog-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget && !saving) onCancel()
    }}>
      <section
        className="admin-calendar-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="calendar-event-form-title"
      >
        <div className="admin-calendar-dialog-heading">
          <div>
            <p className="admin-eyebrow">{event ? 'ACTUALIZAR AGENDA' : 'NUEVO EVENTO'}</p>
            <h2 id="calendar-event-form-title">{event ? 'Editar evento' : 'Crear evento'}</h2>
          </div>
          <button type="button" className="admin-icon-button" onClick={onCancel} disabled={saving} aria-label="Cerrar formulario">×</button>
        </div>
        <form className="admin-calendar-form" onSubmit={handleSubmit}>
          <label>
            Título
            <input autoFocus required maxLength={180} value={draft.title} onChange={(e) => update('title', e.target.value)} />
          </label>
          <div className="admin-calendar-form-row">
            <label>
              Tipo
              <select value={draft.eventType} onChange={(e) => update('eventType', e.target.value as FormDraft['eventType'])}>
                <option value="appointment">Turno</option>
                <option value="task">Tarea</option>
                <option value="deadline">Vencimiento</option>
              </select>
            </label>
            <label>
              Estado
              <select value={draft.status} onChange={(e) => update('status', e.target.value as FormDraft['status'])}>
                <option value="pending">Pendiente</option>
                <option value="completed">Realizado</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </label>
          </div>
          {draft.eventType === 'deadline' && (
            <div className="admin-calendar-tax-fields" aria-label="Datos impositivos opcionales">
              <label>
                Impuesto o concepto (opcional)
                <input
                  maxLength={120}
                  value={draft.taxType}
                  onChange={(e) => update('taxType', e.target.value)}
                  placeholder="Ej. IVA"
                />
              </label>
              <label>
                Organismo (opcional)
                <input
                  maxLength={120}
                  value={draft.taxAgency}
                  onChange={(e) => update('taxAgency', e.target.value)}
                  placeholder="Ej. ARCA"
                />
              </label>
              <label>
                Período fiscal (opcional)
                <input
                  maxLength={40}
                  value={draft.taxPeriod}
                  onChange={(e) => update('taxPeriod', e.target.value)}
                  placeholder="Ej. 2026-10"
                />
              </label>
            </div>
          )}
          <label className="admin-calendar-checkbox">
            <input type="checkbox" checked={draft.allDay} onChange={(e) => update('allDay', e.target.checked)} />
            Evento de día completo
          </label>
          {draft.allDay ? (
            <div className="admin-calendar-form-row">
              <label>Desde<input type="date" required value={draft.startDate} onChange={(e) => update('startDate', e.target.value)} /></label>
              <label>Hasta (inclusive)<input type="date" required min={draft.startDate} value={draft.endDate} onChange={(e) => update('endDate', e.target.value)} /></label>
            </div>
          ) : (
            <div className="admin-calendar-form-row">
              <label>Inicio<input type="datetime-local" required value={draft.startsAt} onChange={(e) => update('startsAt', e.target.value)} /></label>
              <label>Finalización<input type="datetime-local" min={draft.startsAt} value={draft.endsAt} onChange={(e) => update('endsAt', e.target.value)} /></label>
            </div>
          )}
          <label>
            Cliente (opcional)
            <select value={draft.clientId} onChange={(e) => update('clientId', e.target.value)}>
              <option value="">Sin cliente asociado</option>
              {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
            </select>
          </label>
          <label>
            Recordatorio
            <select value={draft.reminderType} onChange={(e) => update('reminderType', e.target.value as FormDraft['reminderType'])}>
              <option value="none">Sin recordatorio</option>
              <option value="24h">24 horas antes</option>
              <option value="1h">1 hora antes</option>
              <option value="custom">Fecha y hora personalizada</option>
            </select>
          </label>
          {draft.reminderType === 'custom' && (
            <label>Recordar el<input type="datetime-local" required value={draft.customReminderAt} onChange={(e) => update('customReminderAt', e.target.value)} /></label>
          )}
          <label>
            Descripción (opcional)
            <textarea rows={3} maxLength={5_000} value={draft.description} onChange={(e) => update('description', e.target.value)} />
          </label>
          {(error || dateError) && <p className="admin-request-error" role="alert">{error || dateError}</p>}
          <div className="admin-calendar-form-actions">
            {event && onDelete && (
              <button type="button" className="admin-calendar-form-delete" onClick={onDelete} disabled={saving}>
                Eliminar
              </button>
            )}
            <button type="button" className="admin-secondary-button" onClick={onCancel} disabled={saving}>Cancelar</button>
            <button type="submit" className="admin-create-service-button" disabled={saving}>
              {saving ? 'Guardando...' : event ? 'Guardar cambios' : 'Crear evento'}
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}
