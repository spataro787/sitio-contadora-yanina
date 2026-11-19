import { useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { ApiClientError } from '../../services/apiClient'
import { ThemeToggle } from '../ThemeToggle'

export function AdminLogin() {
  const { login, sessionError } = useAuth()
  const location = useLocation()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isSubmitting) return

    const normalizedEmail = email.trim()
    if (!normalizedEmail || !password) {
      setError('Ingresá tu correo electrónico y contraseña.')
      return
    }

    setIsSubmitting(true)
    setError('')
    try {
      await login(normalizedEmail, password)
      setPassword('')
      const requestedPath = (location.state as { from?: unknown } | null)?.from
      navigate(
        typeof requestedPath === 'string' && requestedPath.startsWith('/admin/')
          ? requestedPath
          : '/admin',
        { replace: true },
      )
    } catch (loginError) {
      setError(
        loginError instanceof ApiClientError
          ? loginError.message
          : 'Ocurrió un error inesperado. Intentá nuevamente.',
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="admin-login-page">
      <div className="admin-login-theme"><ThemeToggle /></div>
      <Link to="/" className="admin-back-link">
        <ArrowLeft size={15} /> Volver al sitio
      </Link>

      <section className="admin-login-card" aria-labelledby="admin-login-title">
        <div className="admin-brand-mark" aria-hidden="true">YS</div>
        <p className="admin-eyebrow">YANINA SPATARO</p>
        <h1 id="admin-login-title" className="admin-login-title">Administración</h1>
        <p className="admin-login-description">Ingresá con tus credenciales para continuar.</p>

        {sessionError && <p className="admin-login-error" role="status">{sessionError}</p>}

        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label className="admin-field-label" htmlFor="admin-email">Correo electrónico</label>
          <div className="admin-input-wrap">
            <Mail size={17} aria-hidden="true" />
            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              inputMode="email"
              maxLength={254}
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="nombre@correo.com"
              disabled={isSubmitting}
            />
          </div>

          <label className="admin-field-label" htmlFor="admin-password">Contraseña</label>
          <div className="admin-input-wrap">
            <KeyRound size={17} aria-hidden="true" />
            <input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              maxLength={256}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Ingresá tu contraseña"
              disabled={isSubmitting}
            />
          </div>

          {error && <p className="admin-login-error" role="alert">{error}</p>}

          <button type="submit" className="admin-submit-button" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <span className="admin-spinner" aria-hidden="true" />
                Verificando acceso...
              </>
            ) : (
              <>Ingresar <ArrowRight size={17} /></>
            )}
          </button>
        </form>

        <div className="admin-login-security">
          <LockKeyhole size={14} />
          <span>Acceso privado y protegido</span>
        </div>
        {import.meta.env.DEV &&
          (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && (
            <Link to="/admin/demo" className="admin-demo-entry">
              Acceder al panel administrativo DEMO
            </Link>
          )}
      </section>

      <p className="admin-login-footer">Yanina Spataro <span>·</span> Panel privado</p>
    </main>
  )
}
