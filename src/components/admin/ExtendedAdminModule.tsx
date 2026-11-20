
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
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending', 'in_progress', 'waiting', 'completed', 'cancelled'] },
    { name: 'priority', label: 'Prioridad', type: 'select', required: true, options: ['low', 'normal', 'high', 'urgent'] },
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
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending', 'received', 'review', 'approved', 'rejected'] },
    { name: 'observations', label: 'Observaciones', type: 'textarea' },
  ],
  fees: [
    { name: 'clientId', label: 'Cliente', required: true, clientSelect: true },
    { name: 'concept', label: 'Concepto', required: true },
    { name: 'movementType', label: 'Tipo', type: 'select', required: true, options: ['charge', 'payment', 'credit', 'adjustment'] },
    { name: 'amount', label: 'Importe', type: 'number', required: true },
    { name: 'movementOn', label: 'Fecha', type: 'date', required: true },
    { name: 'period', label: 'Período' },
    { name: 'status', label: 'Estado', type: 'select', required: true, options: ['pending', 'paid', 'cancelled', 'partially_paid'] },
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

const labels: Record<string, string> = {
  title: 'Trabajo o trámite',
  workType: 'Tipo de trámite',
  responsible: 'Responsable',
  startedOn: 'Fecha de inicio',
  dueOn: 'Fecha límite',
  status: 'Estado',
  priority: 'Prioridad',
  observations: 'Observaciones',
  taxType: 'Impuesto',
  period: 'Período fiscal',
  purchases: 'Compras',
  sales: 'Ventas',
  fiscalDebit: 'Débito fiscal',
  fiscalCredit: 'Crédito fiscal',
  balance: 'Saldo',
  jurisdiction: 'Jurisdicción',
  taxableBase: 'Base imponible',
  advancePayment: 'Anticipo',
  employeeName: 'Empleado',
  position: 'Puesto',
  category: 'Categoría',
  agreement: 'Convenio colectivo',
  startDate: 'Inicio laboral',
  receivedOn: 'Fecha de recepción',
  concept: 'Concepto',
  movementType: 'Tipo de movimiento',
  amount: 'Importe',
  movementOn: 'Fecha',
  name: 'Nombre',
  triggerType: 'Evento disparador',
  actionType: 'Acción',
  frequency: 'Frecuencia',
  prompt: 'Consulta',
}

const translations: Record<string, string> = {
  pending: 'Pendiente',
  in_progress: 'En proceso',
  waiting: 'En espera',
  completed: 'Completado',
  cancelled: 'Cancelado',
  low: 'Baja',
  normal: 'Normal',
  high: 'Alta',
  urgent: 'Urgente',
  received: 'Recibido',
  review: 'En revisión',
  approved: 'Aprobado',
  rejected: 'Rechazado',
  paid: 'Pagado',
  partially_paid: 'Pago parcial',
  charge: 'Cargo',
  payment: 'Pago',
  credit: 'Crédito',
  adjustment: 'Ajuste',
}

function formatValue(value: unknown, fieldName: string): string {
  if (value === null || value === undefined || value === '') return 'No especificado'

  if (typeof value === 'boolean') return value ? 'Sí' : 'No'

  if (typeof value === 'number') {
    return ['amount', 'balance', 'purchases', 'sales', 'fiscalDebit', 'fiscalCredit', 'taxableBase', 'advancePayment'].includes(fieldName)
      ? new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS' }).format(value)
      : String(value)
  }

  if (typeof value === 'string') {
    if (translations[value]) return translations[value]

    if (/^\d{4}-\d{2}-\d{2}T/.test(value)) {
      return new Date(value).toLocaleDateString('es-AR')
    }

    return value
  }

  return String(value)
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
        .then((result) => {
          if (active) setRecords(Array.isArray(result.data) ? result.data : [result.data])
        })
        .catch((requestError) => {
          if (active) setError(requestError instanceof ApiClientError ? requestError.message : 'No se pudieron cargar los datos.')
        })
        .finally(() => {
          if (active) setLoading(false)
        })
    } else {
      setLoading(false)
    }

    return () => { active = false }
  }, [expireSession, reloadKey, resource?.path])

  useEffect(() => {
    let active = true

    if (fields.some((field) => field.clientSelect || field.clientEmployer)) {
      getCalendarClientOptions(expireSession)
        .then((result) => {
          if (active) setClients(result)
        })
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
      try {
        input.value = JSON.parse(String(input.value))
      } catch {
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
        setNotice('Los cambios se guardaron correctamente.')
      } else {
        await createExtendedAdminResource(resource.path, input, expireSession, resource.method)
        setNotice('El registro se guardó correctamente.')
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

  function getClientName(record: Record<string, unknown>) {
    const clientId = String(record.clientId ?? record.employerClientId ?? '')
    return clients.find((client) => client.id === clientId)?.name ?? ''
  }

  function getVisibleFields(record: Record<string, unknown>) {
    return fields.filter((field) => {
      if (['clientId', 'employerClientId'].includes(field.name)) return false
      if (field.fixedValue !== undefined) return false
      return record[field.name] !== undefined && record[field.name] !== null && record[field.name] !== ''
    })
  }

  return (
    <section aria-label={title}>
      <div className="admin-module-heading">
        <div>
          <p className="admin-eyebrow">PANEL ADMINISTRATIVO</p>
          <h1>{title}</h1>
        </div>

        {fields.length > 0 && (
          <button
            type="button"
            className="admin-submit-button"
            onClick={() => {
              setEditingRecord(null)
              setFormOpen(true)
              setNotice('')
            }}
          >
            <Plus size={16} />
            {actionLabel}
          </button>
        )}
      </div>

      <div className="admin-module-banner">
        <strong>{moduleKey === 'assistant' ? 'Asistente' : 'Información del módulo'}</strong>
        <span>
          {moduleKey === 'assistant'
            ? 'Las consultas se registran en el sistema. La conexión con un proveedor de inteligencia artificial todavía no está configurada.'
            : 'Administrá la información y consultá los registros guardados.'}
        </span>
      </div>

      {notice && <p className="admin-module-feedback" role="status">{notice}</p>}

      {error && (
        <p className="admin-request-error" role="alert">
          <AlertCircle size={16} />
          {error}
        </p>
      )}

      {clientError && (
        <p className="admin-request-error" role="alert">
          <AlertCircle size={16} />
          {clientError}
        </p>
      )}

      {formOpen && (
        <form
          className="admin-module-form"
          onSubmit={submit}
          key={String(editingRecord?.id ?? editingRecord?.key ?? 'new')}
        >
          {fields.map((field) => (
            <label key={field.name} className="admin-module-field">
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
                  {field.options?.map((option) => (
                    <option key={option} value={option}>
                      {translations[option] ?? option}
                    </option>
                  ))}
                </select>
              ) : field.clientSelect || field.clientEmployer ? (
                <select
                  name={field.name}
                  required={field.required}
                  defaultValue={String(editingRecord?.[field.name] ?? '')}
                >
                  <option value="" disabled={Boolean(field.required)}>Seleccionar cliente</option>
                  {clients.map((client) => (
                    <option key={client.id} value={client.id}>{client.name}</option>
                  ))}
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

          <div className="admin-module-form-actions">
            <button
              type="button"
              className="admin-secondary-button"
              onClick={() => {
                setFormOpen(false)
                setEditingRecord(null)
              }}
              disabled={saving}
            >
              Cancelar
            </button>

            <button type="submit" className="admin-submit-button" disabled={saving}>
              {saving ? 'Guardando...' : editingRecord ? 'Guardar cambios' : actionLabel}
            </button>
          </div>
        </form>
      )}

      <button
        type="button"
        className="admin-refresh-button"
        onClick={() => setReloadKey((key) => key + 1)}
        disabled={loading}
      >
        <RefreshCw size={15} />
        Actualizar
      </button>

      {loading ? (
        <p role="status">Cargando datos...</p>
      ) : error ? null : records.length === 0 ? (
        <section className="admin-module-empty">
          <h2>No hay registros cargados</h2>
          <p>Cuando agregues información, aparecerá en esta sección.</p>
        </section>
      ) : (
        <div className="admin-module-records">
          {records.map((item, index) => {
            const record = item as Record<string, unknown>
            const visibleFields = getVisibleFields(record)
            const clientName = getClientName(record)
            const recordTitle = String(
              record.title ??
              record.employeeName ??
              record.concept ??
              record.name ??
              record.period ??
              title
            )

            return (
              <article
                key={String(record.id ?? record.key ?? index)}
                className="admin-module-record-card"
              >
                <div className="admin-module-record-header">
                  <div>
                    <h2>{recordTitle}</h2>
                    {clientName && <p>{clientName}</p>}
                  </div>

                  {fields.length > 0 && moduleKey !== 'assistant' && moduleKey !== 'reports' && (
                    <button
                      type="button"
                      className="admin-secondary-button"
                      onClick={() => {
                        setEditingRecord(record)
                        setFormOpen(true)
                        setError('')
                        setNotice('')
                      }}
                    >
                      Editar
                    </button>
                  )}
                </div>

                <div className="admin-module-record-details">
                  {visibleFields.map((field) => (
                    <div key={field.name} className="admin-module-record-field">
                      <span>{labels[field.name] ?? field.label}</span>
                      <strong>{formatValue(record[field.name], field.name)}</strong>
                    </div>
                  ))}
                </div>
              </article>
            )
          })}
        </div>
      )}
    </section>
  )
}
