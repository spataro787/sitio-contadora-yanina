
import {
  ArrowRight,
  HeartHandshake,
  ShieldCheck,
  MessageCircle,
  BriefcaseBusiness,
  GraduationCap,
  Clock3,
  Laptop,
} from 'lucide-react'

import { siteConfig } from '../data/siteConfig'

const benefitIcons = [
  ShieldCheck,
  MessageCircle,
  BriefcaseBusiness,
  GraduationCap,
  Clock3,
  Laptop,
]

export function WhyChooseMe() {
  return (
    <section className="section-pad bg-white/40">
      <div className="container-shell">
        <div className="mx-auto max-w-2xl text-center">
          <span className="eyebrow justify-center">
            <HeartHandshake size={15} />
            UNA FORMA DE TRABAJAR
          </span>

          <h2 className="section-title mt-5">
            Profesionalidad con <em>calidez.</em>
          </h2>

          <p className="mx-auto mt-5 max-w-lg text-sm leading-7 text-muted">
            Más de 15 años de experiencia acompañando a personas,
            profesionales y negocios con atención personalizada,
            compromiso y claridad.
          </p>
        </div>

        <div className="mt-12 grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {siteConfig.benefits.map((benefit, index) => {
            const Icon = benefitIcons[index % benefitIcons.length]

            return (
              <article key={benefit.title} className="flex gap-4">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#f2eee7] text-gold">
                  <Icon size={19} strokeWidth={1.6} />
                </span>

                <div>
                  <h3 className="text-sm font-semibold text-ink">
                    {benefit.title}
                  </h3>

                  <p className="mt-2 text-sm leading-6 text-muted">
                    {benefit.description}
                  </p>
                </div>
              </article>
            )
          })}
        </div>

        <div className="mt-14 border-t border-ink/10 pt-6 text-center">
          <a
            href="#contacto"
            className="inline-flex items-center gap-2 text-xs font-semibold text-ink transition hover:text-gold"
          >
            Empezar una conversación
            <ArrowRight size={15} />
          </a>
        </div>
      </div>
    </section>
  )
}
