import React, { useEffect, useLayoutEffect, useReducer, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, ArrowRight, ZoomIn, ZoomOut } from 'lucide-react'
import { GoogleOAuthProvider, GoogleLogin, type CredentialResponse } from '@react-oauth/google'
import createGlobe, { type Globe } from 'cobe'
import GlobalHeader from '../GlobalHeader'
import type { AuthUser } from '../../lib/authApi'
import {
  signInWithGoogleCredential,
  getStoredToken,
  getStoredUser,
  clearAuthSession,
  fetchBackendHealth,
} from '../../lib/authApi'
import { getMatchFilters, setMatchFilters } from '../../lib/matchFilters'
import { useTheme } from '../../context/ThemeContext'
import { useApp } from '../../context/AppContext'
import { ROUTES } from '../../routes'
import SettingsModal from '../settings/SettingsModal'

/** Stored-session branch: first GET /health on load; if it fails, up to this many tries total (initial + timed retries). */
const SIGN_IN_HEALTH_MAX_ATTEMPTS = 8
const SIGN_IN_HEALTH_RETRY_MS = 5000
// import LiveCountryStatsColumn from './LiveCountryStatsColumn'

/**
 * Sign-in layout uses same palette as LandingPage.
 * Theme is shared via ThemeProvider + localStorage (oolo-theme).
 */

/** Display name from Google profile (name, email local part, or fallback). */
function displayNameFromUser(user: AuthUser | null): string {
  if (!user) return 'User'
  if (user.name && user.name.trim()) return user.name.trim()
  if (user.email) return user.email.split('@')[0] || 'User'
  return 'User'
}

const MATCH_GENDERS = [
  { value: '', label: 'Any' },
  { value: 'male', label: 'Male', emoji: '👨' },
  { value: 'female', label: 'Female', emoji: '👩' },
  { value: 'nonbinary', label: 'Non-binary', emoji: '🧑' },
  { value: 'prefer_not', label: 'Prefer not to say', emoji: '🤐' },
] as const

function SignInTrustLine({ isDark }: { isDark: boolean }) {
  return (
    <div className="my-1.5 flex items-start gap-1.5 text-[11px] leading-snug sm:text-xs [&_svg]:mt-px [&_svg]:shrink-0">
      <Lock className={`w-3.5 h-3.5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} aria-hidden="true" />
      <span>
        <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>End-to-end encrypted</span>
        <span className={isDark ? 'text-gray-500' : 'text-gray-500'}> · Your data stays yours</span>
      </span>
    </div>
  )
}

/** City hubs (lat, lon) for the sign-in COBE globe — shared by WebGL markers + arc routes. */
const OOLO_HUB = {
  nyc: [40.7128, -74.006] as [number, number],
  london: [51.5074, -0.1278] as [number, number],
  paris: [48.8566, 2.3522] as [number, number],
  dubai: [25.2048, 55.2708] as [number, number],
  mumbai: [19.076, 72.8777] as [number, number],
  tokyo: [35.6762, 139.6503] as [number, number],
  seoul: [37.5665, 126.978] as [number, number],
  sydney: [-33.8688, 151.2093] as [number, number],
  saoPaulo: [-23.5505, -46.6333] as [number, number],
  lagos: [6.5244, 3.3792] as [number, number],
  moscow: [55.7558, 37.6173] as [number, number],
  mexicoCity: [19.4326, -99.1332] as [number, number],
} as const

type OoloHubKey = keyof typeof OOLO_HUB

/**
 * Hub markers: real flag PNGs (emoji often shows as “CA”, “FR” on Windows). ISO 3166-1 alpha-2 → flagcdn.com.
 * DOM overlays use COBE CSS anchors (see `styles.css` `.signin-cobe-flag`).
 */
const OOLO_GLOBE_FLAG_MARKERS: ReadonlyArray<{
  id: string
  hub: OoloHubKey
  /** Lowercase ISO 3166-1 alpha-2 for https://flagcdn.com/ */
  iso2: string
  label: string
}> = [
  { id: 'us', hub: 'nyc', iso2: 'us', label: 'United States' },
  { id: 'gb', hub: 'london', iso2: 'gb', label: 'United Kingdom' },
  { id: 'ae', hub: 'dubai', iso2: 'ae', label: 'United Arab Emirates' },
  { id: 'in', hub: 'mumbai', iso2: 'in', label: 'India' },
  { id: 'jp', hub: 'tokyo', iso2: 'jp', label: 'Japan' },
  { id: 'kr', hub: 'seoul', iso2: 'kr', label: 'South Korea' },
  { id: 'au', hub: 'sydney', iso2: 'au', label: 'Australia' },
  { id: 'br', hub: 'saoPaulo', iso2: 'br', label: 'Brazil' },
  { id: 'ng', hub: 'lagos', iso2: 'ng', label: 'Nigeria' },
  { id: 'ru', hub: 'moscow', iso2: 'ru', label: 'Russia' },
  { id: 'mx', hub: 'mexicoCity', iso2: 'mx', label: 'Mexico' },
]

const OOLO_ARC_PAIRS: ReadonlyArray<{ from: OoloHubKey; to: OoloHubKey }> = [
  { from: 'nyc', to: 'london' },
  { from: 'london', to: 'mumbai' },
  { from: 'mumbai', to: 'sydney' },
  { from: 'sydney', to: 'saoPaulo' },
  { from: 'saoPaulo', to: 'nyc' },
  { from: 'tokyo', to: 'seoul' },
  { from: 'dubai', to: 'lagos' },
  { from: 'mumbai', to: 'moscow' },
  { from: 'moscow', to: 'london' },
  { from: 'mexicoCity', to: 'nyc' },
  { from: 'seoul', to: 'sydney' },
]

/** Globe land tint — marker dots use the same color + tiny size so flag images (HTML) carry the visuals. */
const OOLO_GLOBE_BASE: [number, number, number] = [0.23, 0.26, 0.46]

/** User zoom multiplier range on top of responsive COBE `scale` (1 = default). */
const GLOBE_USER_ZOOM_MIN = 0.52
const GLOBE_USER_ZOOM_MAX = 1.45
const GLOBE_USER_ZOOM_STEP = 0.09

/**
 * Sign-in hero: COBE globe + CSS-anchored flag images (see https://cobe.vercel.app/ bindable markers).
 * Memoized so React does not fight COBE’s canvas wrapper DOM moves on parent re-renders.
 */
const SignInAnimatedHero = React.memo(function SignInAnimatedHero() {
  const heroRef = useRef<HTMLDivElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const globeRef = useRef<Globe | null>(null)
  /** Desktop: reveal zoom chrome only while pointer is over the globe layer (canvas + controls). */
  const [globeLayerHovered, setGlobeLayerHovered] = useState(false)
  /** `null` until matchMedia runs — keep zoom visible to avoid a wrong first paint. */
  const [alwaysShowZoomChrome, setAlwaysShowZoomChrome] = useState<boolean | null>(null)

  const baseScaleRef = useRef(1)
  /** User zoom multiplier on top of responsive COBE scale (1 = default). */
  const userZoomRef = useRef(1)
  const [, bumpZoomUi] = useReducer((n: number) => n + 1, 0)

  const applyGlobeZoom = () => {
    const g = globeRef.current
    const base = baseScaleRef.current
    if (!g) return
    g.update({ scale: base * userZoomRef.current })
  }

  const applyGlobeZoomRef = useRef(applyGlobeZoom)
  applyGlobeZoomRef.current = applyGlobeZoom

  const zoomIn = () => {
    const next = Math.min(GLOBE_USER_ZOOM_MAX, userZoomRef.current + GLOBE_USER_ZOOM_STEP)
    if (next === userZoomRef.current) return
    userZoomRef.current = next
    applyGlobeZoom()
    bumpZoomUi()
  }

  const zoomOut = () => {
    const next = Math.max(GLOBE_USER_ZOOM_MIN, userZoomRef.current - GLOBE_USER_ZOOM_STEP)
    if (next === userZoomRef.current) return
    userZoomRef.current = next
    applyGlobeZoom()
    bumpZoomUi()
  }

  const zoomAtMin = userZoomRef.current <= GLOBE_USER_ZOOM_MIN + 1e-4
  const zoomAtMax = userZoomRef.current >= GLOBE_USER_ZOOM_MAX - 1e-4

  useEffect(() => {
    const canvas = canvasRef.current
    const hero = heroRef.current
    if (!canvas || !hero) return

    const markers = OOLO_GLOBE_FLAG_MARKERS.map((m) => ({
      id: m.id,
      location: OOLO_HUB[m.hub],
      size: 0.006,
    }))

    const arcs = OOLO_ARC_PAIRS.map(({ from, to }) => ({
      from: OOLO_HUB[from],
      to: OOLO_HUB[to],
    }))

    let phi = 0
    let theta = 0.24
    let animationFrameId = 0
    let globe: Globe | undefined

    // Drag math aligned with COBE site showcases: phi += deltaX/300, theta += deltaY/1000
    // https://cobe.vercel.app/
    const PHI_DRAG = 1 / 300
    const THETA_DRAG = 1 / 1000
    const THETA_MIN = -0.4
    const THETA_MAX = 0.55

    let isDragging = false
    let lastClientX = 0
    let lastClientY = 0

    /** Overall globe size: `1` = full responsive size, `0.7` = 30% smaller. Passed to COBE as `scale`. */
    const GLOBE_SCALE = 0.7
    /** Stacked sign-in (below Tailwind `lg`): enlarge globe ~20% vs desktop column. */
    const MOBILE_GLOBE_SCALE_BOOST = 1.2

    /** CSS box size + responsive scale. COBE `update({ width, height, scale })` handles resize — avoid destroy+recreate (fixes WebGL drawArrays / buffer warnings). */
    const measureLayout = () => {
      const width = Math.max(1, hero.clientWidth)
      const height = Math.max(1, hero.clientHeight)
      const shortSide = Math.min(width, height)
      const longSide = Math.max(width, height)
      const isStackedGlobeLayout = window.matchMedia('(max-width: 1023px)').matches
      const layoutScale = isStackedGlobeLayout ? MOBILE_GLOBE_SCALE_BOOST : 1
      const responsiveScale =
        Math.max(0.68, Math.min(1, (shortSide / longSide) * 1.42)) * GLOBE_SCALE * layoutScale
      return { width, height, responsiveScale }
    }

    const buildGlobeOpts = (width: number, height: number, responsiveScale: number) => ({
      devicePixelRatio: 2,
      width: width * 2,
      height: height * 2,
      phi,
      theta,
      dark: 1,
      diffuse: 1.25,
      mapSamples: 18000,
      mapBrightness: 4.6,
      mapBaseBrightness: 0.18,
      baseColor: OOLO_GLOBE_BASE,
      markerColor: OOLO_GLOBE_BASE,
      glowColor: [0.46, 0.43, 0.95] as [number, number, number],
      markerElevation: 0.008,
      arcColor: [0.45, 0.72, 0.98] as [number, number, number],
      arcWidth: 0.44,
      arcHeight: 0.3,
      scale: responsiveScale * userZoomRef.current,
      markers,
      arcs,
    })

    const { width: initW, height: initH, responsiveScale: initScale } = measureLayout()
    baseScaleRef.current = initScale
    globe = createGlobe(canvas, buildGlobeOpts(initW, initH, initScale))
    globeRef.current = globe

    const animate = () => {
      if (!globe) return
      if (!isDragging) {
        phi += 0.0035
      }
      globe.update({ phi, theta })
      animationFrameId = window.requestAnimationFrame(animate)
    }
    animate()

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return
      isDragging = true
      lastClientX = e.clientX
      lastClientY = e.clientY
      canvas.style.cursor = 'grabbing'
      try {
        canvas.setPointerCapture(e.pointerId)
      } catch {
        // ignore if capture not supported
      }
    }

    const onPointerMove = (e: PointerEvent) => {
      if (!isDragging || !globe) return
      const dx = e.clientX - lastClientX
      const dy = e.clientY - lastClientY
      lastClientX = e.clientX
      lastClientY = e.clientY
      phi += dx * PHI_DRAG
      theta = Math.max(THETA_MIN, Math.min(THETA_MAX, theta + dy * THETA_DRAG))
      globe.update({ phi, theta })
    }

    const clearDragState = () => {
      isDragging = false
      canvas.style.cursor = 'grab'
    }

    const onPointerUpOrCancel = (e: PointerEvent) => {
      clearDragState()
      try {
        if (canvas.hasPointerCapture(e.pointerId)) {
          canvas.releasePointerCapture(e.pointerId)
        }
      } catch {
        // ignore
      }
    }

    const onLostPointerCapture = () => {
      clearDragState()
    }

    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const delta = e.deltaY
      const wheelStep = GLOBE_USER_ZOOM_STEP * 0.35
      if (delta > 0) {
        const next = Math.max(GLOBE_USER_ZOOM_MIN, userZoomRef.current - wheelStep)
        if (next !== userZoomRef.current) {
          userZoomRef.current = next
          applyGlobeZoomRef.current()
          bumpZoomUi()
        }
      } else if (delta < 0) {
        const next = Math.min(GLOBE_USER_ZOOM_MAX, userZoomRef.current + wheelStep)
        if (next !== userZoomRef.current) {
          userZoomRef.current = next
          applyGlobeZoomRef.current()
          bumpZoomUi()
        }
      }
    }

    let resizeRaf = 0
    const onSizeChange = () => {
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf)
      resizeRaf = window.requestAnimationFrame(() => {
        const g = globe
        if (!g) return
        const { width, height, responsiveScale } = measureLayout()
        baseScaleRef.current = responsiveScale
        g.update({
          width: width * 2,
          height: height * 2,
          scale: responsiveScale * userZoomRef.current,
        })
      })
    }

    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', onPointerUpOrCancel)
    canvas.addEventListener('pointercancel', onPointerUpOrCancel)
    canvas.addEventListener('lostpointercapture', onLostPointerCapture)
    canvas.addEventListener('wheel', onWheel, { passive: false })

    const resizeObserver = new ResizeObserver(onSizeChange)
    resizeObserver.observe(hero)

    return () => {
      resizeObserver.disconnect()
      if (resizeRaf) window.cancelAnimationFrame(resizeRaf)
      window.cancelAnimationFrame(animationFrameId)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', onPointerUpOrCancel)
      canvas.removeEventListener('pointercancel', onPointerUpOrCancel)
      canvas.removeEventListener('lostpointercapture', onLostPointerCapture)
      canvas.removeEventListener('wheel', onWheel)
      globe?.destroy()
      globeRef.current = null
    }
  }, [])

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine)')
    const sync = () => setAlwaysShowZoomChrome(!mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])

  const zoomChromeVisible = alwaysShowZoomChrome !== false || globeLayerHovered

  return (
    <div ref={heroRef} className="relative w-full h-[200px] sm:h-[300px] lg:h-full min-h-[340px] sm:min-h-[402px] lg:min-h-0 overflow-hidden bg-[#1a0a2e]">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,rgba(80,90,255,0.22),rgba(10,5,25,0.7)_66%)]" />
      <div
        className="absolute inset-0 z-[1] min-h-0"
        onPointerEnter={() => setGlobeLayerHovered(true)}
        onPointerLeave={() => setGlobeLayerHovered(false)}
      >
        <canvas
          ref={canvasRef}
          className="block h-full w-full cursor-grab touch-none active:cursor-grabbing"
          aria-label="Interactive globe — drag to rotate, scroll or use buttons to zoom"
          role="img"
        />
        {OOLO_GLOBE_FLAG_MARKERS.map((m) => (
          <div
            key={m.id}
            className="signin-cobe-flag"
            data-cobe-flag={m.id}
            role="img"
            aria-label={m.label}
          >
            <img
              src={`https://flagcdn.com/h24/${m.iso2}.png`}
              alt=""
              width={32}
              height={24}
              className="signin-cobe-flag__img"
              loading="lazy"
              decoding="async"
              draggable={false}
            />
          </div>
        ))}
        <div
          className={`absolute right-2 bottom-2 z-[5] flex flex-row items-center gap-0.5 rounded-md border border-white/15 bg-black/40 p-0.5 shadow-md backdrop-blur-md motion-safe:transition-[opacity,transform] motion-safe:duration-300 motion-safe:ease-out ${zoomChromeVisible ? 'pointer-events-auto opacity-100 translate-y-0 scale-100' : 'pointer-events-none opacity-0 translate-y-1.5 scale-[0.94]'}`}
          role="group"
          aria-label="Globe zoom"
          aria-hidden={!zoomChromeVisible}
        >
          <button
            type="button"
            onClick={zoomOut}
            disabled={zoomAtMin}
            tabIndex={zoomChromeVisible ? undefined : -1}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-cyan-100/95 transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-35"
            aria-label="Zoom out on globe"
          >
            <ZoomOut className="h-[1.05rem] w-[1.05rem]" strokeWidth={2.5} aria-hidden />
          </button>
          <button
            type="button"
            onClick={zoomIn}
            disabled={zoomAtMax}
            tabIndex={zoomChromeVisible ? undefined : -1}
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[4px] text-cyan-100/95 transition-colors hover:bg-white/10 disabled:pointer-events-none disabled:opacity-35"
            aria-label="Zoom in on globe"
          >
            <ZoomIn className="h-[1.05rem] w-[1.05rem]" strokeWidth={2.5} aria-hidden />
          </button>
        </div>
      </div>
      <div className="pointer-events-none absolute left-4 top-4 z-[4] max-w-[min(100%,220px)] rounded-full border border-cyan-300/25 bg-black/20 px-3 py-1 text-[10px] font-medium leading-tight tracking-[0.18em] text-cyan-100/90 uppercase backdrop-blur-sm">
        Oolo · Worldwide
      </div>
    </div>
  )
})

SignInAnimatedHero.displayName = 'SignInAnimatedHero'

const MATCH_COUNTRIES = [
  'Afghanistan',
  'Albania',
  'Algeria',
  'Argentina',
  'Australia',
  'Austria',
  'Bangladesh',
  'Belgium',
  'Brazil',
  'Canada',
  'Chile',
  'China',
  'Colombia',
  'Croatia',
  'Czech Republic',
  'Denmark',
  'Egypt',
  'Ethiopia',
  'Finland',
  'France',
  'Germany',
  'Ghana',
  'Greece',
  'Hungary',
  'India',
  'Indonesia',
  'Iran',
  'Iraq',
  'Ireland',
  'Israel',
  'Italy',
  'Japan',
  'Jordan',
  'Kenya',
  'Malaysia',
  'Mexico',
  'Morocco',
  'Netherlands',
  'New Zealand',
  'Nigeria',
  'Norway',
  'Pakistan',
  'Peru',
  'Philippines',
  'Poland',
  'Portugal',
  'Romania',
  'Russia',
  'Saudi Arabia',
  'South Africa',
  'South Korea',
  'Spain',
  'Sri Lanka',
  'Sweden',
  'Switzerland',
  'Tanzania',
  'Thailand',
  'Turkey',
  'Uganda',
  'Ukraine',
  'United Arab Emirates',
  'United Kingdom',
  'United States',
  'Venezuela',
  'Vietnam',
  'Zimbabwe',
] as const

function SignInPageContent() {
  const { theme, isDark, setTheme } = useTheme()
  const { handleSignIn, handleLogout } = useApp()
  const [googleLoading, setGoogleLoading] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [continueLoading, setContinueLoading] = useState(false)
  const [reportBlockError, setReportBlockError] = useState<string | null>(null)
  /** When true, user chose to sign in with a different account — show Google button again */
  const [forceGoogleChooser, setForceGoogleChooser] = useState(false)
  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
  /** Full-width GSI button: width is set in px (GSI API); measured from this row. */
  const googleRowRef = useRef<HTMLDivElement>(null)
  const [googleButtonWidth, setGoogleButtonWidth] = useState(400)
  const REPORT_BLOCKED_MESSAGE_KEY = 'oolo_report_blocked_message'

  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialSettingsTab, setInitialSettingsTab] = useState('account')
  /** null = first health check in flight; only enable “Continue as” when true */
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null)
  const [backendHealthMessage, setBackendHealthMessage] = useState('')
  /** Current attempt index during the sign-in health sequence; 0 when idle / no session */
  const [backendHealthAttempt, setBackendHealthAttempt] = useState(0)
  const [backendHealthRetrying, setBackendHealthRetrying] = useState(false)

  const storedUser = getStoredUser()
  const continueAsName = displayNameFromUser(storedUser)

  const initialMatchFilters = getMatchFilters()
  const [matchGender, setMatchGender] = useState<string>(initialMatchFilters.matchGender ?? '')
  const [matchCountry, setMatchCountry] = useState<string>(initialMatchFilters.matchCountry ?? '')

  useEffect(() => {
    try {
      const raw = localStorage.getItem(REPORT_BLOCKED_MESSAGE_KEY)
      if (raw) {
        setReportBlockError(raw)
        setContinueLoading(false)
        localStorage.removeItem(REPORT_BLOCKED_MESSAGE_KEY)
      }
    } catch {
      // ignore
    }
  }, [])

  const hasStoredSession = Boolean(getStoredToken() && storedUser && !forceGoogleChooser)

  useLayoutEffect(() => {
    if (hasStoredSession || !googleClientId) return
    const el = googleRowRef.current
    if (!el) return
    const measure = () => {
      const w = el.getBoundingClientRect().width
      if (w >= 200) setGoogleButtonWidth(Math.floor(w))
    }
    measure()
    const ro = new ResizeObserver(() => measure())
    ro.observe(el)
    return () => ro.disconnect()
  }, [hasStoredSession, googleClientId])

  /** One /health on load when continuing a session; if offline, same route retries every 5s (8 attempts total) then stops — no polling while healthy. */
  useEffect(() => {
    if (!hasStoredSession) {
      setBackendReachable(null)
      setBackendHealthMessage('')
      setBackendHealthAttempt(0)
      setBackendHealthRetrying(false)
      return
    }

    const RETRY_MS = SIGN_IN_HEALTH_RETRY_MS
    const MAX_ATTEMPTS = SIGN_IN_HEALTH_MAX_ATTEMPTS

    let cancelled = false
    let timeoutId: ReturnType<typeof setTimeout> | undefined
    let attempt = 0

    const runAttempt = async () => {
      attempt += 1
      if (!cancelled) {
        setBackendHealthAttempt(attempt)
      }
      const r = await fetchBackendHealth()
      if (cancelled) return
      if (r.ok) {
        setBackendReachable(true)
        setBackendHealthMessage('')
        setBackendHealthRetrying(false)
        return
      }
      setBackendReachable(false)
      setBackendHealthMessage(r.message)
      if (attempt < MAX_ATTEMPTS) {
        if (!cancelled) setBackendHealthRetrying(true)
        timeoutId = window.setTimeout(() => void runAttempt(), RETRY_MS)
      } else {
        setBackendHealthRetrying(false)
      }
    }

    setBackendReachable(null)
    setBackendHealthMessage('')
    setBackendHealthAttempt(0)
    setBackendHealthRetrying(false)
    void runAttempt()

    return () => {
      cancelled = true
      if (timeoutId !== undefined) window.clearTimeout(timeoutId)
    }
  }, [hasStoredSession])

  const handleContinueAsSignedInUser = () => {
    if (!storedUser || continueLoading) return
    setContinueLoading(true)
    setReportBlockError(null)
    handleSignIn(storedUser)
  }

  const handleOpenSettingsFromHeader = (tab?: string) => {
    if (!storedUser) return

    const validTabs = new Set(['account', 'billing', 'privacy', 'preferences'])
    const nextTab = tab && validTabs.has(tab) ? tab : 'account'

    setInitialSettingsTab(nextTab)
    setIsSettingsOpen(true)
  }

  const handleLogoutFromHeader = () => {
    clearAuthSession()
    handleLogout()
  }

  const handleUseDifferentAccount = () => {
    clearAuthSession()
    setForceGoogleChooser(true)
    setGoogleError(null)
  }

  const handleGoogleSuccess = async (cred: CredentialResponse) => {
    if (!cred.credential) {
      setGoogleError('No credential returned from Google')
      return
    }
    setGoogleError(null)
    setGoogleLoading(true)
    try {
      const { user } = await signInWithGoogleCredential(cred.credential)
      handleSignIn(user)
    } catch (e) {
      setGoogleError(e instanceof Error ? e.message : 'Sign-in failed')
    } finally {
      setGoogleLoading(false)
    }
  }

  const rootClass = isDark
    ? 'h-screen flex flex-col bg-[#09090f] text-white'
    : 'h-screen flex flex-col bg-[#f4f6ff] text-gray-900'

  /**
   * Card shell: exactly two flex children — (1) globe column (2) form column.
   * Mobile: column stack, both `w-full` (no side gutters). Desktop: row, 52% / 48%.
   * Below `lg`: card capped at 500px (stacked globe + form). `md:` would unlock 896px on tablets — too wide.
   * From `lg` up: `max-w-4xl` with side-by-side columns.
   */
  const splitShellClass = isDark
    ? 'w-full max-w-[min(100%,500px)] lg:max-w-4xl min-h-0 rounded-[28px] overflow-hidden flex flex-col lg:flex-row items-stretch border border-white/[0.08] bg-[#12121a]/80 shadow-2xl shadow-black/40 mx-auto'
    : 'w-full max-w-[min(100%,500px)] lg:max-w-4xl min-h-0 rounded-[28px] overflow-hidden flex flex-col lg:flex-row items-stretch border border-gray-200 bg-white shadow-2xl shadow-gray-200/50 mx-auto'

  const splitDividerClass = isDark ? 'border-white/[0.06]' : 'border-gray-200/90'

  const heroColumnClass = `w-full min-w-0 lg:w-[52%] lg:flex-shrink-0 border-b lg:border-b-0 lg:border-r ${splitDividerClass}`

  const formPanelClass = isDark
    ? 'w-full min-w-0 lg:w-[48%] lg:flex-shrink-0 flex min-h-0 flex-col justify-start lg:justify-center text-left px-5 py-6 sm:px-6 lg:px-7 bg-[#1e1e26] lg:h-full'
    : 'w-full min-w-0 lg:w-[48%] lg:flex-shrink-0 flex min-h-0 flex-col justify-start lg:justify-center text-left px-5 py-6 sm:px-6 lg:px-7 bg-[#fafbff] lg:h-full'

  const titleClass = isDark ? 'text-2xl sm:text-3xl font-bold text-white' : 'text-2xl sm:text-3xl font-bold text-gray-900'
  const bodyTextClass = isDark ? 'text-gray-400 leading-snug text-sm' : 'text-gray-600 leading-snug text-sm'

  const primaryBtnClass =
    'w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 px-5 rounded-xl transition-all shadow-md shadow-blue-900/25 hover:shadow-lg hover:shadow-blue-600/30 hover:-translate-y-0.5 active:translate-y-0 active:bg-blue-700 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:pointer-events-none disabled:translate-y-0 disabled:shadow-none text-sm'

  /* Footer row: online count, lobby queue, per-country breakdown — disabled for a cleaner sign-in; re-enable import + useApp fields + block below.
  const statsClass =
    'mt-8 flex justify-center gap-6 text-sm text-gray-500 pb-[max(7rem,env(safe-area-inset-bottom,0px)+4rem)] md:pb-10'
  */

  const selectBaseClass =
    'w-full px-3 py-2 pr-9 rounded-xl border-2 text-sm font-medium appearance-none transition-all focus:outline-none cursor-pointer'

  return (
    <div className={rootClass}>
      <GlobalHeader onOpenSettings={handleOpenSettingsFromHeader} onLogout={handleLogoutFromHeader} />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onThemeChange={(newTheme: 'light' | 'dark') => setTheme(newTheme)}
        userName={storedUser?.name || continueAsName}
        initialTab={initialSettingsTab}
      />
      {/* flex-1 min-h-0 bounds height for overflow-y-auto. Inner min-h-full + my-auto centers
          the card when short; auto margins collapse when tall so the top isn’t clipped. */}
      <div className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-y-contain scroll-smooth">
        <div className="flex min-h-full w-full flex-col px-4 sm:px-6 md:px-8 lg:px-10 py-3 sm:py-4 md:py-5">
          <div className="my-auto flex w-full flex-col items-center">
            <div className={splitShellClass}>
            <div className={heroColumnClass}>
              <SignInAnimatedHero />
            </div>

            <div className={formPanelClass}>
            <div className="flex w-full flex-col gap-4 lg:gap-5">
          <h1 className={titleClass}>Someone&apos;s already waiting.</h1>
          <p className={`${bodyTextClass} max-w-lg`}>
            Meet real people. Chat, play, and actually have fun — no algorithm, just humans.
          </p>

          {!googleClientId ? (
            <>
              <div
                className={`w-full py-3 px-4 rounded-xl mb-2 text-left text-sm ${
                  isDark ? 'bg-amber-500/10 text-amber-200 border border-amber-500/30' : 'bg-amber-50 text-amber-900 border border-amber-200'
                }`}
              >
                Set <code className="text-xs">VITE_GOOGLE_CLIENT_ID</code> and server{' '}
                <code className="text-xs">GOOGLE_CLIENT_ID</code> / <code className="text-xs">JWT_SECRET</code> to enable Google Sign-In.
              </div>
              <SignInTrustLine isDark={isDark} />
            </>
          ) : hasStoredSession ? (
            <div className="w-full mb-2 flex flex-col items-stretch gap-2.5">
              {/* User profile card */}
              <div className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl border ${
                isDark ? 'bg-white/[0.04] border-white/[0.08]' : 'bg-gray-50 border-gray-200'
              }`}>
                {storedUser?.picture ? (
                  <img
                    src={storedUser.picture}
                    alt={continueAsName}
                    className="w-12 h-12 rounded-full object-cover flex-shrink-0 ring-2 ring-indigo-500/30"
                  />
                ) : (
                  <div className={`w-12 h-12 rounded-full flex-shrink-0 flex items-center justify-center text-lg font-bold ${
                    isDark ? 'bg-indigo-600 text-white' : 'bg-indigo-100 text-indigo-700'
                  }`}>
                    {continueAsName.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="flex flex-col min-w-0 text-left">
                  <span className={`font-bold text-base truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    {storedUser?.name || continueAsName}
                  </span>
                  {storedUser?.email && (
                    <span className={`text-sm truncate ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                      {storedUser.email}
                    </span>
                  )}
                </div>
              </div>

              <div className="w-full flex flex-col gap-2 mt-1">
                <div className="w-full text-left">
                  <div className={`text-sm font-semibold mb-0.5 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    Who do you want to meet?
                  </div>
                  <p className={`text-[11px] leading-snug mb-2 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                    Filters help us find your best match.
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className={`text-[11px] font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                        Gender
                      </span>
                      <div className="relative">
                      <select
                        id="signin-match-gender"
                        value={matchGender}
                        onChange={(e) => {
                          const value = e.target.value
                          setMatchGender(value)
                          setMatchFilters({ matchGender: value || null })
                        }}
                        className={`${selectBaseClass} ${
                          isDark
                            ? matchGender
                              ? 'bg-white/[0.04] border-indigo-500/60 text-white'
                              : 'bg-white/[0.04] border-white/[0.12] text-white/60'
                            : matchGender
                              ? 'bg-gray-50 border-[#1337ec] text-gray-900'
                              : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                        aria-label="Gender preference for matching"
                      >
                        {MATCH_GENDERS.map((g) => {
                          const label =
                            g.value === ''
                              ? 'Any gender'
                              : `${'emoji' in g ? (g.emoji as string) + ' ' : ''}${g.label}`
                          return (
                            <option key={g.value} value={g.value}>
                              {label}
                            </option>
                          )
                        })}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                        <svg className={`w-5 h-5 ${isDark ? 'text-white/40' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className={`text-[11px] font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                        Region
                      </span>
                      <div className="relative">
                      <select
                        id="signin-match-region"
                        value={matchCountry}
                        onChange={(e) => {
                          const value = e.target.value
                          setMatchCountry(value)
                          setMatchFilters({ matchCountry: value || null })
                        }}
                        className={`${selectBaseClass} ${
                          isDark
                            ? matchCountry
                              ? 'bg-white/[0.04] border-indigo-500/60 text-white'
                              : 'bg-white/[0.04] border-white/[0.12] text-white/60'
                            : matchCountry
                              ? 'bg-gray-50 border-[#1337ec] text-gray-900'
                              : 'bg-gray-50 border-gray-200 text-gray-400'
                        }`}
                        aria-label="Region preference for matching"
                      >
                        <option value="">Anywhere</option>
                        {MATCH_COUNTRIES.map((country) => (
                          <option key={country} value={country}>
                            {country}
                          </option>
                        ))}
                      </select>
                      <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                        <svg className={`w-5 h-5 ${isDark ? 'text-white/40' : 'text-gray-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                        </svg>
                      </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <SignInTrustLine isDark={isDark} />

              <button
                type="button"
                onClick={handleContinueAsSignedInUser}
                className={primaryBtnClass}
                disabled={continueLoading || backendReachable !== true}
                aria-busy={continueLoading}
              >
                {continueLoading && (
                  <span
                    className="w-5 h-5 border-2 border-white/60 border-t-transparent rounded-full animate-spin"
                    aria-hidden="true"
                  />
                )}
                <span className="flex items-center justify-center gap-2 flex-wrap">
                  {continueLoading ? (
                    <>Connecting…</>
                  ) : (
                    <>
                      <span>
                        Start meeting people
                      </span>
                      <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                    </>
                  )}
                </span>
              </button>
              {backendReachable === null && (
                <p
                  className={`text-sm text-left ${isDark ? 'text-gray-400' : 'text-gray-500'}`}
                  role="status"
                >
                  Checking server connection…
                </p>
              )}
              {backendReachable === false && (
                <div
                  className={`text-sm text-left leading-relaxed space-y-1.5 ${isDark ? 'text-amber-200/90' : 'text-amber-800'}`}
                  role="alert"
                >
                  <p className="font-semibold">Server unavailable</p>
                  <p>
                    {backendHealthMessage ||
                      'Could not reach the Oolo backend. Start the server or check your network.'}
                  </p>
                  {backendHealthRetrying && backendHealthAttempt > 0 && (
                    <p className={`text-xs ${isDark ? 'text-amber-200/75' : 'text-amber-900/85'}`}>
                      Retrying… attempt {backendHealthAttempt} of {SIGN_IN_HEALTH_MAX_ATTEMPTS} (next in{' '}
                      {Math.round(SIGN_IN_HEALTH_RETRY_MS / 1000)}s)
                    </p>
                  )}
                  {!backendHealthRetrying && backendHealthAttempt >= SIGN_IN_HEALTH_MAX_ATTEMPTS && (
                    <p className={`text-xs ${isDark ? 'text-amber-200/75' : 'text-amber-900/85'}`}>
                      Automatic retries stopped. Start the backend and refresh this page to try again.
                    </p>
                  )}
                </div>
              )}
              {reportBlockError && (
                <p className={`mt-2 text-sm ${isDark ? 'text-red-300' : 'text-red-600'} text-left`}>
                  {reportBlockError}
                </p>
              )}
              <p className={`mt-2 text-left text-[11px] leading-normal ${isDark ? 'text-gray-500' : 'text-gray-600'}`}>
                Not you?{' '}
                <button
                  type="button"
                  onClick={handleUseDifferentAccount}
                  className={`cursor-pointer font-bold underline underline-offset-2 transition-colors ${
                    isDark
                      ? 'text-red-400 decoration-red-400/45 hover:text-red-300 hover:decoration-red-300/60'
                      : 'text-red-900 decoration-red-900/40 hover:text-red-800 hover:decoration-red-800/50'
                  }`}
                  aria-label="Log out and use a different account"
                >
                  Log out
                </button>
              </p>
            </div>
          ) : (
            <div className="w-full mb-2 flex flex-col items-stretch gap-3">
              <SignInTrustLine isDark={isDark} />
              <div className="flex items-center gap-3 w-full">
                <div className={`flex-1 h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />
                <span className={`text-xs font-medium shrink-0 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                  Continue with
                </span>
                <div className={`flex-1 h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />
              </div>
              <div
                ref={googleRowRef}
                className={`w-full rounded-[4px] overflow-hidden ${
                  isDark ? 'border border-white/[0.12]' : ''
                } ${googleLoading ? 'pointer-events-none opacity-70' : ''}`}
                aria-busy={googleLoading}
              >
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setGoogleError('Google Sign-In was cancelled or failed')}
                  useOneTap={false}
                  theme={isDark ? 'filled_black' : 'outline'}
                  size="large"
                  text="signin_with"
                  shape="rectangular"
                  width={googleButtonWidth}
                  logo_alignment="left"
                  containerProps={{ className: 'w-full' }}
                />
              </div>
              {googleError && (
                <p className="text-sm text-red-400 text-left w-full" role="alert">
                  {googleError}
                </p>
              )}
            </div>
          )}

          <div className="text-[11px] sm:text-xs leading-relaxed space-y-1">
            <p className={isDark ? 'text-gray-500' : 'text-gray-600'}>
              By continuing you agree to our{' '}
              <Link
                to={ROUTES.TERMS}
                className={`font-medium hover:underline ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500'}`}
              >
                Terms
              </Link>
              {' · '}
              <Link
                to={ROUTES.PRIVACY}
                className={`font-medium hover:underline ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500'}`}
              >
                Privacy
              </Link>
              {' · '}
              <Link
                to={ROUTES.SAFETY}
                className={`font-medium hover:underline ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500'}`}
              >
                Guidelines
              </Link>
            </p>
            <p className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
              You confirm you are 18 or older.
            </p>
          </div>
            </div>
            </div>
          </div>
          </div>

        {/*
        Live stats (online, lobby queue, country breakdown) — uncomment statsClass above, restore useApp counts + LiveCountryStatsColumn import, then uncomment this block.
        <div className={statsClass}>
          <div className="text-center">
            <div className="font-bold text-lg">{(onlineCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Online Now</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">{(queueCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Waiting in Lobby</div>
          </div>
          <LiveCountryStatsColumn
            countryCount={countryCount || 0}
            breakdown={liveCountryBreakdown}
            isDark={isDark}
          />
        </div>
        */}
        </div>
      </div>
    </div>
  )
}

export default function SignInPage() {
  const clientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
  if (!clientId) {
    console.warn('VITE_GOOGLE_CLIENT_ID is not set; Google Sign-In will not work until configured.')
    return <SignInPageContent />
  }
  return (
    <GoogleOAuthProvider clientId={clientId}>
      <SignInPageContent />
    </GoogleOAuthProvider>
  )
}
