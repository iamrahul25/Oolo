/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SIGNALING_SERVER_URL?: string
  /** Canonical production API base URL; PostHog loads only when this equals VITE_SIGNALING_SERVER_URL. */
  readonly VITE_SIGNALING_SERVER_URL_PRODUCTION?: string
  /** PostHog project API key (public; safe in the browser). */
  readonly VITE_POSTHOG_KEY?: string
  /** PostHog ingest host, e.g. https://us.i.posthog.com or https://eu.i.posthog.com */
  readonly VITE_POSTHOG_HOST?: string
  /** Google Analytics 4 measurement ID (G-XXXXXXXXXX). Public; safe in the browser. */
  readonly VITE_GA_MEASUREMENT_ID?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}

// Vendor-prefixed fullscreen API (Safari, Firefox, older browsers)
interface Document {
  webkitFullscreenElement?: Element | null
  mozFullScreenElement?: Element | null
  msFullscreenElement?: Element | null
  webkitExitFullscreen?: () => Promise<void>
  mozCancelFullScreen?: () => Promise<void>
  msExitFullscreen?: () => Promise<void>
}

interface HTMLElement {
  webkitRequestFullscreen?: () => Promise<void>
  mozRequestFullScreen?: () => Promise<void>
  msRequestFullscreen?: () => Promise<void>
}

interface Window {
  webkitAudioContext?: typeof AudioContext
}

interface Navigator {
  standalone?: boolean
}
