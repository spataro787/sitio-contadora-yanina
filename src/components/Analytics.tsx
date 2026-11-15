import { useEffect } from 'react'
import { siteConfig } from '../data/siteConfig'

declare global {
  interface Window {
    dataLayer?: unknown[][]
    gtag?: (...args: unknown[]) => void
  }
}

export function Analytics() {
  const { measurementId } = siteConfig.analytics

  useEffect(() => {
    if (!measurementId) return
    if (!/^G-[A-Z0-9]+$/i.test(measurementId)) {
      console.error('Google Analytics requiere un ID de medición válido (formato G-XXXXXXXXXX).')
      return
    }

    const script = document.createElement('script')
    script.async = true
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    document.head.appendChild(script)

    window.dataLayer = window.dataLayer ?? []
    window.gtag = (...args) => window.dataLayer?.push(args)
    window.gtag('js', new Date())
    window.gtag('config', measurementId)

    return () => script.remove()
  }, [measurementId])

  return null
}
