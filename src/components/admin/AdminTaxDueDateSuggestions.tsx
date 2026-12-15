import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  Clock3,
  ExternalLink,
  FileClock,
  History,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  confirmTaxDueDateSuggestion,
  getTaxDueDateSuggestion,
  getTaxDueDateSuggestionEvents,
  getTaxDueDateSuggestions,
  rejectTaxDueDateSuggestion,
  type AdminTaxDueDateSuggestion,
  type AdminTaxDueDateSuggestionEvent,
  type AdminTaxDueDateSuggestionStatus,
} from '../../services/apiClient'

type SuggestionFilter = 'all' | AdminTaxDueDateSuggestionStatus
type ReviewAction = 'confirm' | 'reject'

const statusLabels: Record<AdminTaxDueDateSuggestionStatus, string> = {
  pending: 'Pendiente',
  confirmed: 'Confirmada',
  rejected: 'Rechazada',
  superseded: 'Reemplazada',
}

const eventLabels: Record<AdminTaxDueDateSuggestionEvent['eventType'], string> = {
  created: 'Sugerencia creada',
  confirmed: 'Sugerencia confirmada',
  rejected: 'Sugerencia rechazada',
  superseded: 'Sugerencia reemplazada',
  reopened: 'Sugerencia reactivada',
  source_updated: 'Fuente y consulta actualizadas',
}

export function AdminTaxDueDateSuggestions() {
  const { expireSession } = useAuth()
  const [filter, setFilter] = useState<SuggestionFilter>('pending')
  const [includeTestFixtures, setIncludeTestFixtures] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [suggestions, setSuggestions] = useState<AdminTaxDueDateSuggestion[]>([])
  const [selectedId, setSelectedId] = useState('')
  const [selected, setSelected] = useState<AdminTaxDueDateSuggestion | null>(null)
  const [events, setEvents] = useState<AdminTaxDueDateSuggestionEvent[]>([])
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState('')
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [historyError, setHistoryError] = useState('')
  const [reviewAction, setReviewAction] = useState<ReviewAction | null>(null)
  const [reviewNotes, setReviewNotes] = useState('')
  const [reviewBusy, setReviewBusy] = useState(false)
  const [reviewError, setReviewError] = useState('')
  const [conflictMessage, setConflictMessage] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    setLoading(true)
    setListError('')
    setSelectedId('')
    setSelected(null)
    setEvents([])
    setDetailError('')
    setHistoryError('')
    setNotice('')
    setConflictMessage('')

    getTaxDueDateSuggestions(
      filter === 'all' ? { includeTestFixtures } : { status: filter, includeTestFixtures },
      expireSession,
    )
      .then((result) => {
        if (active) setSuggestions(result)
      })
      .catch((error: unknown) => {
        if (active) {
          setSuggestions([])
          setListError(errorMessage(error, 'No se pudieron cargar las sugerencias ARCA.'))
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => { active = false }
  }, [expireSession, filter, includeTestFixtures, refreshKey])

  useEffect(() => {
    if (!selectedId) return

    let active = true
    setDetailLoading(true)
    setSelected(null)
    setEvents([])
    setDetailError('')
    setHistoryError('')
    setReviewError('')
    setConflictMessage('')

    getTaxDueDateSuggestion(selectedId, expireSession)
      .then((result) => {
        if (active) setSelected(result)
      })
      .catch((error: unknown) => {
        if (active) setDetailError(errorMessage(error, 'No se pudo cargar el detalle de la sugerencia.'))
      })
      .finally(() => {
        if (active) setDetailLoading(false)
      })

    getTaxDueDateSuggestionEvents(selectedId, expireSession)
      .then((result) => {
        if (active) setEvents(result)
      })
      .catch((error: unknown) => {
        if (active) setHistoryError(errorMessage(error, 'No se pudo cargar el historial de eventos.'))
      })

    return () => { active = false }
  }, [expireSession, selectedId])

  async function refreshHistory(suggestionId: string) {
    try {
      const result = await getTaxDueDateSuggestionEvents(suggestionId, expireSession)
      setEvents(result)
      setHistoryError('')
    } catch (error) {
      setHistoryError(errorMessage(error, 'La operación se guardó, pero no se pudo actualizar el historial.'))
    }
  }

  async function submitReview() {
    if (!selected || !reviewAction || reviewBusy) return
    setReviewBusy(true)
    setReviewError('')
    setConflictMessage('')

    try {
      const updated = reviewAction === 'confirm'
        ? await confirmTaxDueDateSuggestion(selected.id, expireSession)
        : await rejectTaxDueDateSuggestion(selected.id, reviewNotes.trim(), expireSession)

      setSelected(updated)
      setSuggestions((current) => current.filter((item) => item.id !== updated.id))
      setReviewAction(null)
      setReviewNotes('')
      setNotice(
        reviewAction === 'confirm'
          ? 'La sugerencia quedó confirmada y su período fue actualizado.'
          : 'La sugerencia quedó rechazada. No se modificaron períodos fiscales.',
      )
      await refreshHistory(updated.id)
    } catch (error) {
      const message = errorMessage(error, 'No se pudo completar la revisión.')
      if (error instanceof ApiClientError && error.code === 'TAX_OBLIGATION_PERIOD_CONFLICT') {
        setConflictMessage(message)
      } else {
        setReviewError(message)
      }
    } finally {
      setReviewBusy(false)
    }
  }

  function openReview(action: ReviewAction) {
    setReviewAction(action)
    setReviewNotes('')
    setReviewError('')
    setConflictMessage('')
  }

  return (
    <div className="admin-arca-page">
      <header className="admin-arca-heading">
        <div>
          <p className="admin-eyebrow">REVISIÓN DE VENCIMIENTOS OFICIALES</p>
          <h1>Sugerencias ARCA</h1>
          <p>Revisá la fuente y el período antes de confirmar una fecha sugerida.</p>
        </div>
        <button
          type="button"
          className="admin-refresh-button"
          onClick={() => setRefreshKey((current) => current + 1)}
          disabled={loading}
          aria-label="Actualizar sugerencias"
        >
          <RefreshCw size={15} className={loading ? 'is-spinning' : undefined} />
          Actualizar
        </button>
      </header>

      {notice && (
        <div className="admin-inline-notice" role="status">
          <Check size={16} /> {notice}
        </div>
      )}

      <section className="admin-arca-filters" aria-label="Filtros de sugerencias">
        <label htmlFor="arca-status-filter">Estado</label>
        <select
          id="arca-status-filter"
          value={filter}
          onChange={(event) => setFilter(event.target.value as SuggestionFilter)}
        >
          <option value="pending">Pendientes</option>
          <option value="confirmed">Confirmadas</option>
          <option value="rejected">Rechazadas</option>
          <option value="superseded">Reemplazadas</option>
          <option value="all">Todos los estados</option>
        </select>
        <label className="admin-arca-fixture-filter">
          <input
            type="checkbox"
            checked={includeTestFixtures}
            onChange={(event) => setIncludeTestFixtures(event.target.checked)}
          />
          Incluir fixtures PRUEBA — NO OFICIAL
        </label>
      </section>

      {listError && (
        <p className="admin-request-error" role="alert">
          <AlertCircle size={16} /> {listError}
        </p>
      )}

      <div className="admin-arca-workspace">
        <section className="admin-arca-list-panel" aria-labelledby="arca-list-title">
          <div className="admin-arca-panel-heading">
            <div>
              <h2 id="arca-list-title">Sugerencias</h2>
              {!loading && <span>{suggestions.length} resultado{suggestions.length === 1 ? '' : 's'}</span>}
            </div>
          </div>

          {loading ? (
            <div className="admin-loading-state" role="status">
              <span className="admin-content-spinner" /> Cargando sugerencias...
            </div>
          ) : listError ? null : suggestions.length === 0 ? (
            <div className="admin-empty-state admin-arca-empty">
              <span className="admin-empty-icon"><FileClock size={23} /></span>
              <h3>No hay sugerencias para mostrar</h3>
              <p>
                {filter === 'pending'
                  ? 'No hay sugerencias pendientes de revisión.'
                  : 'Probá otro filtro de estado.'}
              </p>
            </div>
          ) : (
            <ul className="admin-arca-list">
              {suggestions.map((suggestion) => (
                <li key={suggestion.id}>
                  <button
                    type="button"
                    className={`admin-arca-list-item${selectedId === suggestion.id ? ' is-selected' : ''}`}
                    onClick={() => {
                      setSelectedId(suggestion.id)
                      setNotice('')
                    }}
                    aria-current={selectedId === suggestion.id ? 'true' : undefined}
                    aria-label={`Ver detalle: ${suggestion.obligationName}, ${suggestion.clientName}`}
                  >
                    <span className="admin-arca-list-copy">
                      <strong>{suggestion.obligationName}</strong>
                      <span>{suggestion.clientName}</span>
                      <small>
                        {suggestion.frequency === 'monthly' ? 'Mensual' : 'Anual'} · {formatFiscalPeriod(suggestion)}
                      </small>
                      <small>Vence {formatDate(suggestion.suggestedDueDate)}</small>
                      <small>
                        {suggestion.source === 'test_fixture'
                          ? 'PRUEBA — NO OFICIAL'
                          : 'ARCA oficial'}
                        {' · Consultada '}{formatDateTime(suggestion.consultedAt)}
                      </small>
                    </span>
                    <span className={`admin-arca-status status-${suggestion.status}`}>
                      {statusLabels[suggestion.status]}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="admin-arca-detail-panel" aria-labelledby="arca-detail-title">
          {!selectedId ? (
            <div className="admin-client-detail-empty">
              <FileClock size={25} />
              <h2 id="arca-detail-title">Seleccioná una sugerencia</h2>
              <p>El detalle y el historial de revisión aparecerán acá.</p>
            </div>
          ) : detailLoading ? (
            <div className="admin-loading-state" role="status">
              <span className="admin-content-spinner" /> Cargando detalle...
            </div>
          ) : detailError ? (
            <p className="admin-request-error" role="alert"><AlertCircle size={16} /> {detailError}</p>
          ) : selected ? (
            <SuggestionDetail
              suggestion={selected}
              events={events}
              historyError={historyError}
              onConfirm={() => openReview('confirm')}
              onReject={() => openReview('reject')}
            />
          ) : null}
        </section>
      </div>

      {reviewAction && selected && (
        <div className="admin-arca-dialog-backdrop">
          <section
            className="admin-arca-review-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="arca-review-title"
          >
            <button
              className="admin-arca-dialog-close"
              type="button"
              aria-label="Cerrar"
              onClick={() => setReviewAction(null)}
              disabled={reviewBusy}
            >
              <X size={18} />
            </button>
            <p className="admin-eyebrow">
              {reviewAction === 'confirm' ? 'CONFIRMACIÓN' : 'RECHAZO'}
            </p>
            <h2 id="arca-review-title">
              {reviewAction === 'confirm' ? 'Confirmar sugerencia' : 'Rechazar sugerencia'}
            </h2>
            <p className="admin-arca-review-summary">
              <strong>{selected.obligationName}</strong> · {selected.clientName}<br />
              Período {formatFiscalPeriod(selected)} · Fecha sugerida {formatDate(selected.suggestedDueDate)}
            </p>
            {selected.source === 'test_fixture' && (
              <p className="admin-arca-fixture-warning">
                PRUEBA — NO OFICIAL. Esta acción sólo valida el flujo de revisión en la base de revisión.
              </p>
            )}
            {reviewAction === 'confirm' ? (
              <p className="admin-arca-protection-note">
                La fecha sólo se aplicará si el período no tiene una fecha manual diferente.
                Una fecha existente no será sobrescrita.
              </p>
            ) : (
              <label className="admin-arca-notes">
                Notas de revisión (opcional)
                <textarea
                  value={reviewNotes}
                  maxLength={5000}
                  rows={4}
                  onChange={(event) => setReviewNotes(event.target.value)}
                  disabled={reviewBusy}
                />
                <small>{reviewNotes.length}/5000</small>
              </label>
            )}
            {conflictMessage && (
              <p className="admin-arca-conflict" role="alert">
                <ShieldAlert size={18} />
                <span><strong>Conflicto de fecha.</strong> {conflictMessage} La sugerencia sigue pendiente.</span>
              </p>
            )}
            {reviewError && <p className="admin-request-error" role="alert"><AlertCircle size={16} /> {reviewError}</p>}
            <div className="admin-arca-dialog-actions">
              <button
                type="button"
                className="admin-secondary-button"
                onClick={() => setReviewAction(null)}
                disabled={reviewBusy}
              >
                Cancelar
              </button>
              <button
                type="button"
                className={reviewAction === 'confirm' ? 'admin-create-service-button' : 'admin-arca-reject-button'}
                onClick={() => void submitReview()}
                disabled={reviewBusy}
              >
                {reviewBusy
                  ? 'Guardando...'
                  : reviewAction === 'confirm'
                    ? 'Confirmar vencimiento'
                    : 'Rechazar sugerencia'}
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  )
}

function SuggestionDetail({
  suggestion,
  events,
  historyError,
  onConfirm,
  onReject,
}: {
  suggestion: AdminTaxDueDateSuggestion
  events: AdminTaxDueDateSuggestionEvent[]
  historyError: string
  onConfirm: () => void
  onReject: () => void
}) {
  return (
    <div className="admin-arca-detail">
      <header className="admin-arca-detail-heading">
        <div>
          <p className="admin-eyebrow">DETALLE DE SUGERENCIA</p>
          <h2 id="arca-detail-title">{suggestion.obligationName}</h2>
          <p>{suggestion.clientName}</p>
        </div>
        <span className={`admin-arca-status status-${suggestion.status}`}>
          {statusLabels[suggestion.status]}
        </span>
      </header>

      <dl className="admin-arca-fields">
        <div><dt>Frecuencia</dt><dd>{suggestion.frequency === 'monthly' ? 'Mensual' : 'Anual'}</dd></div>
        <div><dt>Período fiscal</dt><dd>{formatFiscalPeriod(suggestion)}</dd></div>
        <div><dt>Fecha sugerida</dt><dd>{formatDate(suggestion.suggestedDueDate)}</dd></div>
        <div>
          <dt>Fuente</dt>
          <dd>
            {suggestion.source === 'test_fixture'
              ? 'PRUEBA — NO OFICIAL'
              : 'Registro manual de fuente oficial ARCA'}
          </dd>
        </div>
        {suggestion.sourceTaxIdentifier && (
          <div><dt>Identificador de impuesto</dt><dd>{suggestion.sourceTaxIdentifier}</dd></div>
        )}
        {suggestion.sourceTaxName && (
          <div><dt>Impuesto consultado</dt><dd>{suggestion.sourceTaxName}</dd></div>
        )}
        {suggestion.sourceDescription && (
          <div><dt>Obligación del cliente</dt><dd>{suggestion.sourceDescription}</dd></div>
        )}
        {suggestion.cuitEnding !== null && (
          <div><dt>Terminación CUIT consultada</dt><dd>{suggestion.cuitEnding}</dd></div>
        )}
        <div>
          <dt>URL de origen</dt>
          <dd><a href={suggestion.sourceUrl} target="_blank" rel="noreferrer">Consultar fuente <ExternalLink size={13} /></a></dd>
        </div>
        <div><dt>Consultada</dt><dd>{formatDateTime(suggestion.consultedAt)}</dd></div>
        {suggestion.sourceRecordKey && (
          <div><dt>Clave de origen</dt><dd>{suggestion.sourceRecordKey}</dd></div>
        )}
        {typeof suggestion.sourceData.fixtureLabel === 'string' && (
          <div><dt>Etiqueta de prueba</dt><dd>{suggestion.sourceData.fixtureLabel}</dd></div>
        )}
        {typeof suggestion.sourceData.originalText === 'string' && (
          <div className="admin-arca-field-wide">
            <dt>Texto original consultado</dt>
            <dd><pre className="admin-arca-source-text">{suggestion.sourceData.originalText}</pre></dd>
          </div>
        )}
        {suggestion.source === 'test_fixture' && (
          <div className="admin-arca-field-wide">
            <dt>Advertencia</dt>
            <dd className="admin-arca-fixture-warning">
              No oficial: esta sugerencia es un fixture de prueba y no corresponde a una publicación de ARCA.
            </dd>
          </div>
        )}
        {suggestion.reviewedAt && (
          <div><dt>Revisada</dt><dd>{formatDateTime(suggestion.reviewedAt)}</dd></div>
        )}
        {suggestion.reviewNotes && (
          <div className="admin-arca-field-wide"><dt>Notas</dt><dd>{suggestion.reviewNotes}</dd></div>
        )}
      </dl>

      {suggestion.status === 'pending' && (
        <div className="admin-arca-actions">
          <button type="button" className="admin-create-service-button" onClick={onConfirm}>
            <Check size={15} /> Confirmar sugerencia
          </button>
          <button type="button" className="admin-arca-reject-button" onClick={onReject}>
            Rechazar
          </button>
        </div>
      )}

      <section className="admin-arca-history" aria-labelledby="arca-history-title">
        <h3 id="arca-history-title"><History size={17} /> Historial de eventos</h3>
        {historyError ? (
          <p className="admin-request-error" role="alert"><AlertCircle size={16} /> {historyError}</p>
        ) : events.length === 0 ? (
          <p className="admin-arca-history-empty">No hay eventos de historial disponibles.</p>
        ) : (
          <ol>
            {events.map((event) => (
              <li key={event.id}>
                <span className="admin-arca-history-icon"><Clock3 size={15} /></span>
                <div>
                  <strong>{eventLabels[event.eventType]}</strong>
                  <small>
                    {statusLabelOrInitial(event.previousStatus)} → {statusLabels[event.newStatus]}
                    {' · '}{event.actorType === 'admin'
                      ? event.actorAdminEmail ?? 'Administradora'
                      : 'Sistema'}
                    {' · '}{formatDateTime(event.occurredAt)}
                  </small>
                  {typeof event.metadata.reviewNotes === 'string' && event.metadata.reviewNotes && (
                    <p>{event.metadata.reviewNotes}</p>
                  )}
                  {event.periodId && <small>Período vinculado: {event.periodId}</small>}
                  {event.relatedSuggestionId && <small>Sugerencia relacionada: {event.relatedSuggestionId}</small>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  )
}

function statusLabelOrInitial(status: AdminTaxDueDateSuggestionStatus | null) {
  return status ? statusLabels[status] : 'Sin estado previo'
}

function formatFiscalPeriod(suggestion: Pick<AdminTaxDueDateSuggestion, 'fiscalYear' | 'fiscalMonth'>) {
  return suggestion.fiscalMonth === null
    ? String(suggestion.fiscalYear)
    : `${suggestion.fiscalYear}-${String(suggestion.fiscalMonth).padStart(2, '0')}`
}

function formatDate(value: string) {
  const [year, month, day] = value.split('-').map(Number)
  const date = new Date(year!, month! - 1, day!, 12)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'long' }).format(date)
}

function formatDateTime(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-AR', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiClientError ? error.message : fallback
}
