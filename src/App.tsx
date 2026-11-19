import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { About } from './components/About'
import { Analytics } from './components/Analytics'
import { Chatbot } from './components/Chatbot'
import { Contact } from './components/Contact'
import { FAQ } from './components/FAQ'
import { Footer } from './components/Footer'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { Services } from './components/Services'
import { WhyChooseMe } from './components/WhyChooseMe'
import { AdminDashboard } from './components/admin/AdminDashboard'
import { AdminLayout } from './components/admin/AdminLayout'
import { AdminServices } from './components/admin/AdminServices'
import { AdminLogin } from './components/admin/AdminLogin'
import { ProtectedRoute } from './components/admin/ProtectedRoute'
import { AdminInquiries } from './components/admin/AdminInquiries'
import { AdminCalendar } from './components/admin/AdminCalendar'
import { AdminDemoPanel } from './components/admin/AdminDemoPanel'
import { AdminClients } from './components/admin/AdminClients'
import { siteConfig } from './data/siteConfig'

function PublicSite() {
  return (
    <>
      <Analytics />
      <Header />
      <main>
        <Hero />
        <About />
        <Services />
        <WhyChooseMe />
        <FAQ />
        <Contact />
      </main>
      <Footer />
      {siteConfig.chatbot.enabled && <Chatbot />}
    </>
  )
}

function LoginRoute() {
  const { isAuthenticated, isCheckingSession } = useAuth()
  const location = useLocation()
  if (isCheckingSession) return <main className="admin-session-check" role="status">Verificando sesión...</main>
  const requestedPath = (location.state as { from?: unknown } | null)?.from
  const destination = typeof requestedPath === 'string' && requestedPath.startsWith('/admin/')
    ? requestedPath
    : '/admin'
  return isAuthenticated ? <Navigate to={destination} replace /> : <AdminLogin />
}

function ProtectedAdminLayout() {
  return (
    <ProtectedRoute>
      <AdminLayout />
    </ProtectedRoute>
  )
}

function LocalDemoRoute() {
  const isLocalHost = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
  if (!import.meta.env.DEV || !isLocalHost) return <Navigate to="/admin/login" replace />
  return (
    <ProtectedRoute>
      <AdminDemoPanel />
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicSite />} />
      <Route path="/admin/login" element={<LoginRoute />} />
      <Route path="/admin/demo/*" element={<LocalDemoRoute />} />
      <Route path="/admin" element={<ProtectedAdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="inquiries" element={<AdminInquiries />} />
        <Route path="services" element={<AdminServices />} />
        <Route path="clients" element={<AdminClients />} />
        <Route path="calendar" element={<AdminCalendar />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
