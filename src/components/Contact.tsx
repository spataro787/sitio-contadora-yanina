
import { useState, type FormEvent } from 'react'
import {
  ArrowUpRight,
  Clock3,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Send,
} from 'lucide-react'
import { getWhatsAppUrl, siteConfig } from '../data/siteConfig'

export function Contact() {
  const [notice, setNotice] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [success, setSuccess] = useState(false)

  const professional = siteConfig.professional

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (isSubmitting) return

    const form = event.currentTarget
    const formData = new FormData(form)

    const payload = {
      name: String(formData.get('name') || ''),
      email: String(formData.get('email') || ''),
      phone: String(formData.get('phone') || ''),
      subject: String(formData.get('subject') || ''),
      message: String(formData.get('message') || ''),
    }

    setIsSubmitting(true)
    setNotice('')
    setSuccess(false)

    try {
      const response = await fetch('/api/public/inquiries', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      })

      const result = await response.json().catch(() => null) as {
        message?: string
        error?: { message?: string }
      } | null

      if (!response.ok) {
        throw new Error(
          result?.error?.message ||
          result?.message ||
          'No pudimos enviar tu consulta. Revisá los datos e intentá nuevamente.'
        )
      }

      setSuccess(true)
      setNotice(
        result?.message || 'Tu consulta se recibió correctamente.'
      )
      form.reset()
    } catch (error) {
      setSuccess(false)
      setNotice(
        error instanceof Error
          ? error.message
          : 'Ocurrió un error al enviar tu consulta.'
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section id="contacto" className="section-pad bg-sand">
      <div className="container-shell">
        <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <span className="eyebrow">HABLEMOS DE TU PROYECTO</span>
            <h2 className="section-title mt-5">
              Un buen comienzo es <em>conversar.</em>
            </h2>

            <p className="mt-5 max-w-md text-sm leading-7 text-muted">
              Contame qué necesitás. Te responderé para entender tu consulta
              y encontrar el mejor camino para avanzar.
            </p>

            <div className="mt-8 space-y-5">
              <a
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                className="flex items-center gap-4 text-sm text-ink hover:text-gold"
              >
                <span className="contact-icon"><MessageCircle size={17} /></span>
                {professional.phone}
              </a>

              {professional.email && <a href={`mailto:${professional.email}`} className="flex items-center gap-4 text-sm text-ink hover:text-gold">
                <span className="contact-icon"><Mail size={17} /></span>{professional.email}
              </a>}

              <div className="flex items-center gap-4 text-sm text-ink">
                <span className="contact-icon"><MapPin size={17} /></span>
                {professional.location}
              </div>

              {professional.hours && <div className="flex items-center gap-4 text-sm text-ink">
                <span className="contact-icon"><Clock3 size={17} /></span>
                {professional.hours}
              </div>}
            </div>

            <div className="mt-7 flex gap-3">
              {professional.instagram && <a
                className="social-icon"
                href={`https://instagram.com/${professional.instagram}`}
                target="_blank"
                rel="noreferrer"
                aria-label="Instagram"
              >
                <Instagram size={17} />
              </a>}

              {professional.linkedin && <a
                className="social-icon"
                href={`https://linkedin.com/in/${professional.linkedin}`}
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
              >
                <Linkedin size={17} />
              </a>}

              <a
                className="social-icon"
                href={getWhatsAppUrl()}
                target="_blank"
                rel="noreferrer"
                aria-label="WhatsApp"
              >
                <MessageCircle size={17} />
              </a>
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-3xl border border-white/70 bg-white/75 p-6 shadow-xl shadow-ink/[0.04] sm:p-9"
          >
            <h3 className="form-card-title font-display text-2xl">
              Dejá tu consulta
            </h3>

            <p className="mt-2 text-sm text-muted">
              Completá los siguientes campos para que podamos contactarte.
            </p>

            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="form-label">
                Nombre y apellido <span aria-hidden="true">*</span>
                <input
                  required
                  name="name"
                  autoComplete="name"
                  minLength={2}
                  maxLength={120}
                  placeholder="Tu nombre"
                  className="form-input"
                />
              </label>

              <label className="form-label">
                Correo electrónico <span aria-hidden="true">*</span>
                <input
                  required
                  name="email"
                  type="email"
                  autoComplete="email"
                  maxLength={254}
                  placeholder="tu@email.com"
                  className="form-input"
                />
              </label>

              <label className="form-label sm:col-span-2">
                Teléfono <span aria-hidden="true">*</span>
                <input
                  required
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  minLength={7}
                  maxLength={30}
                  placeholder="Ej. 351 1234567"
                  className="form-input"
                />
              </label>

              <label className="form-label sm:col-span-2">
                Asunto <span aria-hidden="true">*</span>
                <input
                  required
                  name="subject"
                  minLength={3}
                  maxLength={150}
                  placeholder="Ej. Consulta impositiva"
                  className="form-input"
                />
              </label>

              <label className="form-label sm:col-span-2">
                ¿En qué puedo ayudarte? <span aria-hidden="true">*</span>
                <textarea
                  required
                  name="message"
                  minLength={10}
                  maxLength={5000}
                  rows={4}
                  placeholder="Contame brevemente tu consulta..."
                  className="form-input resize-y"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="button button-dark mt-6 w-full sm:w-auto disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isSubmitting ? 'Enviando...' : 'Enviar consulta'}
              <Send size={15} />
            </button>

            {notice && (
              <p
                role="status"
                aria-live="polite"
                className={`mt-4 rounded-lg p-3 text-xs leading-5 ${
                  success ? 'form-notice-success' : 'form-notice-error'
                }`}
              >
                {notice}
              </p>
            )}

            <p className="mt-4 text-[10px] leading-5 text-muted">
              Tus datos serán utilizados únicamente para responder tu consulta.
            </p>
          </form>
        </div>

        <a
          href={getWhatsAppUrl()}
          target="_blank"
          rel="noreferrer"
          className="group mt-12 flex flex-col justify-between gap-5 rounded-2xl bg-brand px-7 py-7 text-white sm:flex-row sm:items-center sm:px-10"
        >
          <div>
            <span className="text-[10px] uppercase tracking-[0.18em] text-gold">
              ¿Preferís hablar directamente?
            </span>
            <p className="mt-2 font-display text-2xl">
              Estoy a un mensaje de distancia.
            </p>
          </div>

          <span className="inline-flex items-center gap-2 text-xs font-semibold">
            Escribime por WhatsApp
            <ArrowUpRight size={16} className="transition group-hover:translate-x-1 group-hover:-translate-y-1" />
          </span>
        </a>
      </div>
    </section>
  )
}
