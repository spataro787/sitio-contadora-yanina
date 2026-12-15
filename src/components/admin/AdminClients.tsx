import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileClock,
  Plus,
  RefreshCw,
  Users,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  createAdminClient,
  createOfficialTaxDueDateSuggestion,
  createClientTaxObligations,
  createTestFixtureTaxDueDateSuggestion,
  createTaxObligationPeriod,
  getTaxObligationPeriodHistory,
  getAdminClients,
  getClientTaxObligations,
  updateTaxObligationPeriod,
  updateArcaObligationMapping,
  updateAdminClient,
  type AdminClient,
  type AdminTaxObligation,
  type AdminTaxObligationHistory,
  type AdminTaxObligationPeriod,
  type AdminTaxObligationPeriodStatus,
} from '../../services/apiClient'
import { kanquiTaxObligations } from '../../data/kanquiTaxObligations'

const CLIENTS_PER_PAGE = 50

type ClientDraft = { name: string; cuit: string; email: string; phone: string }

const emptyClientDraft: ClientDraft = { name: '', cuit: '', email: '', phone: '' }

export function AdminClients() {
  const { expireSession } = useAuth()
  const [clients, setClients] = useState<AdminClient[]>([])
  const [selectedClientId, setSelectedClientId] = useState('')
  const [obligations, setObligations] = useState<AdminTaxObligation[]>([])
  const [page, setPage] = useState(1)
  const [loadingClients, setLoadingClients] = useState(true)
  const [loadingObligations, setLoadingObligations] = useState(false)
  const [savingClient, setSavingClient] = useState(false)
  const [savingObligations, setSavingObligations] = useState(false)
  const [clientFormOpen, setClientFormOpen] = useState(false)
  const [editingClient, setEditingClient] = useState(false)
  const [obligationFormOpen, setObligationFormOpen] = useState(false)
  const [clientDraft, setClientDraft] = useState<ClientDraft>(emptyClientDraft)
  const [obligationDraft, setObligationDraft] = useState({
    name: '',
    frequency: 'monthly' as AdminTaxObligation['frequency'],
    fiscalYearEndMonth: '',
  })
  const [listError, setListError] = useState('')
  const [detailError, setDetailError] = useState('')
  const [actionError, setActionError] = useState('')
  const [notice, setNotice] = useState('')
  const [reloadClientsKey, setReloadClientsKey] = useState(0)
  const [reloadObligationsKey, setReloadObligationsKey] = useState(0)

  const selectedClient = useMemo(
    () => clients.find((client) => client.id === selectedClientId) ?? null,
    [clients, selectedClientId],
  )

  useEffect(() => {
    let active = true
    setLoadingClients(true)
    setListError('')
    getAdminClients(page, CLIENTS_PER_PAGE, expireSession)
      .then((result) => {
        if (!active) return
        setClients(result)
        setSelectedClientId((current) =>
          result.some((client) => client.id === current) ? current : result[0]?.id ?? '',
        )
      })
      .catch((requestError: unknown) => {
        if (active) setListError(errorMessage(requestError, 'No se pudieron cargar los clientes.'))
      })
      .finally(() => { if (active) setLoadingClients(false) })
    return () => { active = false }
  }, [expireSession, page, reloadClientsKey])

  useEffect(() => {
    if (!selectedClientId) {
      setObligations([])
      setLoadingObligations(false)
      return
    }
    let active = true
    setLoadingObligations(true)
    setDetailError('')
    getClientTaxObligations(selectedClientId, expireSession)
      .then((result) => { if (active) setObligations(result) })
      .catch((requestError: unknown) => {
        if (!active) return
        setObligations([])
        setDetailError(errorMessage(requestError, 'No se pudieron cargar las obligaciones fiscales.'))
      })
      .finally(() => { if (active) setLoadingObligations(false) })
    return () => { active = false }
  }, [expireSession, selectedClientId, reloadObligationsKey])

  async function handleCreateClient(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingClient) return
    setSavingClient(true)
    setActionError('')
    setNotice('')
    try {
      const input = {
        name: clientDraft.name.trim(),
        cuit: clientDraft.cuit.trim() || null,
        email: clientDraft.email.trim() || null,
        phone: clientDraft.phone.trim() || null,
      }
      const client = editingClient && selectedClient
        ? await updateAdminClient(selectedClient.id, input, expireSession)
        : await createAdminClient(input, expireSession)
      setClientDraft(emptyClientDraft)
      setClientFormOpen(false)
      setEditingClient(false)
      setNotice(editingClient ? 'La ficha del cliente se actualizó.' : 'El cliente quedó registrado.')
      if (editingClient) {
        setClients((current) => current.map((item) => item.id === client.id ? client : item))
        setSelectedClientId(client.id)
      } else {
        setPage(1)
        setSelectedClientId(client.id)
        setReloadClientsKey((key) => key + 1)
      }
    } catch (requestError) {
      setActionError(errorMessage(requestError, 'No se pudo registrar el cliente.'))
    } finally {
      setSavingClient(false)
    }
  }

  function openClientForm() {
    setEditingClient(false)
    setClientDraft(emptyClientDraft)
    setClientFormOpen((open) => !open)
    setActionError('')
  }

  function openEditClientForm() {
    if (!selectedClient) return
    setEditingClient(true)
    setClientDraft({
      name: selectedClient.name,
      cuit: selectedClient.cuit ?? '',
      email: selectedClient.email ?? '',
      phone: selectedClient.phone ?? '',
    })
    setClientFormOpen(true)
    setActionError('')
  }

  async function handleCreateObligation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedClient || savingObligations) return
    setSavingObligations(true)
    setActionError('')
    setNotice('')
    try {
      await createClientTaxObligations(selectedClient.id, [{
        name: obligationDraft.name.trim(),
        frequency: obligationDraft.frequency,
        fiscalYearEndMonth: obligationDraft.frequency === 'annual' && obligationDraft.fiscalYearEndMonth
          ? Number(obligationDraft.fiscalYearEndMonth)
          : null,
      }], expireSession)
      setObligationDraft({ name: '', frequency: 'monthly', fiscalYearEndMonth: '' })
      setObligationFormOpen(false)
      setNotice('La obligación quedó registrada. Todavía no tiene períodos ni fechas.')
      setReloadObligationsKey((key) => key + 1)
    } catch (requestError) {
      setActionError(errorMessage(requestError, 'No se pudo registrar la obligación.'))
    } finally {
      setSavingObligations(false)
    }
  }

  async function addKanquiPackage() {
    if (!selectedClient || savingObligations) return
    const existing = new Set(obligations.map((obligation) => obligation.name.toLocaleLowerCase('es')))
    const missing = kanquiTaxObligations.filter(
      (obligation) => !existing.has(obligation.name.toLocaleLowerCase('es')),
    )
    if (missing.length === 0) {
      setNotice('Las ocho obligaciones indicadas ya están registradas para este cliente.')
      return
    }
    setSavingObligations(true)
    setActionError('')
    setNotice('')
    try {
      await createClientTaxObligations(selectedClient.id, missing, expireSession)
      setNotice('Se registraron las obligaciones indicadas. No se crearon períodos ni fechas.')
      setReloadObligationsKey((key) => key + 1)
    } catch (requestError) {
      setActionError(errorMessage(requestError, 'No se pudieron registrar las obligaciones. No se guardaron cambios parciales.'))
    } finally {
      setSavingObligations(false)
    }
  }

  function applyPeriod(period: AdminTaxObligationPeriod) {
    setObligations((current) => current.map((obligation) =>
      obligation.id !== period.obligationId
        ? obligation
        : {
            ...obligation,
            periods: [
              ...obligation.periods.filter((item) => item.id !== period.id),
              period,
            ].sort((left, right) => right.period.localeCompare(left.period)),
          },
    ))
  }

  const cuitIsKanqui = selectedClient?.cuit === '30718253426'

  return (
    <section className="admin-clients-page" aria-label="Administración de clientes">
      <div className="admin-page-heading admin-clients-heading">
        <div>
          <p className="admin-eyebrow">CARTERA PROFESIONAL</p>
          <h1>Clientes y obligaciones</h1>
          <p className="admin-page-description">Registrá clientes y organizá sus períodos fiscales sin completar fechas estimadas.</p>
        </div>
        <div className="admin-clients-heading-actions">
          <button type="button" className="admin-refresh-button" disabled={loadingClients} onClick={() => {
            setReloadClientsKey((key) => key + 1)
            setReloadObligationsKey((key) => key + 1)
          }}>
            <RefreshCw size={15} className={loadingClients ? 'is-spinning' : ''} /><span>Actualizar</span>
          </button>
          <button type="button" className="admin-create-service-button" onClick={openClientForm}>
            <Plus size={16} /> Nuevo cliente
          </button>
        </div>
      </div>

      {notice && <p className="admin-inline-notice" role="status"><Check size={15} />{notice}</p>}
      {actionError && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{actionError}</p>}
      {listError && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{listError}</p>}

      {clientFormOpen && (
        <form className="admin-client-form" onSubmit={(event) => void handleCreateClient(event)}>
          <div className="admin-client-form-heading">
            <div><p className="admin-eyebrow">{editingClient ? 'ACTUALIZACIÓN DE FICHA' : 'ALTA DE CLIENTE'}</p><h2>Datos de identificación</h2></div>
            <button type="button" className="admin-secondary-button" onClick={() => { setClientFormOpen(false); setEditingClient(false) }} disabled={savingClient}>Cancelar</button>
          </div>
          <div className="admin-client-form-grid">
            <label className="admin-tax-field">Nombre o razón social <span>*</span>
              <input required maxLength={180} value={clientDraft.name} onChange={(event) => setClientDraft((current) => ({ ...current, name: event.target.value }))} autoComplete="organization" disabled={savingClient} />
            </label>
            <label className="admin-tax-field">CUIT
              <input maxLength={15} value={clientDraft.cuit} onChange={(event) => setClientDraft((current) => ({ ...current, cuit: event.target.value }))} placeholder="30-71825342-6" inputMode="numeric" disabled={savingClient} />
            </label>
            <label className="admin-tax-field">Correo electrónico
              <input type="email" maxLength={254} value={clientDraft.email} onChange={(event) => setClientDraft((current) => ({ ...current, email: event.target.value }))} autoComplete="email" disabled={savingClient} />
            </label>
            <label className="admin-tax-field">Teléfono
              <input type="tel" maxLength={60} value={clientDraft.phone} onChange={(event) => setClientDraft((current) => ({ ...current, phone: event.target.value }))} autoComplete="tel" disabled={savingClient} />
            </label>
          </div>
          <p className="admin-client-form-note">Correo y teléfono son opcionales; no hace falta inventar datos para registrar una persona jurídica.</p>
          <div className="admin-client-form-actions">
            <button type="submit" className="admin-create-service-button" disabled={savingClient}>
              {savingClient ? 'Guardando...' : editingClient ? 'Guardar cambios' : 'Registrar cliente'}
            </button>
          </div>
        </form>
      )}

      <div className="admin-clients-workspace">
        <aside className="admin-clients-list-panel" aria-label="Listado de clientes">
          <div className="admin-clients-list-heading">
            <div><h2>Clientes</h2><span>{loadingClients ? 'Cargando...' : `${clients.length} en esta página`}</span></div>
            <div className="admin-client-pagination">
              <button type="button" aria-label="Página anterior" disabled={page <= 1 || loadingClients} onClick={() => setPage((value) => Math.max(1, value - 1))}><ChevronLeft size={16} /></button>
              <span>{page}</span>
              <button type="button" aria-label="Página siguiente" disabled={clients.length < CLIENTS_PER_PAGE || loadingClients} onClick={() => setPage((value) => value + 1)}><ChevronRight size={16} /></button>
            </div>
          </div>
          {loadingClients ? (
            <div className="admin-loading-state" role="status"><span className="admin-content-spinner" />Cargando clientes...</div>
          ) : listError && clients.length === 0 ? (
            <div className="admin-client-empty"><AlertCircle size={20} /><p>No se pudo cargar el listado.</p></div>
          ) : clients.length === 0 ? (
            <div className="admin-client-empty"><Users size={22} /><p>Todavía no hay clientes registrados.</p><span>Usá “Nuevo cliente” para crear la primera ficha.</span></div>
          ) : (
            <ul className="admin-client-list">
              {clients.map((client) => (
                <li key={client.id}>
                  <button type="button" className={`admin-client-list-item${selectedClientId === client.id ? ' is-selected' : ''}`} onClick={() => {
                    if (editingClient) {
                      setEditingClient(false)
                      setClientFormOpen(false)
                    }
                    setSelectedClientId(client.id)
                  }}>
                    <span className="admin-client-list-icon"><Users size={16} /></span>
                    <span className="admin-client-list-copy"><strong>{client.name}</strong><small>{client.cuit ? formatCuit(client.cuit) : 'CUIT no informado'}</small></span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>

        <div className="admin-client-detail">
          {!selectedClient ? (
            <div className="admin-client-detail-empty">
              <Users size={25} /><h2>Seleccioná un cliente</h2><p>La ficha fiscal aparecerá acá cuando elijas un cliente de la lista.</p>
            </div>
          ) : (
            <>
              <section className="admin-client-profile">
                <div>
                  <p className="admin-eyebrow">FICHA DEL CLIENTE</p>
                  <h2>{selectedClient.name}</h2>
                  <p className="admin-client-contact">{selectedClient.cuit ? `CUIT ${formatCuit(selectedClient.cuit)}` : 'CUIT no informado'}{selectedClient.email ? ` · ${selectedClient.email}` : ''}{selectedClient.phone ? ` · ${selectedClient.phone}` : ''}</p>
                </div>
                <div className="admin-client-profile-actions">
                  <span className="admin-client-since">Alta {formatDate(selectedClient.created_at)}</span>
                  <button type="button" className="admin-secondary-button" onClick={openEditClientForm}>Editar ficha</button>
                </div>
              </section>

              <section className="admin-tax-obligations-section" aria-labelledby="admin-tax-obligations-title">
                <div className="admin-tax-obligations-heading">
                  <div><p className="admin-eyebrow">SEGUIMIENTO FISCAL</p><h2 id="admin-tax-obligations-title">Obligaciones</h2></div>
                  <div className="admin-tax-obligation-actions">
                    {cuitIsKanqui && (
                      <button type="button" className="admin-secondary-button" disabled={savingObligations || loadingObligations} onClick={() => void addKanquiPackage()}>
                        <Plus size={15} /> {savingObligations ? 'Guardando...' : 'Agregar paquete KANQUI'}
                      </button>
                    )}
                    <button type="button" className="admin-create-service-button" onClick={() => { setObligationFormOpen((open) => !open); setActionError('') }}>
                      <Plus size={15} /> Nueva obligación
                    </button>
                  </div>
                </div>
                {cuitIsKanqui && <p className="admin-tax-helper">El paquete agrega las ocho obligaciones indicadas, sin crear períodos ni fechas.</p>}

                {obligationFormOpen && (
                  <form className="admin-obligation-form" onSubmit={(event) => void handleCreateObligation(event)}>
                    <label className="admin-tax-field">Obligación <span>*</span>
                      <input required maxLength={180} value={obligationDraft.name} onChange={(event) => setObligationDraft((current) => ({ ...current, name: event.target.value }))} disabled={savingObligations} />
                    </label>
                    <label className="admin-tax-field">Frecuencia
                      <select value={obligationDraft.frequency} onChange={(event) => {
                        const frequency = event.target.value
                        if (frequency !== 'monthly' && frequency !== 'annual') return
                        setObligationDraft((current) => ({ ...current, frequency, fiscalYearEndMonth: '' }))
                      }} disabled={savingObligations}>
                        <option value="monthly">Mensual</option><option value="annual">Anual</option>
                      </select>
                    </label>
                    {obligationDraft.frequency === 'annual' && (
                      <label className="admin-tax-field">Mes de cierre (opcional)
                        <select value={obligationDraft.fiscalYearEndMonth} onChange={(event) => setObligationDraft((current) => ({ ...current, fiscalYearEndMonth: event.target.value }))} disabled={savingObligations}>
                          <option value="">Sin especificar</option>
                          {Array.from({ length: 12 }, (_, index) => <option key={index + 1} value={index + 1}>{monthName(index + 1)}</option>)}
                        </select>
                      </label>
                    )}
                    <button type="submit" className="admin-create-service-button" disabled={savingObligations}>{savingObligations ? 'Guardando...' : 'Guardar obligación'}</button>
                  </form>
                )}

                {detailError && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{detailError}</p>}
                {loadingObligations ? (
                  <div className="admin-loading-state" role="status"><span className="admin-content-spinner" />Cargando obligaciones...</div>
                ) : detailError && obligations.length === 0 ? null : obligations.length === 0 ? (
                  <div className="admin-tax-empty"><FileClock size={23} /><p>Todavía no hay obligaciones fiscales registradas.</p><span>Podés agregar una obligación o cargar el paquete específico de KANQUI SAS.</span></div>
                ) : (
                  <div className="admin-tax-obligation-list">
                    {obligations.map((obligation) => (
                      <TaxObligationCard
                        key={obligation.id}
                        clientId={selectedClient.id}
                        clientName={selectedClient.name}
                        obligation={obligation}
                        expireSession={expireSession}
                        onPeriodSaved={applyPeriod}
                      />
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </section>
  )
}

function TaxObligationCard({
  clientId,
  clientName,
  obligation,
  expireSession,
  onPeriodSaved,
}: {
  clientId: string
  clientName: string
  obligation: AdminTaxObligation
  expireSession: () => void
  onPeriodSaved: (period: AdminTaxObligationPeriod) => void
}) {
  const [showNewPeriod, setShowNewPeriod] = useState(false)
  const [showArcaMapping, setShowArcaMapping] = useState(false)
  const [showOfficialEntry, setShowOfficialEntry] = useState(false)
  const [showFixtureForm, setShowFixtureForm] = useState(false)
  const [savingMapping, setSavingMapping] = useState(false)
  const [savingFixture, setSavingFixture] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [hasArcaMapping, setHasArcaMapping] = useState(Boolean(obligation.arcaTaxIdentifier))
  const [officialDraft, setOfficialDraft] = useState({
    period: '',
    suggestedDueDate: '',
    sourceUrl: '',
    consultedAt: '',
    sourceRecordKey: '',
    cuitEnding: '',
    sourceDescription: '',
    originalText: '',
  })
  const [mappingDraft, setMappingDraft] = useState({
    taxIdentifier: obligation.arcaTaxIdentifier ?? '',
    taxName: obligation.arcaTaxName ?? '',
    regime: obligation.arcaRegime ?? '',
    sourceUrl: obligation.arcaSourceUrl ?? '',
    requiresCuitEnding: obligation.arcaRequiresCuitEnding ?? false,
  })
  const [fixtureDraft, setFixtureDraft] = useState({
    period: '',
    suggestedDueDate: '',
    fixtureLabel: '',
  })

  async function saveArcaMapping(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingMapping) return
    setSavingMapping(true)
    setError('')
    setNotice('')
    try {
      await updateArcaObligationMapping(clientId, obligation.id, {
        taxIdentifier: mappingDraft.taxIdentifier.trim(),
        taxName: mappingDraft.taxName.trim(),
        regime: mappingDraft.regime.trim() || null,
        sourceUrl: mappingDraft.sourceUrl.trim(),
        requiresCuitEnding: mappingDraft.requiresCuitEnding,
      }, expireSession)
      setHasArcaMapping(true)
      setShowArcaMapping(false)
      setNotice('La correspondencia ARCA se guardó para esta obligación de este cliente.')
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudo guardar la correspondencia ARCA.'))
    } finally {
      setSavingMapping(false)
    }
  }

  async function saveFixture(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingFixture) return
    const match = obligation.frequency === 'monthly'
      ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(fixtureDraft.period)
      : /^(\d{4})$/.exec(fixtureDraft.period)
    if (!match || !fixtureDraft.suggestedDueDate || !fixtureDraft.fixtureLabel.trim()) {
      setError('Completá un período válido, una fecha de prueba y una etiqueta.')
      return
    }
    setSavingFixture(true)
    setError('')
    setNotice('')
    try {
      await createTestFixtureTaxDueDateSuggestion(clientId, obligation.id, {
        frequency: obligation.frequency,
        fiscalYear: Number(match[1]),
        fiscalMonth: obligation.frequency === 'monthly' ? Number(match[2]) : null,
        suggestedDueDate: fixtureDraft.suggestedDueDate,
        fixtureLabel: fixtureDraft.fixtureLabel.trim(),
      }, expireSession)
      setShowFixtureForm(false)
      setFixtureDraft({ period: '', suggestedDueDate: '', fixtureLabel: '' })
      setNotice('Fixture creado como PRUEBA — NO OFICIAL. No representa una fecha publicada por ARCA.')
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudo crear el fixture de prueba.'))
    } finally {
      setSavingFixture(false)
    }
  }

  async function saveOfficialSuggestion(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (savingFixture) return
    const match = obligation.frequency === 'monthly'
      ? /^(\d{4})-(0[1-9]|1[0-2])$/.exec(officialDraft.period)
      : /^(\d{4})$/.exec(officialDraft.period)
    if (!match || !hasArcaMapping || !mappingDraft.taxIdentifier.trim() || !mappingDraft.taxName.trim()) {
      setError('La obligación requiere una clasificación ARCA y un período válido.')
      return
    }
    if (
      !officialDraft.consultedAt ||
      Number.isNaN(new Date(officialDraft.consultedAt).getTime())
    ) {
      setError('Ingresá la fecha y hora real en que consultaste la fuente.')
      return
    }
    const cuitEnding = mappingDraft.requiresCuitEnding
      ? Number(officialDraft.cuitEnding)
      : null
    if (
      mappingDraft.requiresCuitEnding &&
      (!officialDraft.cuitEnding.trim() ||
        cuitEnding === null ||
        !Number.isInteger(cuitEnding) ||
        cuitEnding < 0 ||
        cuitEnding > 9)
    ) {
      setError('Ingresá la terminación de CUIT que corresponde a la consulta.')
      return
    }
    setSavingFixture(true)
    setError('')
    setNotice('')
    try {
      await createOfficialTaxDueDateSuggestion(clientId, obligation.id, {
        frequency: obligation.frequency,
        fiscalYear: Number(match[1]),
        fiscalMonth: obligation.frequency === 'monthly' ? Number(match[2]) : null,
        suggestedDueDate: officialDraft.suggestedDueDate,
        sourceUrl: officialDraft.sourceUrl.trim(),
        consultedAt: new Date(officialDraft.consultedAt).toISOString(),
        sourceRecordKey: officialDraft.sourceRecordKey.trim(),
        sourceTaxIdentifier: mappingDraft.taxIdentifier.trim(),
        sourceTaxName: mappingDraft.taxName.trim(),
        sourceDescription: officialDraft.sourceDescription.trim(),
        sourceData: {
          originalText: officialDraft.originalText.trim(),
          queriedTax: mappingDraft.taxName.trim(),
          period: officialDraft.period,
          dueDate: officialDraft.suggestedDueDate,
          cuitEnding,
        },
        cuitEnding,
      }, expireSession)
      setShowOfficialEntry(false)
      setOfficialDraft({
        period: '',
        suggestedDueDate: '',
        sourceUrl: '',
        consultedAt: '',
        sourceRecordKey: '',
        cuitEnding: '',
        sourceDescription: '',
        originalText: '',
      })
      setNotice('Sugerencia oficial registrada para revisión. La fuente y los datos consultados quedaron asociados.')
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudo registrar la consulta oficial.'))
    } finally {
      setSavingFixture(false)
    }
  }

  async function savePeriod(input: PeriodInput) {
    if (saving) return
    setSaving(true)
    setError('')
    try {
      const period = await createTaxObligationPeriod(clientId, obligation.id, input, expireSession)
      onPeriodSaved(period)
      setShowNewPeriod(false)
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudo registrar el período.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <article className="admin-tax-obligation-card">
      <header className="admin-tax-obligation-card-heading">
        <div>
          <h3>{obligation.name}</h3>
          <span>
            {obligation.frequency === 'monthly' ? 'Mensual' : 'Anual'}
            {obligation.fiscalYearEndMonth ? ` · cierre ${monthName(obligation.fiscalYearEndMonth)}` : ''}
            {' · '}{hasArcaMapping ? `ARCA: ${mappingDraft.taxName}` : 'Sin correspondencia ARCA'}
          </span>
        </div>
        <div className="admin-tax-obligation-card-actions">
          <button type="button" className="admin-secondary-button" onClick={() => { setShowArcaMapping((open) => !open); setError('') }}>
            {hasArcaMapping ? 'Editar correspondencia ARCA' : 'Clasificar para ARCA'}
          </button>
          <button type="button" className="admin-secondary-button" disabled={!hasArcaMapping} onClick={() => { setShowOfficialEntry((open) => !open); setError('') }}>
            Registrar consulta oficial
          </button>
          <button type="button" className="admin-secondary-button" onClick={() => { setShowFixtureForm((open) => !open); setError('') }}>
            Fixture PRUEBA — NO OFICIAL
          </button>
          <button type="button" className="admin-secondary-button" onClick={() => { setShowNewPeriod((open) => !open); setError('') }}><Plus size={14} /> Nuevo período</button>
        </div>
      </header>
      {error && <p className="admin-request-error" role="alert"><AlertCircle size={15} />{error}</p>}
      {notice && <p className="admin-inline-notice" role="status"><Check size={15} />{notice} <a href="/admin/arca-suggestions">Abrir Sugerencias ARCA</a></p>}
      {showArcaMapping && (
        <form className="admin-tax-period-form" onSubmit={(event) => void saveArcaMapping(event)}>
          <p className="admin-tax-helper admin-tax-observations">
            Completá esto sólo después de verificar la correspondencia con una fuente oficial. No se infiere el impuesto por el nombre de la obligación.
          </p>
          <label className="admin-tax-field">Identificador del impuesto <span>*</span>
            <input required maxLength={150} value={mappingDraft.taxIdentifier} onChange={(event) => setMappingDraft((current) => ({ ...current, taxIdentifier: event.target.value }))} disabled={savingMapping} />
          </label>
          <label className="admin-tax-field">Nombre oficial del impuesto <span>*</span>
            <input required maxLength={180} value={mappingDraft.taxName} onChange={(event) => setMappingDraft((current) => ({ ...current, taxName: event.target.value }))} disabled={savingMapping} />
          </label>
          <label className="admin-tax-field">Régimen (opcional)
            <input maxLength={180} value={mappingDraft.regime} onChange={(event) => setMappingDraft((current) => ({ ...current, regime: event.target.value }))} disabled={savingMapping} />
          </label>
          <label className="admin-tax-field admin-tax-observations">URL oficial de referencia <span>*</span>
            <input type="url" required maxLength={2048} value={mappingDraft.sourceUrl} onChange={(event) => setMappingDraft((current) => ({ ...current, sourceUrl: event.target.value }))} placeholder="https://www.arca.gob.ar/..." disabled={savingMapping} />
          </label>
          <label className="admin-tax-checkbox admin-tax-observations">
            <input type="checkbox" checked={mappingDraft.requiresCuitEnding} onChange={(event) => setMappingDraft((current) => ({ ...current, requiresCuitEnding: event.target.checked }))} disabled={savingMapping} />
            El vencimiento depende de la terminación del CUIT
          </label>
          <div className="admin-tax-period-form-actions">
            <button type="button" className="admin-secondary-button" onClick={() => setShowArcaMapping(false)} disabled={savingMapping}>Cancelar</button>
            <button type="submit" className="admin-create-service-button" disabled={savingMapping}>{savingMapping ? 'Guardando...' : 'Guardar correspondencia'}</button>
          </div>
        </form>
      )}
      {showOfficialEntry && (
        <form className="admin-tax-period-form" onSubmit={(event) => void saveOfficialSuggestion(event)}>
          <p className="admin-tax-helper admin-tax-observations">
            Carga manual supervisada: copiá los datos que verificaste en una página oficial. No se realiza ninguna consulta automática.
          </p>
          <label className="admin-tax-field">Período fiscal <span>*</span>
            <input required pattern={obligation.frequency === 'monthly' ? '(19[0-9]{2}|20[0-9]{2}|21[0-9]{2}|2200)-(0[1-9]|1[0-2])' : '(19[0-9]{2}|20[0-9]{2}|21[0-9]{2}|2200)'} placeholder={obligation.frequency === 'monthly' ? 'AAAA-MM' : 'AAAA'} value={officialDraft.period} onChange={(event) => setOfficialDraft((current) => ({ ...current, period: event.target.value }))} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">Fecha de vencimiento <span>*</span>
            <input required type="date" value={officialDraft.suggestedDueDate} onChange={(event) => setOfficialDraft((current) => ({ ...current, suggestedDueDate: event.target.value }))} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">URL específica oficial <span>*</span>
            <input required type="url" maxLength={2048} value={officialDraft.sourceUrl} onChange={(event) => setOfficialDraft((current) => ({ ...current, sourceUrl: event.target.value }))} placeholder="https://www.arca.gob.ar/..." disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">Fecha y hora real de consulta <span>*</span>
            <input required type="datetime-local" value={officialDraft.consultedAt} onChange={(event) => setOfficialDraft((current) => ({ ...current, consultedAt: event.target.value }))} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">Identificador de fila o referencia <span>*</span>
            <input required maxLength={500} value={officialDraft.sourceRecordKey} onChange={(event) => setOfficialDraft((current) => ({ ...current, sourceRecordKey: event.target.value }))} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field admin-tax-observations">Descripción de obligación según la fuente <span>*</span>
            <input required maxLength={1000} value={officialDraft.sourceDescription} onChange={(event) => setOfficialDraft((current) => ({ ...current, sourceDescription: event.target.value }))} disabled={savingFixture} />
          </label>
          {mappingDraft.requiresCuitEnding && (
            <label className="admin-tax-field">Terminación CUIT consultada <span>*</span>
              <input required type="number" min={0} max={9} step={1} value={officialDraft.cuitEnding} onChange={(event) => setOfficialDraft((current) => ({ ...current, cuitEnding: event.target.value }))} disabled={savingFixture} />
            </label>
          )}
          <label className="admin-tax-field admin-tax-observations">Texto original consultado <span>*</span>
            <textarea required maxLength={4000} rows={4} value={officialDraft.originalText} onChange={(event) => setOfficialDraft((current) => ({ ...current, originalText: event.target.value }))} disabled={savingFixture} />
          </label>
          <div className="admin-tax-period-form-actions">
            <button type="button" className="admin-secondary-button" onClick={() => setShowOfficialEntry(false)} disabled={savingFixture}>Cancelar</button>
            <button type="submit" className="admin-create-service-button" disabled={savingFixture}>{savingFixture ? 'Guardando...' : 'Registrar para revisión'}</button>
          </div>
        </form>
      )}
      {showFixtureForm && (
        <form className="admin-tax-period-form" onSubmit={(event) => void saveFixture(event)}>
          <p className="admin-arca-fixture-warning admin-tax-observations">
            PRUEBA — NO OFICIAL. La fecha ingresada es sólo un fixture y no constituye una fecha publicada por ARCA.
          </p>
          <label className="admin-tax-field">Etiqueta del fixture <span>*</span>
            <input required maxLength={120} value={fixtureDraft.fixtureLabel} onChange={(event) => setFixtureDraft((current) => ({ ...current, fixtureLabel: event.target.value }))} placeholder={`Prueba de ${clientName}`} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">Período de prueba <span>*</span>
            <input required pattern={obligation.frequency === 'monthly' ? '(19[0-9]{2}|20[0-9]{2}|21[0-9]{2}|2200)-(0[1-9]|1[0-2])' : '(19[0-9]{2}|20[0-9]{2}|21[0-9]{2}|2200)'} placeholder={obligation.frequency === 'monthly' ? 'AAAA-MM' : 'AAAA'} value={fixtureDraft.period} onChange={(event) => setFixtureDraft((current) => ({ ...current, period: event.target.value }))} disabled={savingFixture} />
          </label>
          <label className="admin-tax-field">Fecha de prueba <span>*</span>
            <input required type="date" value={fixtureDraft.suggestedDueDate} onChange={(event) => setFixtureDraft((current) => ({ ...current, suggestedDueDate: event.target.value }))} disabled={savingFixture} />
          </label>
          <div className="admin-tax-period-form-actions">
            <button type="button" className="admin-secondary-button" onClick={() => setShowFixtureForm(false)} disabled={savingFixture}>Cancelar</button>
            <button type="submit" className="admin-create-service-button" disabled={savingFixture}>{savingFixture ? 'Guardando...' : 'Crear fixture de prueba'}</button>
          </div>
        </form>
      )}
      {showNewPeriod && <PeriodForm frequency={obligation.frequency} saving={saving} onCancel={() => setShowNewPeriod(false)} onSubmit={(input) => void savePeriod(input)} />}
      {obligation.periods.length === 0 ? (
        <p className="admin-tax-no-periods">Sin períodos cargados. Las fechas y presentaciones permanecen vacías hasta que se informen.</p>
      ) : (
        <div className="admin-tax-period-list">
          {obligation.periods.map((period) => (
            <TaxPeriodRow key={period.id} clientId={clientId} period={period} expireSession={expireSession} onSaved={onPeriodSaved} />
          ))}
        </div>
      )}
    </article>
  )
}

type PeriodInput = {
  period: string
  dueDate: string | null
  presentedOn: string | null
  status: AdminTaxObligationPeriodStatus
  observations: string
}

function PeriodForm({
  frequency,
  saving,
  initial,
  onCancel,
  onSubmit,
}: {
  frequency: AdminTaxObligation['frequency']
  saving: boolean
  initial?: PeriodInput
  onCancel: () => void
  onSubmit: (input: PeriodInput) => void
}) {
  const [draft, setDraft] = useState<PeriodInput>(initial ?? {
    period: '',
    dueDate: null,
    presentedOn: null,
    status: 'pending',
    observations: '',
  })
  const fiscalYearPattern = '(19[0-9]{2}|20[0-9]{2}|21[0-9]{2}|2200)'
  const periodPattern = frequency === 'monthly'
    ? `${fiscalYearPattern}-(0[1-9]|1[0-2])`
    : fiscalYearPattern
  const [validationError, setValidationError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.status === 'presented' && !draft.presentedOn) {
      setValidationError('Para marcarlo como presentado, informá la fecha real de presentación.')
      return
    }
    if (draft.status !== 'presented' && draft.presentedOn) {
      setValidationError('Quitá la fecha de presentación o seleccioná el estado presentado.')
      return
    }
    setValidationError('')
    onSubmit(draft)
  }

  return (
    <form className="admin-tax-period-form" onSubmit={submit}>
      <label className="admin-tax-field">Período fiscal <span>*</span>
        <input required pattern={periodPattern} title={frequency === 'monthly' ? 'Usá el formato AAAA-MM.' : 'Usá el formato AAAA.'} placeholder={frequency === 'monthly' ? 'AAAA-MM' : 'AAAA'} value={draft.period} onChange={(event) => setDraft((current) => ({ ...current, period: event.target.value }))} disabled={saving} />
      </label>
      <label className="admin-tax-field">Vencimiento
        <input type="date" value={draft.dueDate ?? ''} onChange={(event) => setDraft((current) => ({ ...current, dueDate: event.target.value || null }))} disabled={saving} />
      </label>
      <label className="admin-tax-field">Presentación
        <input type="date" value={draft.presentedOn ?? ''} onChange={(event) => setDraft((current) => ({ ...current, presentedOn: event.target.value || null, status: event.target.value ? 'presented' : current.status === 'presented' ? 'pending' : current.status }))} disabled={saving} />
      </label>
      <label className="admin-tax-field">Estado
        <select value={draft.status} onChange={(event) => {
          const status = event.target.value
          if (status !== 'pending' && status !== 'in_progress' && status !== 'presented') return
          setDraft((current) => ({ ...current, status }))
        }} disabled={saving}>
          <option value="pending">Pendiente</option><option value="in_progress">En proceso</option><option value="presented">Presentado</option>
        </select>
      </label>
      <label className="admin-tax-field admin-tax-observations">Observaciones
        <textarea rows={2} maxLength={5000} value={draft.observations} onChange={(event) => setDraft((current) => ({ ...current, observations: event.target.value }))} disabled={saving} />
      </label>
      {validationError && <p className="admin-request-error" role="alert">{validationError}</p>}
      <div className="admin-tax-period-form-actions">
        <button type="button" className="admin-secondary-button" onClick={onCancel} disabled={saving}>Cancelar</button>
        <button type="submit" className="admin-create-service-button" disabled={saving}>{saving ? 'Guardando...' : initial ? 'Guardar cambios' : 'Registrar período'}</button>
      </div>
    </form>
  )
}

function TaxPeriodRow({
  clientId,
  period,
  expireSession,
  onSaved,
}: {
  clientId: string
  period: AdminTaxObligationPeriod
  expireSession: () => void
  onSaved: (period: AdminTaxObligationPeriod) => void
}) {
  const [editing, setEditing] = useState(false)
  const [historyOpen, setHistoryOpen] = useState(false)
  const [history, setHistory] = useState<AdminTaxObligationHistory[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  async function save(input: PeriodInput) {
    setSaving(true)
    setError('')
    try {
      const updated = await updateTaxObligationPeriod(clientId, period.id, input, expireSession)
      onSaved(updated)
      setHistory([])
      setEditing(false)
      setHistoryOpen(false)
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudieron guardar los cambios.'))
    } finally {
      setSaving(false)
    }
  }

  async function toggleHistory() {
    const next = !historyOpen
    setHistoryOpen(next)
    if (!next || history.length > 0) return
    setLoadingHistory(true)
    setError('')
    try {
      setHistory(await getTaxObligationPeriodHistory(clientId, period.id, expireSession))
    } catch (requestError) {
      setError(errorMessage(requestError, 'No se pudo cargar el historial.'))
    } finally {
      setLoadingHistory(false)
    }
  }

  const periodDraft: PeriodInput = {
    period: period.period,
    dueDate: period.dueDate,
    presentedOn: period.presentedOn,
    status: period.status,
    observations: period.observations,
  }

  return (
    <div className="admin-tax-period-row">
      <div className="admin-tax-period-summary">
        <div className="admin-tax-period-main">
          <strong>{period.period}</strong>
          {period.isTestFixture && <span className="admin-arca-fixture-warning">PRUEBA — NO OFICIAL</span>}
          <span className={`admin-tax-status status-${period.status}`}>{periodStatusLabel(period.status)}</span>
        </div>
        <div className="admin-tax-period-dates">
          <span>Vence: {period.dueDate ? formatDate(period.dueDate) : 'Sin informar'}</span>
          <span>Presentación: {period.presentedOn ? formatDate(period.presentedOn) : 'Sin informar'}</span>
        </div>
        {period.observations && <p className="admin-tax-period-observations">{period.observations}</p>}
        <div className="admin-tax-period-actions">
          <button type="button" className="admin-text-link" onClick={() => { setEditing((value) => !value); setError('') }}>{editing ? 'Cancelar edición' : 'Editar'}</button>
          <button type="button" className="admin-text-link" onClick={() => void toggleHistory()}><Clock3 size={13} /> {historyOpen ? 'Ocultar historial' : 'Historial'}</button>
        </div>
      </div>
      {error && <p className="admin-request-error" role="alert"><AlertCircle size={15} />{error}</p>}
      {editing && <PeriodForm frequency={period.frequency} saving={saving} initial={periodDraft} onCancel={() => setEditing(false)} onSubmit={(input) => void save(input)} />}
      {historyOpen && (
        <div className="admin-tax-history">
          {loadingHistory ? <p role="status">Cargando historial...</p> : history.length === 0 ? (
            <p><FileClock size={14} /> Todavía no hay modificaciones registradas.</p>
          ) : history.map((entry) => (
            <article key={entry.id}>
              <strong>{formatDateTime(entry.changedAt)}</strong>
              <span>{entry.changedByEmail} · {describeHistoryChange(entry.previousValues, entry.newValues)}</span>
            </article>
          ))}
        </div>
      )}
    </div>
  )
}

function formatCuit(value: string) {
  const digits = value.replace(/\D/g, '')
  return digits.length === 11 ? `${digits.slice(0, 2)}-${digits.slice(2, 10)}-${digits.slice(10)}` : value
}

function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split('-').map(Number)
  const date = new Date(Date.UTC(year!, month! - 1, day!))
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

function monthName(month: number) {
  return new Intl.DateTimeFormat('es-AR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2025, month - 1, 1)))
}

function periodStatusLabel(status: AdminTaxObligationPeriodStatus) {
  const labels = { pending: 'Pendiente', in_progress: 'En proceso', presented: 'Presentado' }
  return labels[status]
}

function describeHistoryChange(
  before: AdminTaxObligationHistory['previousValues'],
  after: AdminTaxObligationHistory['newValues'],
) {
  const labels: Array<[keyof typeof before, string, (value: string | null) => string]> = [
    ['period', 'Período', (value) => value ?? 'Sin informar'],
    ['dueDate', 'Vencimiento', formatOptionalDate],
    ['presentedOn', 'Presentación', formatOptionalDate],
    ['status', 'Estado', formatHistoryStatus],
    ['observations', 'Observaciones', (value) => value || 'Sin observaciones'],
  ]
  const changed = labels
    .filter(([key]) => before[key] !== after[key])
    .map(([key, label, format]) => `${label}: ${format(before[key])} → ${format(after[key])}`)
  return changed.join(' · ') || 'Se registró una modificación.'
}

function formatOptionalDate(value: string | null) {
  return value ? formatDate(value) : 'Sin informar'
}

function formatHistoryStatus(value: string | null) {
  if (value === 'pending' || value === 'in_progress' || value === 'presented') {
    return periodStatusLabel(value)
  }
  return 'Sin informar'
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiClientError ? error.message : fallback
}
