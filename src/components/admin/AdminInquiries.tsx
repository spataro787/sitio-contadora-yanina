import { useCallback, useEffect, useRef, useState } from 'react'
import { AlertCircle, ChevronLeft, ChevronRight, Inbox, RefreshCw } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  getAdminInquiries,
  updateAdminInquiryStatus,
  type AdminInquiry,
  type InquiryStatus,
} from '../../services/apiClient'
import { InquiryFilters } from './InquiryFilters'
import { InquiryList } from './InquiryList'

const PAGE_SIZE = 20
type Filter = InquiryStatus | 'all'

export function AdminInquiries() {
  const { expireSession } = useAuth()
  const [filter, setFilter] = useState<Filter>('all')
  const [page, setPage] = useState(1)
  const [inquiries, setInquiries] = useState<AdminInquiry[]>([])
  const [pagination, setPagination] = useState({ page: 1, limit: PAGE_SIZE })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [updatingIds, setUpdatingIds] = useState<ReadonlySet<string>>(new Set())
  const [reloadKey, setReloadKey] = useState(0)
  const noticeTimeout = useRef<number | null>(null)

  const clearNotice = useCallback(() => {
    if (noticeTimeout.current !== null) window.clearTimeout(noticeTimeout.current)
  }, [])

  const showNotice = useCallback((message: string) => {
    clearNotice()
    setNotice(message)
    noticeTimeout.current = window.setTimeout(() => setNotice(''), 4500)
  }, [clearNotice])

  useEffect(() => clearNotice, [clearNotice])

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')

    getAdminInquiries(
      page,
      PAGE_SIZE,
      filter === 'all' ? null : filter,
      expireSession,
    ).then((result) => {
      if (!active) return
      setInquiries(result.data)
      setPagination(result.pagination)
    }).catch((requestError: unknown) => {
      if (!active) return
      setInquiries([])
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudieron cargar las consultas. Intentá nuevamente.',
      )
    }).finally(() => {
      if (active) setLoading(false)
    })

    return () => { active = false }
  }, [page, filter, expireSession, reloadKey])

  async function handleStatusChange(inquiry: AdminInquiry, status: InquiryStatus) {
    if (status === inquiry.status || updatingIds.has(inquiry.id)) return

    setUpdatingIds((current) => new Set(current).add(inquiry.id))
    setError('')
    try {
      const updated = await updateAdminInquiryStatus(inquiry.id, status, expireSession)
      showNotice('El estado de la consulta se actualizó correctamente.')
      if (filter !== 'all' && filter !== updated.status && inquiries.length === 1 && page > 1) {
        setPage((current) => current - 1)
      } else {
        setReloadKey((key) => key + 1)
      }
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudo actualizar el estado. Intentá nuevamente.',
      )
    } finally {
      setUpdatingIds((current) => {
        const next = new Set(current)
        next.delete(inquiry.id)
        return next
      })
    }
  }

  function changeFilter(nextFilter: Filter) {
    setFilter(nextFilter)
    setPage(1)
    setNotice('')
  }

  const canGoNext = inquiries.length === pagination.limit && pagination.limit > 0

  return (
    <section className="admin-inquiries-section" aria-label="Gestión de consultas">
      <div className="admin-page-heading">
        <div>
          <p className="admin-eyebrow">GESTIÓN Y SEGUIMIENTO</p>
          <h1>Consultas</h1>
          <p className="admin-page-description">Revisá los mensajes recibidos y actualizá su estado de seguimiento.</p>
        </div>
      </div>
      <div className="admin-metrics-unavailable">
        Los totales generales no están disponibles en esta API; no se muestran estadísticas de la página como totales globales.
      </div>
      <div className="admin-inquiries-toolbar">
        <InquiryFilters value={filter} disabled={loading || updatingIds.size > 0} onChange={changeFilter} />
        <button
          type="button"
          className="admin-refresh-button"
          disabled={loading || updatingIds.size > 0}
          onClick={() => setReloadKey((key) => key + 1)}
        >
          <RefreshCw size={15} className={loading ? 'is-spinning' : ''} />
          <span>Actualizar</span>
        </button>
      </div>

      {notice && <p className="admin-inline-notice" role="status">{notice}</p>}
      {error && (
        <div className="admin-request-error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
          {error.includes('conectar') && (
            <button type="button" onClick={() => setReloadKey((key) => key + 1)}>Reintentar</button>
          )}
        </div>
      )}

      <div className="admin-list-heading">
        <div>
          <h2>{filter === 'all' ? 'Todas las consultas' : `Consultas ${filterLabel(filter).toLowerCase()}`}</h2>
          {!loading && !error && inquiries.length > 0 && (
            <p>Página {pagination.page} · Hasta {pagination.limit} resultados por página</p>
          )}
        </div>
      </div>

      {loading ? (
        <div className="admin-loading-state" role="status">
          <span className="admin-content-spinner" />
          <span>Cargando consultas...</span>
        </div>
      ) : error ? (
        <div className="admin-empty-state">
          <AlertCircle size={25} />
          <h3>No se pudieron mostrar las consultas</h3>
          <p>Revisá la conexión con el servidor e intentá nuevamente.</p>
          <button type="button" className="admin-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>
            Reintentar
          </button>
        </div>
      ) : inquiries.length === 0 ? (
        <div className="admin-empty-state">
          <span className="admin-empty-icon"><Inbox size={25} /></span>
          <h3>No hay consultas para mostrar</h3>
          <p>{filter === 'all' ? 'Cuando recibas consultas, aparecerán en esta lista.' : 'No hay consultas con este estado en esta página.'}</p>
        </div>
      ) : (
        <InquiryList inquiries={inquiries} updatingIds={updatingIds} onStatusChange={handleStatusChange} />
      )}

      {!loading && !error && (
        <nav className="admin-pagination" aria-label="Paginación de consultas">
          <button
            type="button"
            className="admin-page-button"
            disabled={pagination.page <= 1 || updatingIds.size > 0}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            <ChevronLeft size={16} /> Anterior
          </button>
          <span>Página {pagination.page}</span>
          <button
            type="button"
            className="admin-page-button"
            disabled={!canGoNext || updatingIds.size > 0}
            onClick={() => setPage((current) => current + 1)}
          >
            Siguiente <ChevronRight size={16} />
          </button>
        </nav>
      )}
    </section>
  )
}

function filterLabel(filter: Filter) {
  if (filter === 'all') return 'Todas'
  const labels: Record<InquiryStatus, string> = {
    pending: 'Pendientes',
    in_progress: 'En proceso',
    responded: 'Respondidas',
    closed: 'Cerradas',
  }
  return labels[filter]
}
