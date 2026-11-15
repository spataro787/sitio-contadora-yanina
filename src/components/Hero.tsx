import { ArrowDown, ArrowUpRight, MessageCircle } from 'lucide-react'
import { getWhatsAppUrl, siteConfig } from '../data/siteConfig'

export function Hero() {
  return (
    <section id="inicio" className="relative overflow-hidden">
      <div className="container-shell grid min-h-[690px] items-center gap-12 py-16 lg:grid-cols-[1.05fr_.95fr] lg:py-20">
        <div className="animate-rise relative z-10 max-w-2xl">
          <span className="eyebrow"><span className="h-px w-8 bg-gold" />ASESORAMIENTO CONTABLE PERSONALIZADO</span>
          <h1 className="mt-7 font-display text-[clamp(3.2rem,7vw,5.7rem)] leading-[1.04] tracking-[-0.045em] text-ink">
            Claridad para<br /><em className="font-medium text-gold">seguir creciendo.</em>
          </h1>
          <p className="mt-7 max-w-lg text-base leading-8 text-muted md:text-lg">
            Un espacio de confianza para ordenar tus obligaciones contables e impositivas y tomar decisiones con tranquilidad.
          </p>
          <p className="mt-4 text-sm font-medium text-ink">{siteConfig.professional.title} · Atención personalizada</p>
          <div className="mt-9 flex flex-col gap-3 sm:flex-row">
            <a className="button button-dark" href="#contacto">Solicitar asesoramiento <ArrowUpRight size={16} /></a>
            <a className="button button-outline" href={getWhatsAppUrl()} target="_blank" rel="noreferrer"><MessageCircle size={16} /> Contactar por WhatsApp</a>
          </div>
          <a href="#sobre-mi" className="mt-12 inline-flex items-center gap-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-muted transition hover:text-gold">
            Conocé más <ArrowDown size={14} />
          </a>
        </div>
        <div className="relative mx-auto w-full max-w-[500px] animate-rise [animation-delay:150ms]">
          <div className="absolute -right-4 -top-5 h-28 w-28 rounded-full border border-gold/30" />
          <div className="portrait-frame relative flex aspect-[.88] items-end overflow-hidden rounded-t-[48%] rounded-b-[42%] border-[10px] border-white/60 bg-[#e8dfd1] shadow-2xl shadow-ink/10">
            {siteConfig.professional.photo ? (
              <img src={siteConfig.professional.photo} alt={`Fotografía profesional de ${siteConfig.professional.name}`} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-br from-[#efe9df] via-[#dfd2c0] to-[#cbb89c]">
                <div className="photo-silhouette" aria-hidden="true" />
                <span className="absolute bottom-10 rounded-full border border-white/70 bg-white/70 px-4 py-2 text-[10px] uppercase tracking-[0.18em] text-ink/70 backdrop-blur">Espacio para fotografía profesional</span>
              </div>
            )}
          </div>
          <div className="absolute -bottom-4 -left-7 rounded-2xl border border-white/70 bg-white/90 px-5 py-4 shadow-xl shadow-ink/10 backdrop-blur">
            <span className="block font-display text-xl text-ink">A tu lado,</span>
            <span className="text-xs text-muted">en cada paso de tu actividad.</span>
          </div>
          <div className="absolute right-0 top-[22%] hidden h-16 w-16 items-center justify-center rounded-full bg-cream text-gold shadow-lg md:flex">
            <span className="font-display text-xl">CP</span>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute -right-44 bottom-0 -z-10 h-[520px] w-[520px] rounded-full bg-[#eee8dd]/60 blur-3xl" />
    </section>
  )
}
