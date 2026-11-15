
import {
  ArrowUpRight,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Sparkles,
} from 'lucide-react'

import { siteConfig } from '../data/siteConfig'

const credentials = [
  {
    icon: Award,
    title: 'Matrícula',
    value: siteConfig.professional.license,
  },
  {
    icon: BookOpen,
    title: 'Formación',
    value: siteConfig.professional.academicBackground,
  },
  {
    icon: BriefcaseBusiness,
    title: 'Experiencia',
    value: siteConfig.professional.experience,
  },
  {
    icon: Sparkles,
    title: 'Especialidades',
    value: siteConfig.professional.specialties,
  },
]

function hasValidValue(value: string) {
  return (
    value.trim() !== '' &&
    !value.trim().startsWith('[')
  )
}

export function About() {
  const visibleCredentials = credentials.filter(({ value }) =>
    hasValidValue(value)
  )

  return (
    <section id="sobre-mi" className="section-pad bg-white/55">
      <div className="container-shell grid items-center gap-14 lg:grid-cols-[.8fr_1.2fr]">

        {/* Fotografía profesional */}
        <div className="relative mx-auto w-full max-w-[390px]">
          <div className="aspect-[.88] rounded-[2rem] bg-gradient-to-br from-[#eee8dd] to-[#d6c5aa] p-5">

            {siteConfig.professional.photo ? (
              <img
                src={siteConfig.professional.photo}
                alt={`Fotografía profesional de ${siteConfig.professional.name}`}
                className="h-full w-full rounded-[1.5rem] object-cover"
              />
            ) : (
              <div className="flex h-full flex-col items-center justify-center rounded-[1.5rem] border border-white/70 bg-white/20 text-center">
                <span
                  className="photo-silhouette !h-48 !w-44"
                  aria-hidden="true"
                />

                <span className="mt-4 text-[10px] uppercase tracking-[0.18em] text-ink/60">
                  Fotografía profesional
                </span>
              </div>
            )}
          </div>

          <div className="absolute -bottom-6 -right-5 rounded-2xl bg-cream px-6 py-5 shadow-lg shadow-ink/10">
            <span className="font-display text-3xl text-gold">
              01
            </span>

            <span className="ml-3 text-xs text-muted">
              Atención directa
              <br />
              y personal
            </span>
          </div>
        </div>

        {/* Presentación */}
        <div>
          <span className="eyebrow">
            UN VÍNCULO PROFESIONAL, CERCANO
          </span>

          <h2 className="section-title mt-5">
            Hola, soy{' '}
            <em>{siteConfig.professional.shortName}</em>
          </h2>

          <p className="mt-6 max-w-2xl text-sm leading-7 text-muted md:text-base">
            {siteConfig.professional.introduction}
          </p>

          <p className="mt-4 max-w-2xl text-sm leading-7 text-muted">
            Creo en una forma de trabajar basada en la escucha,
            la claridad y el compromiso. Cada consulta es una
            oportunidad para entender tus objetivos y acompañarte
            de manera responsable.
          </p>

          {/* Información profesional */}
          {visibleCredentials.length > 0 && (
            <div className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
              {visibleCredentials.map(({ icon: Icon, title, value }) => (
                <div
                  key={title}
                  className="flex gap-3 border-t border-ink/10 pt-4"
                >
                  <Icon
                    className="mt-0.5 shrink-0 text-gold"
                    size={17}
                    strokeWidth={1.6}
                  />

                  <div>
                    <h3 className="text-xs font-semibold text-ink">
                      {title}
                    </h3>

                    <p className="mt-1 text-xs leading-5 text-muted">
                      {value}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}

          <a
            className="mt-8 inline-flex items-center gap-2 text-xs font-semibold text-ink transition hover:text-gold"
            href="#contacto"
          >
            Conversemos sobre tu actividad
            <ArrowUpRight size={15} />
          </a>
        </div>
      </div>
    </section>
  )
}
