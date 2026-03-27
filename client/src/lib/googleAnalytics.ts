/** GA4 measurement ID from env (public; safe in the browser). */
export function getGaMeasurementId(): string | undefined {
  const id = (import.meta.env.VITE_GA_MEASUREMENT_ID as string | undefined)?.trim()
  return id || undefined
}

export function isGoogleAnalyticsEnabled(): boolean {
  return !!getGaMeasurementId()
}

declare global {
  interface Window {
    dataLayer?: unknown[]
    gtag?: (...args: unknown[]) => void
  }
}

let loadPromise: Promise<void> | null = null

/** Injects gtag.js once and resolves when the config call for this ID has run. */
export function ensureGoogleAnalyticsLoaded(measurementId: string): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve()
  if (loadPromise) return loadPromise

  loadPromise = new Promise((resolve) => {
    window.dataLayer = window.dataLayer || []
    if (!window.gtag) {
      function gtag(...args: unknown[]) {
        window.dataLayer!.push(args)
      }
      window.gtag = gtag
    }

    const existing = document.querySelector('script[src*="googletagmanager.com/gtag/js"]')
    if (existing) {
      window.gtag!('js', new Date())
      window.gtag!('config', measurementId, { send_page_view: false })
      resolve()
      return
    }

    const s = document.createElement('script')
    s.async = true
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`
    s.onload = () => {
      window.gtag!('js', new Date())
      window.gtag!('config', measurementId, { send_page_view: false })
      resolve()
    }
    s.onerror = () => resolve()
    document.head.appendChild(s)
  })

  return loadPromise
}

/** Sends a virtual page view for SPA navigations (pathname + search). */
export function sendGaPageView(measurementId: string, pagePath: string): void {
  if (typeof window === 'undefined' || !window.gtag) return
  window.gtag('config', measurementId, { page_path: pagePath })
}
