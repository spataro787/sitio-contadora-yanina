
import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { siteConfig } from '../data/siteConfig'
import { ThemeToggle } from './ThemeToggle'

const links = [
  ['Sobre mí', '#sobre-mi'],
  ['Servicios', '#servicios'],
  ['Preguntas frecuentes', '#faq'],
  ['Contacto', '#contacto'],
]

export function Header() {
  const [menuOpen, setMenuOpen] = useState(false)

  const closeMenu = () => setMenuOpen(false)

  return (
    <header className="site-header sticky top-0 z-40 border-b border-ink/10 bg-cream/95 backdrop-blur-md">
      <div className="container-shell flex h-[76px] items-center justify-between">

        {/* Identidad profesional */}
        <a
          href="#inicio"
          onClick={closeMenu}
          className="flex items-center gap-3"
          aria-label="Ir al inicio"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-gold/50 font-display text-lg text-gold">
            Y
          </span>

          <span className="leading-tight">
            <span className="block font-display text-base text-ink">
              {siteConfig.professional.name}
            </span>

            <span className="text-[10px] uppercase tracking-[0.2em] text-muted">
              {siteConfig.professional.title}
            </span>
          </span>
        </a>

        {/* Navegación escritorio */}
        <nav
          className="hidden items-center gap-7 md:flex"
          aria-label="Navegación principal"
        >
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              className="text-xs font-medium text-ink/75 transition-colors duration-200 hover:text-gold"
            >
              {label}
            </a>
          ))}

          <a
            className="button button-dark !px-5 !py-3 !text-xs"
            href="#contacto"
          >
            Solicitar asesoramiento
          </a>
          <ThemeToggle />
        </nav>

        {/* Botón menú móvil */}
        <div className="flex items-center gap-2 md:hidden">
          <ThemeToggle />
          <button
            type="button"
            className="rounded-full p-2 text-ink transition-colors hover:bg-beige"
            aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
            aria-expanded={menuOpen}
            aria-controls="mobile-navigation"
            onClick={() => setMenuOpen((previous) => !previous)}
          >
            {menuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
        </div>
      </div>

      {/* Navegación móvil */}
      {menuOpen && (
        <nav
          id="mobile-navigation"
          className="mobile-navigation border-t border-ink/10 bg-cream px-6 py-4 md:hidden"
          aria-label="Navegación móvil"
        >
          {links.map(([label, href]) => (
            <a
              key={href}
              href={href}
              onClick={closeMenu}
              className="block border-b border-ink/5 py-3 text-sm text-ink transition-colors hover:text-gold"
            >
              {label}
            </a>
          ))}

          <a
            href="#contacto"
            onClick={closeMenu}
            className="button button-dark mt-4 w-full"
          >
            Solicitar asesoramiento
          </a>
        </nav>
      )}
    </header>
  )
}
