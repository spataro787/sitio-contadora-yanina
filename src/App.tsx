import { Navigate, Route, Routes } from 'react-router-dom'
import { useAuth } from './auth/AuthContext'
import { About } from './components/About'
import { Analytics } from './components/Analytics'
import { Blog } from './components/Blog'
import { Chatbot } from './components/Chatbot'
import { Clients } from './components/Clients'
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
        <Clients />
        <WhyChooseMe />
        <FAQ />
        <Blog />
        <Contact />
      </main>
      <Footer />
      {siteConfig.chatbot.enabled && <Chatbot />}
    </>
  )
}

function LoginRoute() {
  const { isAuthenticated, isCheckingSession } = useAuth()
  if (isCheckingSession) return <main className="admin-session-check" role="status">Verificando sesión...</main>
  return isAuthenticated ? <Navigate to="/admin" replace /> : <AdminLogin />
}

function ProtectedAdminLayout() {
  return (
    <ProtectedRoute>
      <AdminLayout />
    </ProtectedRoute>
  )
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<PublicSite />} />
      <Route path="/admin/login" element={<LoginRoute />} />
      <Route path="/admin" element={<ProtectedAdminLayout />}>
        <Route index element={<AdminDashboard />} />
        <Route path="inquiries" element={<AdminInquiries />} />
        <Route path="services" element={<AdminServices />} />
        <Route path="*" element={<Navigate to="/admin" replace />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
