import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  BarChart3, Bell, BriefcaseBusiness, CalendarDays, ClipboardList, FileText,
  LayoutDashboard, LogOut, Menu, Plus, Settings, Users, Wallet, X,
  type LucideIcon,
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { ThemeToggle } from '../ThemeToggle'
import './adminDemoTheme.css'

const LEGACY_DEMO_STORAGE_KEY = 'yanina-spataro-admin-demo-v1'

type DemoPage = {
  key: string
  title: string
  group: string
  description: string
  icon: LucideIcon
  action?: string
  fields?: { name: string; label: string; type?: string; required?: boolean; options?: string[] }[]
}

const pages: DemoPage[] = [
  { key: 'dashboard', title: 'Inicio', group: 'ESTUDIO', description: 'Centro de control preparado para mostrar información cargada desde el sistema.', icon: LayoutDashboard },
  { key: 'inquiries', title: 'Consultas', group: 'ESTUDIO', description: 'Bandeja de consultas y seguimiento de atención.', icon: ClipboardList, action: 'Nueva consulta', fields: [{ name: 'name', label: 'Nombre de contacto', required: true }, { name: 'email', label: 'Correo electrónico', type: 'email', required: true }, { name: 'subject', label: 'Asunto', required: true }, { name: 'message', label: 'Detalle', type: 'textarea', required: true }] },
  { key: 'clients', title: 'Clientes', group: 'ESTUDIO', description: 'Cartera de clientes y fichas integrales.', icon: Users, action: 'Agregar cliente', fields: [{ name: 'name', label: 'Nombre o razón social', required: true }, { name: 'email', label: 'Correo electrónico', type: 'email' }, { name: 'cuit', label: 'CUIT' }, { name: 'category', label: 'Tipo de cliente' }] },
  { key: 'calendar', title: 'Agenda y turnos', group: 'OPERACIÓN', description: 'Calendario de actividades, turnos y tareas.', icon: CalendarDays, action: 'Nuevo evento', fields: [{ name: 'title', label: 'Título', required: true }, { name: 'date', label: 'Fecha', type: 'date', required: true }, { name: 'time', label: 'Horario', type: 'time' }, { name: 'detail', label: 'Descripción', type: 'textarea' }] },
  { key: 'work', title: 'Trabajos y trámites', group: 'OPERACIÓN', description: 'Organización de trabajos, responsables y estados.', icon: BriefcaseBusiness, action: 'Nuevo trabajo', fields: [{ name: 'title', label: 'Trabajo o trámite', required: true }, { name: 'client', label: 'Cliente relacionado', required: true }, { name: 'dueDate', label: 'Fecha límite', type: 'date' }, { name: 'detail', label: 'Descripción', type: 'textarea' }] },
  { key: 'deadlines', title: 'Vencimientos', group: 'OPERACIÓN', description: 'Obligaciones fiscales y fechas de presentación.', icon: CalendarDays, action: 'Agregar vencimiento', fields: [{ name: 'tax', label: 'Impuesto u obligación', required: true }, { name: 'period', label: 'Período fiscal', required: true }, { name: 'dueDate', label: 'Fecha de vencimiento', type: 'date', required: true }, { name: 'client', label: 'Cliente relacionado' }] },
  { key: 'vat', title: 'IVA', group: 'IMPUESTOS Y PERSONAL', description: 'Comprobantes, períodos y resúmenes de IVA.', icon: BarChart3, action: 'Cargar período', fields: [{ name: 'period', label: 'Período fiscal', required: true }, { name: 'client', label: 'Cliente relacionado', required: true }] },
  { key: 'grossIncome', title: 'Ingresos Brutos', group: 'IMPUESTOS Y PERSONAL', description: 'Jurisdicciones, anticipos y presentaciones.', icon: BarChart3, action: 'Cargar período', fields: [{ name: 'period', label: 'Período fiscal', required: true }, { name: 'jurisdiction', label: 'Jurisdicción', required: true }, { name: 'client', label: 'Cliente relacionado' }] },
  { key: 'payroll', title: 'Sueldos y personal', group: 'IMPUESTOS Y PERSONAL', description: 'Legajos, novedades y períodos de liquidación.', icon: Users, action: 'Agregar legajo', fields: [{ name: 'employee', label: 'Nombre del empleado', required: true }, { name: 'employer', label: 'Empleador', required: true }, { name: 'position', label: 'Puesto' }] },
  { key: 'documents', title: 'Documentación', group: 'RECURSOS', description: 'Documentos recibidos, pendientes y organizados por período.', icon: FileText, action: 'Agregar documento', fields: [{ name: 'title', label: 'Nombre del documento', required: true }, { name: 'client', label: 'Cliente relacionado', required: true }, { name: 'period', label: 'Período' }, { name: 'status', label: 'Estado', type: 'select', options: ['Recibido', 'Pendiente'] }] },
  { key: 'fees', title: 'Honorarios y pagos', group: 'RECURSOS', description: 'Honorarios acordados, movimientos y saldos.', icon: Wallet, action: 'Registrar movimiento', fields: [{ name: 'client', label: 'Cliente relacionado', required: true }, { name: 'concept', label: 'Concepto', required: true }, { name: 'amount', label: 'Importe', type: 'number', required: true }, { name: 'date', label: 'Fecha', type: 'date' }] },
  { key: 'services', title: 'Servicios', group: 'RECURSOS', description: 'Catálogo de servicios administrados por el estudio.', icon: BriefcaseBusiness, action: 'Agregar servicio', fields: [{ name: 'name', label: 'Nombre del servicio', required: true }, { name: 'description', label: 'Descripción', type: 'textarea' }] },
  { key: 'automations', title: 'Automatizaciones', group: 'HERRAMIENTAS', description: 'Reglas y recordatorios que podrán configurarse al conectar el backend.', icon: Settings },
  { key: 'portal', title: 'Portal de clientes', group: 'HERRAMIENTAS', description: 'Vista de referencia para el futuro portal de clientes.', icon: Users },
  { key: 'notifications', title: 'Notificaciones', group: 'HERRAMIENTAS', description: 'Centro de actividad y notificaciones del sistema.', icon: Bell },
  { key: 'assistant', title: 'Asistente del Estudio', group: 'HERRAMIENTAS', description: 'Interfaz reservada para una futura asistencia basada en información autorizada.', icon: ClipboardList },
  { key: 'reports', title: 'Informes', group: 'HERRAMIENTAS', description: 'Informes y estadísticas disponibles cuando existan datos.', icon: BarChart3 },
  { key: 'settings', title: 'Configuración', group: 'HERRAMIENTAS', description: 'Preferencias y parámetros del espacio administrativo.', icon: Settings },
]

export function AdminDemoPanel() {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const activeKey = location.pathname.split('/').filter(Boolean)[2] || 'dashboard'
  const activePage = pages.find((page) => page.key === activeKey) ?? pages[0]!
  const groups = useMemo(() => [...new Set(pages.map((page) => page.group))], [])

  useEffect(() => {
    try {
      window.localStorage.removeItem(LEGACY_DEMO_STORAGE_KEY)
    } catch {
      setNotice('El navegador no permitió limpiar datos locales antiguos. Esta pantalla no los carga ni los utiliza.')
    }
  }, [])

  function submitForm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setFormOpen(false)
    setNotice('Los campos son válidos. El guardado está pendiente de conexión con el backend; no se envió ni se guardó información.')
  }

  return (
    <div className="demo-admin-shell">
      {sidebarOpen && <button className="admin-sidebar-scrim" aria-label="Cerrar menú" onClick={() => setSidebarOpen(false)} />}
      <aside className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`}>
        <Link to="/admin/demo" className="admin-sidebar-brand" onClick={() => setSidebarOpen(false)}>
          <span className="admin-dashboard-mark">YS</span>
          <span><strong>Yanina Spataro</strong><small>Panel local · DEMO</small></span>
        </Link>
        <nav className="admin-sidebar-nav" aria-label="Secciones de demostración">
          {groups.map((group) => (
            <div className="demo-nav-group" key={group}>
              <span className="demo-nav-group-title">{group}</span>
              {pages.filter((page) => page.group === group).map(({ key, title, icon: Icon }) => (
                <Link
                  key={key}
                  to={key === 'dashboard' ? '/admin/demo' : `/admin/demo/${key}`}
                  className={`admin-nav-link${activePage.key === key ? ' is-active' : ''}`}
                  onClick={() => setSidebarOpen(false)}
                >
                  <Icon size={16} /> {title}
                </Link>
              ))}
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-user"><span className="admin-user-avatar">YS</span><span><strong>Vista local</strong><small>Sin datos cargados</small></span></div>
          <Link to="/admin/login" className="admin-sidebar-logout"><LogOut size={16} /> Volver al acceso</Link>
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button type="button" className="admin-mobile-menu" aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen((open) => !open)}>
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
          <div className="admin-breadcrumb"><span>Panel local</span><i>/</i><strong>{activePage.title}</strong></div>
          <div className="admin-topbar-actions"><span className="demo-local-indicator"><i /> DEMO · Sin conexión</span><ThemeToggle /></div>
        </header>

        <main className="admin-content">
          <div className="demo-page-heading">
            <div><p className="admin-eyebrow">PANEL ADMINISTRATIVO · VISTA LOCAL</p><h1>{activePage.title}</h1><p>{activePage.description}</p></div>
            {activePage.action && <button type="button" className="admin-submit-button" onClick={() => { setNotice(''); setFormOpen(true) }}><Plus size={16} />{activePage.action}</button>}
          </div>
          <div className="demo-safety-banner" role="note"><strong>Vista de preparación</strong><span>Este panel no contiene datos de clientes y no guarda ni envía información.</span></div>

          {notice && <p className="demo-inline-notice" role="status">{notice}</p>}

          {activePage.key === 'dashboard' ? (
            <section className="demo-empty-panel">
              <LayoutDashboard size={26} />
              <h2>El panel está listo para conectarse</h2>
              <p>Todavía no hay información para mostrar. Los indicadores y reportes aparecerán cuando se conecten los datos del sistema.</p>
            </section>
          ) : (
            <section className="demo-empty-panel">
              <activePage.icon size={26} />
              <h2>{emptyTitle(activePage.key)}</h2>
              <p>{emptyDescription(activePage.key)}</p>
              {activePage.key === 'assistant' && <p className="demo-pending-note">El asistente no responde consultas mientras no exista una fuente de datos autorizada.</p>}
            </section>
          )}

          {activePage.fields && <p className="demo-pending-note">Los formularios son una referencia visual. Las operaciones requieren conexión con el backend y no están habilitadas.</p>}
        </main>
      </div>

      {formOpen && activePage.fields && (
        <div className="demo-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setFormOpen(false) }}>
          <section className="demo-form-modal" role="dialog" aria-modal="true" aria-labelledby="demo-form-title">
            <button type="button" className="demo-modal-close" aria-label="Cerrar formulario" onClick={() => setFormOpen(false)}><X size={18} /></button>
            <p className="admin-eyebrow">FORMULARIO DE PREPARACIÓN</p>
            <h2 id="demo-form-title">{activePage.action}</h2>
            <p>Validación local de campos. No se guardarán los valores ingresados.</p>
            <form onSubmit={submitForm}>
              {activePage.fields.map((field) => (
                <label key={field.name} className="demo-form-label">
                  {field.label}{field.required && <span aria-hidden="true"> *</span>}
                  {field.type === 'textarea' ? <textarea name={field.name} required={field.required} maxLength={1000} rows={3} /> : field.type === 'select' ? (
                    <select name={field.name} required={field.required} defaultValue=""><option value="" disabled>Seleccionar</option>{field.options?.map((option) => <option key={option}>{option}</option>)}</select>
                  ) : <input name={field.name} type={field.type ?? 'text'} required={field.required} maxLength={field.type === 'email' ? 254 : 200} />}
                </label>
              ))}
              <div className="demo-form-actions">
                <button type="button" className="admin-secondary-button" onClick={() => setFormOpen(false)}>Cancelar</button>
                <button type="submit" className="admin-submit-button">Validar campos</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </div>
  )
}

function emptyTitle(key: string) {
  const titles: Record<string, string> = {
    inquiries: 'No se recibieron consultas', clients: 'Todavía no hay clientes registrados',
    calendar: 'No hay actividades cargadas', work: 'No hay trabajos pendientes',
    deadlines: 'No hay vencimientos cargados', vat: 'No hay períodos cargados',
    grossIncome: 'No hay períodos cargados', payroll: 'No hay legajos disponibles',
    documents: 'No hay documentación disponible', fees: 'Todavía no hay movimientos registrados',
    services: 'No hay servicios cargados', automations: 'No hay reglas configuradas',
    portal: 'El portal está pendiente de conexión', notifications: 'No hay notificaciones',
    assistant: 'El asistente está pendiente de conexión', reports: 'No hay datos para generar informes',
    settings: 'La configuración se completará al conectar el sistema',
  }
  return titles[key] ?? 'No hay información disponible'
}

function emptyDescription(key: string) {
  if (key === 'documents') return 'Los archivos y su estado estarán disponibles cuando se conecte el almacenamiento autorizado.'
  if (key === 'reports') return 'Los informes no se calculan con datos de ejemplo. Se mostrarán cuando existan datos reales.'
  if (key === 'portal') return 'Esta vista no autentica clientes ni publica contenido. Se habilitará como parte de una futura integración.'
  if (key === 'automations' || key === 'notifications') return 'No hay procesos automáticos ni notificaciones activos en esta vista local.'
  return 'La pantalla está preparada para mostrar registros del backend. Todavía no hay información disponible.'
}
