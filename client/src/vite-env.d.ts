/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_SIGNALING_SERVER_URL?: string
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
