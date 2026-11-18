import { ArrowUpRight, Award, BookOpen, BriefcaseBusiness, Sparkles } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'

const credentials = [
  { icon: Award, title: 'Matrícula', value: siteConfig.professional.license },
  { icon: BookOpen, title: 'Formación', value: siteConfig.professional.academicBackground },
  { icon: BriefcaseBusiness, title: 'Experiencia', value: siteConfig.professional.experience },
  { icon: Sparkles, title: 'Especialidades', value: siteConfig.professional.specialties },
]

function hasValue(value: string) {
  return value.trim() !== '' && !value.trim().startsWith('[')
}

export function About() {
  const visibleCredentials = credentials.filter(({ value }) => hasValue(value))

  return (
    <section id="sobre-mi" className="section-pad bg-surface-alt">
      <div className="container-shell">
        <div className="max-w-3xl">
          <span className="eyebrow">UN VÍNCULO PROFESIONAL, CERCANO</span>
          <h2 className="section-title mt-5">Hola, soy <em>{siteConfig.professional.shortName}</em></h2>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-muted md:text-base">{siteConfig.professional.introduction}</p>
          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">
            Creo en una forma de trabajar basada en la escucha, la claridad y el compromiso. Cada consulta es una oportunidad para entender tus objetivos y acompañarte de manera responsable.
          </p>
          {visibleCredentials.length > 0 && (
            <div className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {visibleCredentials.map(({ icon: Icon, title, value }) => (
                <div key={title} className="flex gap-3 border-t border-ink/10 pt-4">
                  <Icon className="mt-0.5 shrink-0 text-gold" size={17} strokeWidth={1.6} />
                  <div>
                    <h3 className="text-xs font-semibold text-ink">{title}</h3>
                    <p className="mt-1 text-xs leading-5 text-muted">{value}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <a className="mt-8 inline-flex items-center gap-2 text-xs font-semibold text-ink transition hover:text-gold" href="#contacto">
            Conversemos sobre tu actividad <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </section>
  )
}
