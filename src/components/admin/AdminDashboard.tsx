import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, Layers3, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  getCalendarEvents,
  getAdminInquiries,
  type AdminCalendarEvent,
  type AdminInquiry,
} from '../../services/apiClient'
import {
  addCalendarDays,
  formatArgentinaDate,
  formatArgentinaTime,
  getArgentinaDateKey,
  getArgentinaRangeIso,
} from '../../utils/calendarDate'

export function AdminDashboard({ routeBase = '/admin' }: { routeBase?: string }) {
  const { admin, expireSession } = useAuth()
  const [recentInquiries, setRecentInquiries] = useState<AdminInquiry[]>([])
  const [upcomingDeadlines, setUpcomingDeadlines] = useState<AdminCalendarEvent[]>([])
  const [upcomingAgendaItems, setUpcomingAgendaItems] = useState<AdminCalendarEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [calendarLoading, setCalendarLoading] = useState(true)
  const [calendarError, setCalendarError] = useState('')

  useEffect(() => {
    let active = true
    getAdminInquiries(1, 5, null, expireSession)
      .then((result) => {
        if (active) setRecentInquiries(result.data)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(
          requestError instanceof ApiClientError
            ? requestError.message
            : 'No se pudieron cargar las consultas recientes.',
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [expireSession])

  useEffect(() => {
    let active = true
    const today = getArgentinaDateKey(new Date())
    const range = getArgentinaRangeIso(today, addCalendarDays(today, 30))
    range.from = new Date().toISOString()
    const agendaEnd = Date.parse(getArgentinaRangeIso(today, addCalendarDays(today, 7)).to)

    getCalendarEvents(range.from, range.to, expireSession)
      .then((events) => {
        if (!active) return
        setUpcomingAgendaItems(
          events
            .filter((event) =>
              event.eventType !== 'deadline' &&
              event.status === 'pending' &&
              Date.parse(event.startsAt) < agendaEnd,
            )
            .sort((left, right) => left.startsAt.localeCompare(right.startsAt))
            .slice(0, 5),
        )
        setUpcomingDeadlines(
          events
            .filter((event) => event.eventType === 'deadline' && event.status === 'pending')
            .sort((left, right) => left.startsAt.localeCompare(right.startsAt))
            .slice(0, 5),
        )
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setCalendarError(
          requestError instanceof ApiClientError
            ? requestError.message
            : 'No se pudo cargar la agenda.',
        )
      })
      .finally(() => {
        if (active) setCalendarLoading(false)
      })

    return () => { active = false }
  }, [expireSession])

  const displayName = admin?.name?.trim() || admin?.email || 'Administradora'

  return (
    <div className="admin-home-page">
      <section className="admin-welcome-panel">
        <div>
          <p className="admin-eyebrow">ESPACIO DE GESTIÓN PROFESIONAL</p>
          <h1>Bienvenida, {displayName}</h1>
          <p>Desde aquí podés revisar consultas, organizar la agenda y seguir los próximos vencimientos.</p>
        </div>
        <div className="admin-welcome-mark" aria-hidden="true">YS</div>
      </section>

      <section className="admin-shortcuts" aria-label="Accesos directos">
        <Link to={`${routeBase}/inquiries`} className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><ClipboardList size={20} /></span>
          <span><strong>Consultas</strong><small>Revisá mensajes y estados de seguimiento</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to={`${routeBase}/services`} className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><Layers3 size={20} /></span>
          <span><strong>Servicios</strong><small>Administrá el catálogo profesional</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to={`${routeBase}/clients`} className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><Users size={20} /></span>
          <span><strong>Clientes</strong><small>Gestioná fichas y obligaciones fiscales</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to={`${routeBase}/calendar`} className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><CalendarDays size={20} /></span>
          <span><strong>Agenda</strong><small>Organizá turnos, tareas y vencimientos</small></span>
          <ArrowRight size={17} />
        </Link>
      </section>

      <section className="admin-deadlines-section" aria-labelledby="admin-agenda-title">
        <div className="admin-home-section-heading">
          <div>
            <p className="admin-eyebrow">ORGANIZACIÓN DIARIA</p>
            <h2 id="admin-agenda-title">Tareas y turnos próximos</h2>
          </div>
          <Link to={`${routeBase}/calendar`} className="admin-text-link">Ver agenda <ArrowRight size={15} /></Link>
        </div>
        <p className="admin-home-context">Actividades pendientes registradas para los próximos 7 días.</p>
        {calendarLoading ? (
          <div className="admin-home-loading" role="status">Cargando agenda...</div>
        ) : calendarError ? (
          <div className="admin-home-error" role="alert">{calendarError}</div>
        ) : upcomingAgendaItems.length === 0 ? (
          <div className="admin-home-empty">
            <CalendarDays size={22} />
            <p>No hay tareas ni turnos pendientes registrados para los próximos 7 días.</p>
          </div>
        ) : (
          <ul className="admin-deadlines-list">
            {upcomingAgendaItems.map((item) => (
              <li key={item.id}>
                <span className="admin-deadline-date">
                  <strong>{formatArgentinaDate(item.startsAt, { day: '2-digit', month: 'short' })}</strong>
                  <small>{item.allDay ? 'Todo el día' : formatArgentinaTime(item.startsAt)}</small>
                </span>
                <span className="admin-deadline-copy">
                  <strong>{item.title}</strong>
                  <small>
                    {[item.eventType === 'task' ? 'Tarea' : 'Turno', item.clientName]
                      .filter(Boolean)
                      .join(' · ')}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="admin-deadlines-section" aria-labelledby="admin-deadlines-title">
        <div className="admin-home-section-heading">
          <div>
            <p className="admin-eyebrow">SEGUIMIENTO EN AGENDA</p>
            <h2 id="admin-deadlines-title">Vencimientos próximos</h2>
          </div>
          <Link to={`${routeBase}/calendar`} className="admin-text-link">Ver agenda <ArrowRight size={15} /></Link>
        </div>
        <p className="admin-home-context">Fechas registradas manualmente; verificá la fuente oficial antes de actuar.</p>
        {calendarLoading ? (
          <div className="admin-home-loading" role="status">Cargando vencimientos...</div>
        ) : calendarError ? null : (
          upcomingDeadlines.length === 0 ? (
            <div className="admin-home-empty">
              <CalendarDays size={22} />
              <p>No hay vencimientos pendientes registrados en agenda para los próximos 30 días.</p>
            </div>
          ) : (
            <ul className="admin-deadlines-list">
              {upcomingDeadlines.map((deadline) => (
                <li key={deadline.id}>
                  <span className="admin-deadline-date">
                    <strong>{formatArgentinaDate(deadline.startsAt, { day: '2-digit', month: 'short' })}</strong>
                    <small>{deadline.allDay ? 'Todo el día' : formatArgentinaTime(deadline.startsAt)}</small>
                  </span>
                  <span className="admin-deadline-copy">
                    <strong>{deadline.title}</strong>
                    <small>
                      {[deadline.taxType, deadline.taxAgency, deadline.taxPeriod, deadline.clientName]
                        .filter(Boolean)
                        .join(' · ') || 'Vencimiento impositivo'}
                    </small>
                  </span>
                </li>
              ))}
            </ul>
          )
        )}
      </section>

      <section className="admin-recent-section" aria-labelledby="admin-recent-title">
        <div className="admin-home-section-heading">
          <div>
            <p className="admin-eyebrow">ACTIVIDAD REAL</p>
            <h2 id="admin-recent-title">Consultas recientes</h2>
          </div>
          <Link to={`${routeBase}/inquiries`} className="admin-text-link">Ver todas <ArrowRight size={15} /></Link>
        </div>
        {loading ? (
          <div className="admin-home-loading" role="status">Cargando consultas recientes...</div>
        ) : error ? (
          <div className="admin-home-error" role="alert">{error}</div>
        ) : recentInquiries.length === 0 ? (
          <div className="admin-home-empty">
            <ClipboardList size={22} />
            <p>Todavía no hay consultas para mostrar.</p>
          </div>
        ) : (
          <div className="admin-recent-list">
            {recentInquiries.map((inquiry) => (
              <article className="admin-recent-item" key={inquiry.id}>
                <span className="admin-recent-symbol"><CalendarDays size={16} /></span>
                <div className="admin-recent-copy">
                  <strong>{inquiry.subject}</strong>
                  <span>{inquiry.client_name} · {formatDate(inquiry.created_at)}</span>
                </div>
                <span className={`admin-status-badge status-${inquiry.status}`}>
                  <i />{statusLabel(inquiry.status)}
                </span>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium' }).format(date)
}

function statusLabel(status: AdminInquiry['status']) {
  const labels = {
    pending: 'Pendiente',
    in_progress: 'En proceso',
    responded: 'Respondida',
    closed: 'Cerrada',
  }
  return labels[status]
}
