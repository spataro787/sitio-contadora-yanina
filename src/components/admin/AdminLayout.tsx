
import { useState } from 'react'
import {
  BarChart3,
  Bot,
  BriefcaseBusiness,
  CalendarDays,
  ClipboardList,
  FileText,
  FileClock,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  Settings,
  Users,
  Wallet,
  Workflow,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { ApiClientError } from '../../services/apiClient'
import { AdminNotifications } from './AdminNotifications'
import { ThemeToggle } from '../ThemeToggle'

export function AdminLayout() {
  const { admin, logout } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [logoutError, setLogoutError] = useState('')
  const [isLoggingOut, setIsLoggingOut] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()

  const sectionLabels: Record<string, string> = {
    inquiries: 'Consultas',
    services: 'Servicios',
    clients: 'Clientes',
    'arca-suggestions': 'Sugerencias ARCA',
    calendar: 'Agenda',
    deadlines: 'Vencimientos',
    work: 'Trabajos y trámites',
    vat: 'Liquidación de IVA',
    'gross-income': 'Ingresos Brutos',
    payroll: 'Sueldos y personal',
    documents: 'Documentación',
    fees: 'Honorarios y pagos',
    automations: 'Automatizaciones',
    assistant: 'Asistente del estudio',
    reports: 'Informes',
    settings: 'Configuración',
  }

  const currentSection = location.pathname.split('/')[2]
  const section = sectionLabels[currentSection] ?? 'Inicio'

  const displayName = admin?.name?.trim() || admin?.email || 'Administradora'

  async function handleLogout() {
    if (isLoggingOut) return

    setIsLoggingOut(true)
    setLogoutError('')

    try {
      await logout()
      navigate('/admin/login', { replace: true })
    } catch (error) {
      setLogoutError(
        error instanceof ApiClientError
          ? error.message
          : 'No se pudo cerrar la sesión. Verificá la conexión e intentá nuevamente.',
      )
    } finally {
      setIsLoggingOut(false)
    }
  }

  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="admin-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="admin-sidebar-scrim"
          aria-label="Cerrar menú"
          onClick={closeSidebar}
        />
      )}

      <aside className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`}>
        <NavLink
          to="/admin"
          end
          className="admin-sidebar-brand"
          onClick={closeSidebar}
        >
          <span className="admin-dashboard-mark">YS</span>
          <span>
            <strong>Yanina Spataro</strong>
            <small>Administración</small>
          </span>
        </NavLink>

        <p className="admin-sidebar-label">MENÚ PRINCIPAL</p>

        <nav className="admin-sidebar-nav" aria-label="Navegación administrativa">
          <NavLink
            to="/admin"
            end
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <LayoutDashboard size={17} /> Inicio
          </NavLink>

          <NavLink
            to="/admin/inquiries"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <ClipboardList size={17} /> Consultas
          </NavLink>

          <NavLink
            to="/admin/services"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <BarChart3 size={17} /> Servicios
          </NavLink>

          <NavLink
            to="/admin/clients"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Users size={17} /> Clientes
          </NavLink>

          <NavLink
            to="/admin/calendar"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <CalendarDays size={17} /> Agenda
          </NavLink>

          <NavLink
            to="/admin/arca-suggestions"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <FileClock size={17} /> Sugerencias ARCA
          </NavLink>

          <NavLink
            to="/admin/deadlines"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <CalendarDays size={17} /> Vencimientos
          </NavLink>

          <NavLink
            to="/admin/work"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <BriefcaseBusiness size={17} /> Trabajos y trámites
          </NavLink>

          <NavLink
            to="/admin/vat"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Receipt size={17} /> Liquidación de IVA
          </NavLink>

          <NavLink
            to="/admin/gross-income"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Receipt size={17} /> Ingresos Brutos
          </NavLink>

          <NavLink
            to="/admin/payroll"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Users size={17} /> Sueldos y personal
          </NavLink>

          <NavLink
            to="/admin/documents"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <FileText size={17} /> Documentación
          </NavLink>

          <NavLink
            to="/admin/fees"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Wallet size={17} /> Honorarios y pagos
          </NavLink>

          <NavLink
            to="/admin/automations"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Workflow size={17} /> Automatizaciones
          </NavLink>

          <NavLink
            to="/admin/assistant"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Bot size={17} /> Asistente
          </NavLink>

          <NavLink
            to="/admin/reports"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <BarChart3 size={17} /> Informes
          </NavLink>

        </nav>

        <div className="admin-sidebar-bottom">
          <NavLink
            to="/admin/settings"
            className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`}
            onClick={closeSidebar}
          >
            <Settings size={17} /> Configuración
          </NavLink>

          <div className="admin-sidebar-user">
            <span className="admin-user-avatar">YS</span>
            <span>
              <strong>{displayName}</strong>
              <small>Administradora</small>
            </span>
          </div>

          <button
            type="button"
            className="admin-sidebar-logout"
            onClick={handleLogout}
            disabled={isLoggingOut}
          >
            <LogOut size={16} />
            {isLoggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}
          </button>

          {logoutError && (
            <p className="admin-sidebar-error" role="alert">
              {logoutError}
            </p>
          )}
        </div>
      </aside>

      <div className="admin-main">
        <header className="admin-topbar">
          <button
            type="button"
            className="admin-mobile-menu"
            aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen((open) => !open)}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="admin-breadcrumb">
            <span>Panel</span>
            <i>/</i>
            <strong>{section}</strong>
          </div>

          <div className="admin-topbar-actions">
            <AdminNotifications />
            <ThemeToggle />
            <div className="admin-topbar-greeting">
              Hola, <strong>{displayName}</strong>
            </div>
          </div>
        </header>

        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
