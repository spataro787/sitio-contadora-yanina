import { useState } from 'react'
import { CalendarDays, ChevronDown, Mail, Phone, UserRound } from 'lucide-react'
import type { AdminInquiry, InquiryStatus } from '../../services/apiClient'

const statusLabels: Record<InquiryStatus, string> = {
  pending: 'Pendiente',
  in_progress: 'En proceso',
  responded: 'Respondida',
  closed: 'Cerrada',
}

const statuses: InquiryStatus[] = ['pending', 'in_progress', 'responded', 'closed']

export function InquiryList({
  inquiries,
  updatingIds,
  onStatusChange,
}: {
  inquiries: AdminInquiry[]
  updatingIds: ReadonlySet<string>
  onStatusChange: (inquiry: AdminInquiry, status: InquiryStatus) => void
}) {
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(new Set())

  function toggleExpanded(id: string) {
    setExpandedIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  return (
    <div className="admin-inquiry-list">
      {inquiries.map((inquiry) => {
        const expanded = expandedIds.has(inquiry.id)
        const updating = updatingIds.has(inquiry.id)
        return (
          <article className="admin-inquiry-card" key={inquiry.id}>
            <div className="admin-inquiry-topline">
              <span className={`admin-status-badge status-${inquiry.status}`}>
                <i />{statusLabels[inquiry.status]}
              </span>
              <time dateTime={inquiry.created_at}>
                <CalendarDays size={14} />{formatDate(inquiry.created_at)}
              </time>
            </div>
            <div className="admin-inquiry-main">
              <div className="admin-inquiry-copy">
                <h3>{inquiry.subject}</h3>
                <p className="admin-inquiry-client"><UserRound size={15} />{inquiry.client_name}</p>
                <div className="admin-inquiry-contact">
                  <a href={`mailto:${encodeURIComponent(inquiry.client_email)}`}><Mail size={14} />{inquiry.client_email}</a>
                  <a href={`tel:${inquiry.client_phone.replace(/[^\d+]/g, '')}`}><Phone size={14} />{inquiry.client_phone}</a>
                </div>
                <button
                  type="button"
                  className="admin-message-toggle"
                  aria-expanded={expanded}
                  onClick={() => toggleExpanded(inquiry.id)}
                >
                  {expanded ? 'Ocultar mensaje' : 'Ver mensaje'}
                  <ChevronDown size={14} className={expanded ? 'is-rotated' : ''} />
                </button>
                {expanded && <p className="admin-inquiry-message">{inquiry.message}</p>}
              </div>
              <div className="admin-inquiry-actions">
                <label htmlFor={`status-${inquiry.id}`}>Estado</label>
                <div className="admin-status-select-wrap">
                  <select
                    id={`status-${inquiry.id}`}
                    value={inquiry.status}
                    disabled={updatingIds.size > 0}
                    onChange={(event) => {
                      const status = event.target.value
                      if (isInquiryStatus(status)) onStatusChange(inquiry, status)
                    }}
                    aria-label={`Cambiar estado de la consulta: ${inquiry.subject}`}
                  >
                    {statuses.map((status) => <option value={status} key={status}>{statusLabels[status]}</option>)}
                  </select>
                  <ChevronDown size={14} />
                </div>
                {updating && <span className="admin-updating-label">Actualizando...</span>}
              </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}

function isInquiryStatus(value: string): value is InquiryStatus {
  return value === 'pending' || value === 'in_progress' || value === 'responded' || value === 'closed'
}

function formatDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}
