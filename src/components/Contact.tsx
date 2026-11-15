import { useState, type FormEvent } from 'react'
import { ArrowUpRight, Clock3, Instagram, Linkedin, Mail, MapPin, MessageCircle, Send } from 'lucide-react'
import { getWhatsAppUrl, siteConfig } from '../data/siteConfig'

export function Contact() {
  const [notice, setNotice] = useState('')
  const professional = siteConfig.professional

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('El formulario está preparado. Para recibir consultas, conectá un servicio de envío en la configuración del proyecto.')
  }

  return (
    <section id="contacto" className="section-pad bg-[#eee9df]">
      <div className="container-shell">
        <div className="grid gap-12 lg:grid-cols-[.8fr_1.2fr]">
          <div>
            <span className="eyebrow">HABLEMOS DE TU PROYECTO</span>
            <h2 className="section-title mt-5">Un buen comienzo es <em>conversar.</em></h2>
            <p className="mt-5 max-w-md text-sm leading-7 text-muted">Contame qué necesitás. Te responderé para entender tu consulta y encontrar el mejor camino para avanzar.</p>
            <div className="mt-8 space-y-5">
              <a href={getWhatsAppUrl()} target="_blank" rel="noreferrer" className="flex items-center gap-4 text-sm text-ink hover:text-gold"><span className="contact-icon"><MessageCircle size={17} /></span>{professional.phone}</a>
              <a href={`mailto:${professional.email}`} className="flex items-center gap-4 text-sm text-ink hover:text-gold"><span className="contact-icon"><Mail size={17} /></span>{professional.email}</a>
              <div className="flex items-center gap-4 text-sm text-ink"><span className="contact-icon"><MapPin size={17} /></span>{professional.location}</div>
              <div className="flex items-center gap-4 text-sm text-ink"><span className="contact-icon"><Clock3 size={17} /></span>{professional.hours}</div>
            </div>
            <div className="mt-7 flex gap-3">
              <a className="social-icon" href={`https://instagram.com/${professional.instagram}`} target="_blank" rel="noreferrer" aria-label="Instagram"><Instagram size={17} /></a>
              <a className="social-icon" href={`https://linkedin.com/in/${professional.linkedin}`} target="_blank" rel="noreferrer" aria-label="LinkedIn"><Linkedin size={17} /></a>
              <a className="social-icon" href={getWhatsAppUrl()} target="_blank" rel="noreferrer" aria-label="WhatsApp"><MessageCircle size={17} /></a>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="rounded-3xl border border-white/70 bg-white/75 p-6 shadow-xl shadow-ink/[0.04] sm:p-9">
            <h3 className="font-display text-2xl text-ink">Dejame tu consulta</h3>
            <p className="mt-2 text-sm text-muted">Los campos marcados son obligatorios.</p>
            <div className="mt-7 grid gap-5 sm:grid-cols-2">
              <label className="form-label">Nombre y apellido<input required name="name" autoComplete="name" placeholder="Tu nombre" className="form-input" /></label>
              <label className="form-label">Correo electrónico<input required name="email" type="email" autoComplete="email" placeholder="tu@email.com" className="form-input" /></label>
              <label className="form-label sm:col-span-2">¿En qué puedo ayudarte?<textarea required name="message" rows={4} placeholder="Contame brevemente tu consulta..." className="form-input resize-y" /></label>
            </div>
            <button type="submit" className="button button-dark mt-6 w-full sm:w-auto">Enviar consulta <Send size={15} /></button>
            {notice && <p role="status" className="mt-4 rounded-lg bg-[#f2eee7] p-3 text-xs leading-5 text-ink">{notice}</p>}
            <p className="mt-4 text-[10px] leading-5 text-muted">La información enviada se utilizará únicamente para responder tu consulta. Este formulario no transmite datos hasta que se conecte un servicio de envío.</p>
          </form>
        </div>
        <a href={getWhatsAppUrl()} target="_blank" rel="noreferrer" className="group mt-12 flex flex-col justify-between gap-5 rounded-2xl bg-ink px-7 py-7 text-white sm:flex-row sm:items-center sm:px-10">
          <div><span className="text-[10px] uppercase tracking-[0.18em] text-[#cdb687]">¿Preferís hablar directamente?</span><p className="mt-2 font-display text-2xl">Estoy a un mensaje de distancia.</p></div>
          <span className="inline-flex items-center gap-2 text-xs font-semibold">Escribime por WhatsApp <ArrowUpRight size={16} className="transition group-hover:translate-x-1 group-hover:-translate-y-1" /></span>
        </a>
      </div>
    </section>
  )
}
