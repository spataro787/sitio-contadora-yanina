
import { ChevronDown, MessageCircle } from 'lucide-react'
import { siteConfig, getWhatsAppUrl } from '../data/siteConfig'

export function FAQ() {
  return (
    <section id="faq" className="section-pad bg-white/55">
      <div className="container-shell grid gap-12 md:grid-cols-[.7fr_1.3fr]">

        <div>
          <span className="eyebrow">RESPUESTAS CLARAS</span>

          <h2 className="section-title mt-5">
            Preguntas <em>frecuentes.</em>
          </h2>

          <p className="mt-5 max-w-sm text-sm leading-7 text-muted">
            Cada situación es diferente. Estas respuestas te ayudarán
            a conocer los servicios y la modalidad de atención.
            Si necesitás orientación, podemos conversar sobre tu caso.
          </p>

          <a
            href={getWhatsAppUrl('Hola Yanina, quisiera realizar una consulta.')}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-7 inline-flex items-center gap-2 text-xs font-semibold text-ink transition hover:text-gold"
          >
            <MessageCircle size={16} />
            Realizar otra consulta
          </a>
        </div>

        <div className="divide-y divide-ink/10">
          {siteConfig.faqs.map((faq, index) => (
            <details
              key={faq.question}
              className="group py-5"
              open={index === 0}
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-5 text-sm font-semibold leading-6 text-ink marker:hidden">
                <span>{faq.question}</span>

                <ChevronDown
                  size={18}
                  className="shrink-0 text-gold transition duration-300 group-open:rotate-180"
                />
              </summary>

              <p className="max-w-2xl pt-4 pr-8 text-sm leading-7 text-muted">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>

      </div>
    </section>
  )
}
