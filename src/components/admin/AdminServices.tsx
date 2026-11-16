import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { AlertCircle, Check, Edit3, Layers3, Plus, RefreshCw, X } from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import {
  ApiClientError,
  createAdminService,
  getAdminServices,
  setAdminServiceActive,
  updateAdminService,
  type AdminService,
} from '../../services/apiClient'

type ServiceDraft = { name: string; description: string }

export function AdminServices() {
  const { expireSession } = useAuth()
  const [services, setServices] = useState<AdminService[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editing, setEditing] = useState<AdminService | null>(null)
  const [isCreating, setIsCreating] = useState(false)
  const [draft, setDraft] = useState<ServiceDraft>({ name: '', description: '' })
  const [isSaving, setIsSaving] = useState(false)
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set())
  const [reloadKey, setReloadKey] = useState(0)

  const loadServices = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setServices(await getAdminServices(expireSession))
    } catch (requestError) {
      setError(
        requestError instanceof ApiClientError
          ? requestError.message
          : 'No se pudieron cargar los servicios.',
      )
    } finally {
      setLoading(false)
    }
  }, [expireSession])

  useEffect(() => { void loadServices() }, [loadServices, reloadKey])

  function openCreateForm() {
    setEditing(null)
    setDraft({ name: '', description: '' })
    setIsCreating(true)
    setError('')
    setNotice('')
  }

  function openEditForm(service: AdminService) {
    setEditing(service)
    setDraft({ name: service.name, description: service.description })
    setIsCreating(false)
    setError('')
    setNotice('')
  }

  function closeForm() {
    if (isSaving) return
    setEditing(null)
    setIsCreating(false)
    setDraft({ name: '', description: '' })
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSaving) return
    const name = draft.name.trim()
    if (!name) {
      setError('El nombre del servicio es obligatorio.')
      return
    }

    setIsSaving(true)
    setError('')
    try {
      if (editing) {
        const updated = await updateAdminService(editing.id, {
          name,
          description: draft.description.trim(),
        }, expireSession)
        setServices((current) => current.map((service) => service.id === updated.id ? updated : service))
        setNotice('El servicio se actualizó correctamente.')
      } else {
        const created = await createAdminService({
          name,
          description: draft.description.trim(),
        }, expireSession)
        setServices((current) => [...current, created].sort((a, b) => a.name.localeCompare(b.name, 'es')))
        setNotice('El servicio se creó correctamente.')
      }
      setEditing(null)
      setIsCreating(false)
      setDraft({ name: '', description: '' })
    } catch (saveError) {
      setError(
        saveError instanceof ApiClientError
          ? saveError.message
          : 'No se pudo guardar el servicio.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  async function handleToggleActive(service: AdminService) {
    if (busyIds.has(service.id)) return
    if (service.active && !window.confirm(`¿Querés desactivar el servicio "${service.name}"?`)) return

    setBusyIds((current) => new Set(current).add(service.id))
    setError('')
    try {
      const updated = await setAdminServiceActive(service.id, !service.active, expireSession)
      setServices((current) => current.map((item) => item.id === updated.id ? updated : item))
      setNotice(updated.active ? 'El servicio se activó correctamente.' : 'El servicio se desactivó correctamente.')
    } catch (toggleError) {
      setError(
        toggleError instanceof ApiClientError
          ? toggleError.message
          : 'No se pudo cambiar el estado del servicio.',
      )
    } finally {
      setBusyIds((current) => {
        const next = new Set(current)
        next.delete(service.id)
        return next
      })
    }
  }

  const activeCount = services.filter((service) => service.active).length

  return (
    <section className="admin-services-page">
      <div className="admin-page-heading admin-services-heading">
        <div>
          <p className="admin-eyebrow">CATÁLOGO PROFESIONAL</p>
          <h1>Servicios</h1>
          <p className="admin-page-description">Administrá los servicios disponibles para tus clientes.</p>
        </div>
        <div className="admin-services-heading-actions">
          <button type="button" className="admin-refresh-button" disabled={loading} onClick={() => setReloadKey((key) => key + 1)}>
            <RefreshCw size={15} className={loading ? 'is-spinning' : ''} /><span>Actualizar</span>
          </button>
          <button type="button" className="admin-create-service-button" onClick={openCreateForm}>
            <Plus size={16} /> Crear servicio
          </button>
        </div>
      </div>

      <div className="admin-service-summary">
        <span className="admin-service-summary-icon"><Layers3 size={18} /></span>
        <span><strong>{loading ? '—' : services.length}</strong><small>Servicios registrados</small></span>
        <span className="admin-service-summary-divider" />
        <span><strong>{loading ? '—' : activeCount}</strong><small>Activos</small></span>
      </div>

      {notice && <p className="admin-inline-notice" role="status"><Check size={15} />{notice}</p>}
      {error && <p className="admin-request-error" role="alert"><AlertCircle size={16} />{error}</p>}

      {(isCreating || editing) && (
        <form className="admin-service-form" onSubmit={handleSubmit}>
          <div className="admin-service-form-heading">
            <div>
              <p className="admin-eyebrow">{editing ? 'EDITAR CATÁLOGO' : 'NUEVO ELEMENTO'}</p>
              <h2>{editing ? 'Editar servicio' : 'Crear servicio'}</h2>
            </div>
            <button type="button" className="admin-icon-button" onClick={closeForm} disabled={isSaving} aria-label="Cerrar formulario"><X size={18} /></button>
          </div>
          <label className="admin-service-field">
            Nombre <input required minLength={1} maxLength={120} value={draft.name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} placeholder="Ej. Asesoramiento impositivo" disabled={isSaving} />
          </label>
          <label className="admin-service-field">
            Descripción <textarea maxLength={2000} rows={3} value={draft.description} onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))} placeholder="Descripción breve del servicio" disabled={isSaving} />
          </label>
          <div className="admin-service-form-actions">
            <button type="button" className="admin-secondary-button" onClick={closeForm} disabled={isSaving}>Cancelar</button>
            <button type="submit" className="admin-create-service-button" disabled={isSaving}>
              {isSaving ? 'Guardando...' : editing ? 'Guardar cambios' : 'Crear servicio'}
            </button>
          </div>
        </form>
      )}

      <div className="admin-service-list-heading">
        <h2>Listado de servicios</h2>
        {!loading && !error && <span>{services.length} registrados · {activeCount} activos</span>}
      </div>

      {loading ? (
        <div className="admin-loading-state" role="status"><span className="admin-content-spinner" />Cargando servicios...</div>
      ) : error && services.length === 0 ? (
        <div className="admin-empty-state">
          <AlertCircle size={24} /><h3>No se pudieron cargar los servicios</h3>
          <button type="button" className="admin-secondary-button" onClick={() => setReloadKey((key) => key + 1)}>Reintentar</button>
        </div>
      ) : services.length === 0 ? (
        <div className="admin-empty-state">
          <span className="admin-empty-icon"><Layers3 size={24} /></span>
          <h3>Aún no hay servicios registrados</h3>
          <p>Creá el primer servicio para incorporarlo al catálogo.</p>
          <button type="button" className="admin-create-service-button" onClick={openCreateForm}><Plus size={15} /> Crear servicio</button>
        </div>
      ) : (
        <div className="admin-service-list">
          {services.map((service) => (
            <article key={service.id} className={`admin-service-card${service.active ? '' : ' is-inactive'}`}>
              <div className="admin-service-card-copy">
                <div className="admin-service-card-title">
                  <h3>{service.name}</h3>
                  <span className={`admin-service-state${service.active ? ' is-active' : ''}`}><i />{service.active ? 'Activo' : 'Inactivo'}</span>
                </div>
                <p>{service.description || 'Sin descripción.'}</p>
              </div>
              <div className="admin-service-card-actions">
                <button type="button" className="admin-service-edit-button" onClick={() => openEditForm(service)} disabled={busyIds.size > 0 || isSaving}>
                  <Edit3 size={14} /> Editar
                </button>
                <button
                  type="button"
                  className={`admin-service-toggle-button${service.active ? ' is-deactivate' : ''}`}
                  onClick={() => void handleToggleActive(service)}
                  disabled={busyIds.has(service.id) || isSaving}
                >
                  {busyIds.has(service.id) ? 'Actualizando...' : service.active ? 'Desactivar' : 'Activar'}
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}
