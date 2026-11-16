import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import {
  ApiClientError,
  getAdminSession,
  loginAdmin,
  logoutAdmin,
  type AdminUser,
} from '../services/apiClient'

type AuthContextValue = {
  admin: AdminUser | null
  isAuthenticated: boolean
  isCheckingSession: boolean
  sessionError: string
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  expireSession: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [admin, setAdmin] = useState<AdminUser | null>(null)
  const [isCheckingSession, setIsCheckingSession] = useState(true)
  const [sessionError, setSessionError] = useState('')

  useEffect(() => {
    let active = true
    getAdminSession()
      .then((session) => {
        if (active) setAdmin(session?.admin ?? null)
      })
      .catch(() => {
        if (active) setSessionError('No se pudo verificar la sesión guardada. Podés intentar iniciar sesión.')
      })
      .finally(() => {
        if (active) setIsCheckingSession(false)
      })

    return () => { active = false }
  }, [])

  const expireSession = useCallback(() => {
    setAdmin(null)
    setSessionError('')
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginAdmin(email, password)
    setSessionError('')
    setAdmin(result.admin)
  }, [])

  const logout = useCallback(async () => {
    try {
      await logoutAdmin()
      setAdmin(null)
      setSessionError('')
    } catch (error) {
      if (error instanceof ApiClientError && error.status === 401) {
        setAdmin(null)
        setSessionError('')
        return
      }
      throw error
    }
  }, [])

  const value = useMemo<AuthContextValue>(() => ({
    admin,
    isAuthenticated: admin !== null,
    isCheckingSession,
    sessionError,
    login,
    logout,
    expireSession,
  }), [admin, isCheckingSession, sessionError, login, logout, expireSession])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth debe usarse dentro de AuthProvider.')
  return context
}
