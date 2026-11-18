import { useState } from 'react'
import { BarChart3, CalendarDays, ClipboardList, LayoutDashboard, LogOut, Menu, Users, X } from 'lucide-react'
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
  const section = location.pathname.endsWith('/services')
    ? 'Servicios'
    : location.pathname.endsWith('/inquiries')
      ? 'Consultas'
      : location.pathname.endsWith('/clients')
        ? 'Clientes'
        : location.pathname.endsWith('/calendar')
          ? 'Agenda'
          : 'Inicio'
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
        <button type="button" className="admin-sidebar-scrim" aria-label="Cerrar menú" onClick={closeSidebar} />
      )}
      <aside className={`admin-sidebar${sidebarOpen ? ' is-open' : ''}`}>
        <NavLink to="/admin" end className="admin-sidebar-brand" onClick={closeSidebar}>
          <span className="admin-dashboard-mark">YS</span>
          <span><strong>Yanina Spataro</strong><small>Administración</small></span>
        </NavLink>
        <p className="admin-sidebar-label">MENÚ PRINCIPAL</p>
        <nav className="admin-sidebar-nav" aria-label="Navegación administrativa">
          <NavLink to="/admin" end className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={closeSidebar}>
            <LayoutDashboard size={17} /> Inicio
          </NavLink>
          <NavLink to="/admin/inquiries" className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={closeSidebar}>
            <ClipboardList size={17} /> Consultas
          </NavLink>
          <NavLink to="/admin/services" className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={closeSidebar}>
            <BarChart3 size={17} /> Servicios
          </NavLink>
          <NavLink to="/admin/clients" className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={closeSidebar}>
            <Users size={17} /> Clientes
          </NavLink>
          <NavLink to="/admin/calendar" className={({ isActive }) => `admin-nav-link${isActive ? ' is-active' : ''}`} onClick={closeSidebar}>
            <CalendarDays size={17} /> Agenda
          </NavLink>
        </nav>
        <div className="admin-sidebar-bottom">
          <div className="admin-sidebar-user">
            <span className="admin-user-avatar">YS</span>
            <span><strong>{displayName}</strong><small>Administradora</small></span>
          </div>
          <button type="button" className="admin-sidebar-logout" onClick={handleLogout} disabled={isLoggingOut}>
            <LogOut size={16} /> {isLoggingOut ? 'Cerrando sesión...' : 'Cerrar sesión'}
          </button>
          {logoutError && <p className="admin-sidebar-error" role="alert">{logoutError}</p>}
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
          <div className="admin-breadcrumb"><span>Panel</span><i>/</i><strong>{section}</strong></div>
          <div className="admin-topbar-actions">
            <AdminNotifications />
            <ThemeToggle />
            <div className="admin-topbar-greeting">Hola, <strong>{displayName}</strong></div>
          </div>
        </header>
        <main className="admin-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
