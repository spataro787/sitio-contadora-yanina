import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { AlertCircle, Plus, RefreshCw } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  createExtendedAdminResource,
  getCalendarClientOptions,
  getExtendedAdminResource,
  updateExtendedAdminResource,
  type AdminCalendarClientOption,
} from '../../services/apiClient'

type Field = {
  name: string
  label: string
  type?: 'text' | 'textarea' | 'date' | 'number' | 'select'
  options?: string[]
  required?: boolean
  clientSelect?: boolean
  clientEmployer?: boolean
  fixedValue?: unknown
}

const fieldsByKey: Record<string, Field[]> = {
  work: [
    { name: 'clientId', label: 'Cliente', clientSelect: true },
    { name: 'title', label: 'Trabajo o trámite', required: true },
    { name: 'workType', label: 'Tipo de trámite' },
    { name: 'responsible', label: 'Responsable' },
    { name: 'startedOn', label: 'Fecha de inicio', type: 'date' },
    { name: 'dueOn', label: 'Fecha límite', type: 'date' },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending','in_progress','waiting','completed','cancelled'] },
    { name: 'priority', label: 'Prioridad', type: 'select', required: true, options: ['low','normal','high','urgent'] },
    { name: 'observations', label: 'Observaciones', type: 'textarea' },
  ],
  vat: [
    { name: 'clientId', label: 'Cliente', required: true, clientSelect: true },
    { name: 'taxType', label: 'Impuesto', type: 'select', required: true, options: ['IVA'], fixedValue: 'IVA' },
    { name: 'period', label: 'Período fiscal', required: true },
    { name: 'purchases', label: 'Compras', type: 'number' },
    { name: 'sales', label: 'Ventas', type: 'number' },
    { name: 'fiscalDebit', label: 'Débito fiscal', type: 'number' },
    { name: 'fiscalCredit', label: 'Crédito fiscal', type: 'number' },
    { name: 'balance', label: 'Saldo', type: 'number' },
    { name: 'observations', label: 'Observaciones', type: 'textarea' },
  ],
  grossIncome: [
    { name: 'clientId', label: 'Cliente', required: true, clientSelect: true },
    { name: 'taxType', label: 'Impuesto', type: 'select', required: true, options: ['Ingresos Brutos'], fixedValue: 'Ingresos Brutos' },
    { name: 'period', label: 'Período fiscal', required: true },
    { name: 'jurisdiction', label: 'Jurisdicción' },
    { name: 'taxableBase', label: 'Base imponible', type: 'number' },
    { name: 'advancePayment', label: 'Anticipo', type: 'number' },
    { name: 'balance', label: 'Saldo', type: 'number' },
    { name: 'observations', label: 'Observaciones', type: 'textarea' },
  ],
  payroll: [
    { name: 'employerClientId', label: 'Empleador', required: true, clientEmployer: true },
    { name: 'employeeName', label: 'Empleado', required: true },
    { name: 'position', label: 'Puesto' },
    { name: 'category', label: 'Categoría' },
    { name: 'agreement', label: 'Convenio colectivo' },
    { name: 'startDate', label: 'Inicio laboral', type: 'date' },
  ],
  documents: [
    { name: 'clientId', label: 'Cliente', required: true, clientSelect: true },
    { name: 'title', label: 'Nombre del documento', required: true },
    { name: 'category', label: 'Clasificación' },
    { name: 'period', label: 'Período' },
    { name: 'receivedOn', label: 'Fecha de recepción', type: 'date' },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending','received','review','approved','rejected'] },
    { name: 'observations', label: 'Observaciones', type: 'textarea' },
  ],
  fees: [
    { name: 'clientId', label: 'Cliente', required: true, clientSelect: true },
    { name: 'concept', label: 'Concepto', required: true },
    { name: 'movementType', label: 'Tipo', type: 'select', required: true, options: ['charge','payment','credit','adjustment'] },
    { name: 'amount', label: 'Importe', type: 'number', required: true },
    { name: 'movementOn', label: 'Fecha', type: 'date', required: true },
    { name: 'period', label: 'Período' },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending','paid','cancelled','partially_paid'] },
  ],
  automations: [
    { name: 'name', label: 'Nombre de la regla', required: true },
    { name: 'triggerType', label: 'Evento disparador', required: true },
    { name: 'actionType', label: 'Acción', required: true },
    { name: 'frequency', label: 'Frecuencia' },
  ],
  settings: [
    { name: 'key', label: 'Clave', required: true },
    { name: 'value', label: 'Valor JSON', type: 'textarea', required: true },
  ],
  assistant: [
    { name: 'prompt', label: 'Consulta autorizada', type: 'textarea', required: true },
  ],
}

const resourceByKey: Record<string, { path: string; method?: 'POST' | 'PUT' }> = {
  work: { path: 'work-items' },
  vat: { path: 'tax-liquidations', method: 'PUT' },
  grossIncome: { path: 'tax-liquidations', method: 'PUT' },
  payroll: { path: 'payroll/employees' },
  documents: { path: 'documents' },
  fees: { path: 'fees' },
  automations: { path: 'automations' },
  settings: { path: 'settings', method: 'PUT' },
  assistant: { path: 'assistant/interactions' },
  reports: { path: 'reports/summary' },
}

export function ExtendedAdminModule({ moduleKey, title }: { moduleKey: string; title: string }) {
  const { expireSession } = useAuth()
  const [records, setRecords] = useState<unknown[]>([])
  const [clients, setClients] = useState<AdminCalendarClientOption[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [clientError, setClientError] = useState('')
  const [notice, setNotice] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [editingRecord, setEditingRecord] = useState<Record<string, unknown> | null>(null)
  const [reloadKey, setReloadKey] = useState(0)
  const fields = fieldsByKey[moduleKey] ?? []
  const resource = resourceByKey[moduleKey]

  useEffect(() => {
    let active = true
    setLoading(true)
    setError('')
    if (resource) {
      getExtendedAdminResource(resource.path, expireSession)
        .then((result) => { if (active) setRecords(Array.isArray(result.data) ? result.data : [result.data]) })
        .catch((requestError) => {
          if (active) setError(requestError instanceof ApiClientError ? requestError.message : 'No se pudieron cargar los datos.')
        })
        .finally(() => { if (active) setLoading(false) })
    } else {
      setLoading(false)
    }
    return () => { active = false }
  }, [expireSession, reloadKey, resource?.path])

  useEffect(() => {
    let active = true
    if (fields.some((field) => field.clientSelect || field.clientEmployer)) {
      getCalendarClientOptions(expireSession)
        .then((result) => { if (active) setClients(result) })
        .catch((requestError) => {
          if (active) setClientError(requestError instanceof ApiClientError
            ? requestError.message
            : 'No se pudieron cargar los clientes para el formulario.')
        })
    }
    return () => { active = false }
  }, [expireSession, fields])

  const actionLabel = useMemo(() => ({
    work: 'Crear trabajo',
    vat: 'Cargar período de IVA',
    grossIncome: 'Cargar período de Ingresos Brutos',
    payroll: 'Agregar empleado',
    documents: 'Agregar documento',
    fees: 'Registrar movimiento',
    automations: 'Crear regla',
    settings: 'Guardar configuración',
    assistant: 'Enviar consulta',
  }[moduleKey] ?? 'Agregar registro'), [moduleKey])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!resource || saving) return
    const form = new FormData(event.currentTarget)
    const input: Record<string, unknown> = {}
    for (const field of fields) {
      const raw = String(form.get(field.name) ?? '').trim()
      if (field.fixedValue !== undefined) input[field.name] = field.fixedValue
      else if (field.type === 'number') {
        if (raw || editingRecord) input[field.name] = raw ? Number(raw) : null
      } else if (field.type === 'date' || field.clientSelect || field.clientEmployer) {
        if (raw || editingRecord) input[field.name] = raw || null
      } else if (raw || editingRecord) input[field.name] = raw
    }
    if (moduleKey === 'settings') {
      try { input.value = JSON.parse(String(input.value)) } catch {
        setError('El valor de configuración debe ser JSON válido.')
        return
      }
    }
    setSaving(true)
    setError('')
    setNotice('')
    try {
      if (editingRecord && moduleKey !== 'settings') {
        await updateExtendedAdminResource(resource.path, String(editingRecord.id), input, expireSession)
        setNotice('El servidor confirmó la modificación.')
      } else {
        await createExtendedAdminResource(resource.path, input, expireSession, resource.method)
        setNotice('El servidor confirmó la operación.')
      }
      setFormOpen(false)
      setEditingRecord(null)
      setReloadKey((key) => key + 1)
    } catch (requestError) {
      setError(requestError instanceof ApiClientError ? requestError.message : 'No se pudo guardar el registro.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <section aria-label={title}>
      <div className="demo-page-heading">
        <div><p className="admin-eyebrow">PANEL ADMINISTRATIVO · VISTA LOCAL</p><h1>{title}</h1></div>
        {fields.length > 0 && <button type="button" className="admin-submit-button" onClick={() => {
          setEditingRecord(null)
          setFormOpen(true)
        }}><Plus size={16} />{actionLabel}</button>}
      </div>
      <div className="demo-safety-banner">
        <strong>Datos reales</strong>
        <span>{moduleKey === 'assistant'
          ? 'La interacción se registra en el backend, pero no existe proveedor de IA conectado ni acceso fiscal automatizado.'
          : 'Las operaciones utilizan PostgreSQL mediante rutas protegidas.'}</span>
      </div>
      {notice && <p className="demo-inline-notice" role="status">{notice}</p>}
      {error && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{error}</p>}
      {clientError && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{clientError}</p>}
      {formOpen && (
        <form className="demo-form-modal" onSubmit={submit} key={String(editingRecord?.id ?? editingRecord?.key ?? 'new')}>
          {fields.map((field) => (
            <label key={field.name} className="demo-form-label">
              {field.label}{field.required && ' *'}
              {field.fixedValue !== undefined ? (
                <input value={String(field.fixedValue)} readOnly />
              ) : field.type === 'textarea' ? (
                <textarea
                  name={field.name}
                  required={field.required}
                  rows={3}
                  defaultValue={editingRecord
                    ? (field.name === 'value'
                      ? JSON.stringify(editingRecord[field.name] ?? null, null, 2)
                      : String(editingRecord[field.name] ?? ''))
                    : ''}
                />
              ) : field.type === 'select' ? (
                <select
                  name={field.name}
                  required={field.required}
                  defaultValue={String(editingRecord?.[field.name] ?? '')}
                >
                  <option value="" disabled>Seleccionar</option>
                  {field.options?.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              ) : field.clientSelect || field.clientEmployer ? (
                <select
                  name={field.name}
                  required={field.required}
                  defaultValue={String(editingRecord?.[field.name] ?? '')}
                >
                  <option value="" disabled={Boolean(field.required)}>Seleccionar cliente</option>
                  {clients.map((client) => <option key={client.id} value={client.id}>{client.name}</option>)}
                </select>
              ) : (
                <input
                  name={field.name}
                  type={field.type ?? 'text'}
                  required={field.required}
                  defaultValue={editingRecord
                    ? String(editingRecord[field.name] ?? '').slice(0, field.type === 'date' ? 10 : undefined)
                    : ''}
                />
              )}
            </label>
          ))}
          <div className="demo-form-actions">
            <button type="button" className="admin-secondary-button" onClick={() => {
              setFormOpen(false)
              setEditingRecord(null)
            }} disabled={saving}>Cancelar</button>
            <button type="submit" className="admin-submit-button" disabled={saving}>
              {saving ? 'Guardando...' : editingRecord ? 'Guardar cambios' : actionLabel}
            </button>
          </div>
        </form>
      )}
      <button type="button" className="admin-refresh-button" onClick={() => setReloadKey((key) => key + 1)} disabled={loading}><RefreshCw size={15} />Actualizar</button>
      {loading ? <p role="status">Cargando datos...</p> : error ? null : records.length === 0 ? (
        <section className="demo-empty-panel"><h2>No hay registros cargados</h2><p>La consulta al backend no devolvió información.</p></section>
      ) : (
        <div className="demo-empty-panel">
          {records.map((record, index) => (
            <article key={String((record as { id?: string; key?: string }).id ?? (record as { key?: string }).key ?? index)}>
              {fields.length > 0 && moduleKey !== 'assistant' && moduleKey !== 'reports' && (
                <button
                  type="button"
                  className="admin-secondary-button"
                  onClick={() => {
                    setEditingRecord(record as Record<string, unknown>)
                    setFormOpen(true)
                    setError('')
                  }}
                >
                  Editar
                </button>
              )}
              <pre>{JSON.stringify(record, null, 2)}</pre>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
