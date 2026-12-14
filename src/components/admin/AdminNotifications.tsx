import { useEffect, useState } from 'react'
import { Bell, CalendarDays, Check, ChevronRight, RefreshCw } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  getAdminNotifications,
  markAdminNotificationRead,
  refreshAdminNotifications,
  type AdminNotification,
} from '../../services/apiClient'
import { formatArgentinaDate, formatArgentinaTime } from '../../utils/calendarDate'

export function AdminNotifications() {
  const { expireSession } = useAuth()
  const [notifications, setNotifications] = useState<AdminNotification[]>([])
  const [open, setOpen] = useState(false)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set())

  useEffect(() => {
    let active = true
    getAdminNotifications(expireSession)
      .then((result) => {
        if (active) setNotifications(result)
      })
      .catch((requestError: unknown) => {
        if (!active) return
        setError(requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudieron cargar las notificaciones.')
      })
    return () => { active = false }
  }, [expireSession])

  async function markRead(id: string) {
    if (busyIds.has(id)) return
    setBusyIds((current) => new Set(current).add(id))
    setError('')
    try {
      await markAdminNotificationRead(id, expireSession)
      setNotifications((current) => current.filter((notification) => notification.id !== id))
    } catch (requestError) {
      setError(requestError instanceof ApiClientError
        ? requestError.message
        : 'No se pudo actualizar la notificación.')
    } finally {
      setBusyIds((current) => {
        const next = new Set(current)
        next.delete(id)
        return next
      })
    }
  }

  async function refreshNotifications() {
    if (refreshing) return
    setRefreshing(true)
    setError('')
    try {
      setNotifications(await refreshAdminNotifications(expireSession))
    } catch (requestError) {
      setError(requestError instanceof ApiClientError
        ? requestError.message
        : 'No se pudieron actualizar los recordatorios.')
    } finally {
      setRefreshing(false)
    }
  }

  return (
    <div className="admin-notifications">
      <button
        type="button"
        className="admin-notifications-trigger"
        aria-label={`Notificaciones${notifications.length ? `, ${notifications.length} sin leer` : ''}`}
        aria-expanded={open}
        aria-controls="admin-notifications-popover"
        onClick={() => setOpen((value) => !value)}
      >
        <Bell size={18} />
        {notifications.length > 0 && <span className="admin-notifications-count">{notifications.length > 9 ? '9+' : notifications.length}</span>}
      </button>
      {open && (
        <section className="admin-notifications-popover" id="admin-notifications-popover" aria-label="Notificaciones pendientes">
          <header><strong>Recordatorios</strong><span>{notifications.length} sin leer</span></header>
          <button
            type="button"
            className="admin-notifications-refresh"
            onClick={() => void refreshNotifications()}
            disabled={refreshing}
          >
            <RefreshCw size={13} className={refreshing ? 'is-spinning' : undefined} />
            {refreshing ? 'Actualizando...' : 'Actualizar recordatorios'}
          </button>
          {error && <p role="alert" className="admin-notification-error">{error}</p>}
          {notifications.length === 0 ? (
            <p className="admin-notifications-empty">No tenés recordatorios pendientes.</p>
          ) : (
            <ul>
              {notifications.map((notification) => (
                <li key={notification.id}>
                  <CalendarDays size={16} aria-hidden="true" />
                  <div>
                    <strong>{notification.eventTitle}</strong>
                    <small>{formatArgentinaDate(notification.startsAt, { dateStyle: 'medium' })} · {formatArgentinaTime(notification.startsAt)}</small>
                  </div>
                  <button
                    type="button"
                    aria-label={`Marcar como leída: ${notification.eventTitle}`}
                    title="Marcar como leída"
                    disabled={busyIds.has(notification.id)}
                    onClick={() => void markRead(notification.id)}
                  ><Check size={16} /></button>
                </li>
              ))}
            </ul>
          )}
          <Link to="/admin/calendar" onClick={() => setOpen(false)}>Abrir agenda <ChevronRight size={15} /></Link>
        </section>
      )}
    </div>
  )
}
