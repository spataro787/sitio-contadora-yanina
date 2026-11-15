import { ArrowUpRight } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'

export function Footer() {
  return (
    <footer className="bg-[#433d36] py-10 text-white/75">
      <div className="container-shell flex flex-col gap-7 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <a href="#inicio" className="font-display text-lg text-white">{siteConfig.professional.name}</a>
          <p className="mt-1 text-[10px] uppercase tracking-[0.17em] text-white/45">Contadora Pública · Atención independiente</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-xs" aria-label="Enlaces de pie de página">
          <a className="hover:text-white" href="#sobre-mi">Sobre mí</a><a className="hover:text-white" href="#servicios">Servicios</a><a className="hover:text-white" href="#faq">Preguntas frecuentes</a><a className="hover:text-white" href="#contacto">Contacto</a>
        </nav>
        <a href="#inicio" className="inline-flex items-center gap-1 text-xs hover:text-white">Volver arriba <ArrowUpRight size={13} /></a>
      </div>
      <div className="container-shell mt-8 border-t border-white/10 pt-5 text-[10px] text-white/40">
        © {new Date().getFullYear()} {siteConfig.professional.name}. Todos los derechos reservados.
      </div>
    </footer>
  )
}
