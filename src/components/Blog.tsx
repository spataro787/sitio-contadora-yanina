
import { ArrowUpRight, CalendarDays } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'

export function Blog() {
  return (
    <section id="novedades" className="section-pad">
      <div className="container-shell">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div>
            <span className="eyebrow">IDEAS PARA ESTAR AL DÍA</span>
            <h2 className="section-title mt-5">
              Novedades y <em>consejos.</em>
            </h2>
          </div>

          <p className="max-w-sm text-sm leading-6 text-muted">
            Información práctica sobre impuestos, actividad profesional
            y organización para tu negocio.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-3">
          {siteConfig.posts.map((post, index) => (
            <article
              key={post.title}
              className="overflow-hidden rounded-2xl border border-ink/[0.07] bg-white/70 transition duration-300 hover:-translate-y-1 hover:shadow-lg hover:shadow-ink/[0.05]"
            >
              <div
                className={`flex h-44 items-end p-5 ${
                  index === 1
                    ? 'bg-[#e6ded1]'
                    : index === 2
                      ? 'bg-[#e5e3db]'
                      : 'bg-[#eee8dd]'
                }`}
              >
                <span className="rounded-full border border-white/80 bg-white/55 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/70">
                  {post.category}
                </span>
              </div>

              <div className="p-6">
                {post.date && !post.date.startsWith('[') && (
                  <div className="flex items-center gap-2 text-[10px] text-muted">
                    <CalendarDays size={13} />
                    {post.date}
                  </div>
                )}

                <h3 className="mt-3 font-display text-xl leading-snug text-ink">
                  {post.title}
                </h3>

                <p className="mt-2 text-sm leading-6 text-muted">
                  {post.excerpt}
                </p>

                <span className="mt-5 inline-flex items-center gap-2 text-xs font-semibold text-gold">
                  Información profesional
                  <ArrowUpRight size={14} />
                </span>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}
