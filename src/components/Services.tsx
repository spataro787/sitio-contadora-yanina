
import {
  ArrowUpRight,
  BriefcaseBusiness,
  CalendarDays,
  ChartNoAxesCombined,
  FileText,
  Landmark,
  Lightbulb,
  Percent,
  ReceiptText,
  UsersRound,
  Calculator,
} from 'lucide-react'

import { getWhatsAppUrl, siteConfig } from '../data/siteConfig'

const icons = {
  receipt: ReceiptText,
  file: FileText,
  chart: ChartNoAxesCombined,
  calculator: Calculator,
  landmark: Landmark,
  percent: Percent,
  users: UsersRound,
  lightbulb: Lightbulb,
  briefcase: BriefcaseBusiness,
  calendar: CalendarDays,
}

export function Services() {
  return (
    <section id="servicios" className="section-pad">
      <div className="container-shell">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div>
            <span className="eyebrow">
              EN QUÉ PUEDO ACOMPAÑARTE
            </span>

            <h2 className="section-title mt-5">
              Soluciones para cada <em>etapa.</em>
            </h2>
          </div>

          <p className="max-w-sm text-sm leading-6 text-muted">
            Servicios contables e impositivos con una mirada personal,
            profesional y adaptada a tu realidad.
          </p>
        </div>

        <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {siteConfig.services.map((service, index) => {
            const Icon = icons[service.icon]

            return (
              <article
                key={service.title}
                className="service-card group rounded-2xl border border-ink/[0.07] bg-white/70 p-6 transition duration-300 hover:-translate-y-1 hover:border-gold/40 hover:bg-white hover:shadow-xl hover:shadow-ink/[0.06]"
              >
                <div className="flex items-start justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#f2eee7] text-gold transition group-hover:bg-[#eee4d3]">
                    <Icon size={20} strokeWidth={1.6} />
                  </span>

                  <span className="font-display text-sm text-[#c8b99f]">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                </div>

                <h3 className="mt-6 font-display text-xl text-ink">
                  {service.title}
                </h3>

                <p className="mt-2 min-h-[48px] text-sm leading-6 text-muted">
                  {service.description}
                </p>

                <a
                  className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-ink transition group-hover:text-gold"
                  href={getWhatsAppUrl(
                    `Hola Yanina, quisiera consultar por el servicio de ${service.title}.`
                  )}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Consultar servicio
                  <ArrowUpRight size={14} />
                </a>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
