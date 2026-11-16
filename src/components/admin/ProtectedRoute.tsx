import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'

export function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isCheckingSession } = useAuth()
  const location = useLocation()

  if (isCheckingSession) {
    return <main className="admin-session-check" role="status">Verificando sesión...</main>
  }

  if (!isAuthenticated) {
    return <Navigate to="/admin/login" replace state={{ from: location.pathname }} />
  }

  return children
}
