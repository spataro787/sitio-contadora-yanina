import { useEffect, useState } from 'react'
import { ArrowRight, CalendarDays, ClipboardList, Layers3 } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  getAdminInquiries,
  type AdminInquiry,
} from '../../services/apiClient'

export function AdminDashboard() {
  const { admin, expireSession } = useAuth()
  const [recentInquiries, setRecentInquiries] = useState<AdminInquiry[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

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

  const displayName = admin?.name?.trim() || admin?.email || 'Administradora'

  return (
    <div className="admin-home-page">
      <section className="admin-welcome-panel">
        <div>
          <p className="admin-eyebrow">ESPACIO DE GESTIÓN PROFESIONAL</p>
          <h1>Bienvenida, {displayName}</h1>
          <p>Desde aquí podés revisar las consultas recibidas y mantener actualizado tu catálogo de servicios.</p>
        </div>
        <div className="admin-welcome-mark" aria-hidden="true">YS</div>
      </section>

      <section className="admin-shortcuts" aria-label="Accesos directos">
        <Link to="/admin/inquiries" className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><ClipboardList size={20} /></span>
          <span><strong>Consultas</strong><small>Revisá mensajes y estados de seguimiento</small></span>
          <ArrowRight size={17} />
        </Link>
        <Link to="/admin/services" className="admin-shortcut-card">
          <span className="admin-shortcut-icon"><Layers3 size={20} /></span>
          <span><strong>Servicios</strong><small>Administrá el catálogo profesional</small></span>
          <ArrowRight size={17} />
        </Link>
      </section>

      <section className="admin-recent-section" aria-labelledby="admin-recent-title">
        <div className="admin-home-section-heading">
          <div>
            <p className="admin-eyebrow">ACTIVIDAD REAL</p>
            <h2 id="admin-recent-title">Consultas recientes</h2>
          </div>
          <Link to="/admin/inquiries" className="admin-text-link">Ver todas <ArrowRight size={15} /></Link>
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
