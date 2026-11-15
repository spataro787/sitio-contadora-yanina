import { ArrowUpRight, Check } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'

export function Clients() {
  return (
    <section className="section-pad bg-[#eee9df]">
      <div className="container-shell grid items-center gap-10 md:grid-cols-[.85fr_1.15fr]">
        <div>
          <span className="eyebrow">PARA QUIÉN TRABAJO</span>
          <h2 className="section-title mt-5">Cada proyecto merece <em>orden y claridad.</em></h2>
          <p className="mt-5 max-w-md text-sm leading-7 text-muted">Acompaño a personas y actividades diversas, con soluciones pensadas para lo que necesitás hoy y para lo que querés construir.</p>
          <a href="#contacto" className="mt-7 inline-flex items-center gap-2 text-xs font-semibold text-ink hover:text-gold">Contame tu situación <ArrowUpRight size={14} /></a>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          {siteConfig.clients.map((client) => (
            <div key={client} className="flex items-center gap-3 rounded-xl border border-white/70 bg-white/55 px-4 py-4 text-sm text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#eee8dd] text-gold"><Check size={14} /></span>
              {client}
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
