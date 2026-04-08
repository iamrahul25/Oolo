import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'

const LandingPage = lazy(() => import('./components/LandingPage'))
const SignInPage = lazy(() => import('./components/auth/SignInPage'))
const OnboardingPage = lazy(() => import('./components/auth/OnboardingPage'))
const CallPage = lazy(() => import('./components/dashboard/CallPage'))
const TermsPage = lazy(() => import('./components/legal/TermsPage'))
const PrivacyPolicyPage = lazy(() => import('./components/legal/PrivacyPolicyPage'))
const SafetyPage = lazy(() => import('./components/legal/SafetyPage'))
const HelpCenterPage = lazy(() => import('./components/legal/HelpCenterPage'))
const SuggestionsPage = lazy(() => import('./components/suggestions/SuggestionsPage'))
const MetricsPage = lazy(() => import('./components/metrics/MetricsPage'))

function RouteFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center text-neutral-500 dark:text-neutral-400 text-sm">
      Loading…
    </div>
  )
}
import { AppContext, type AppContextValue, type LiveCountryBreakdownEntry } from './context/AppContext'
import type { AuthUser } from './lib/authApi'
import { fetchMe, getStoredUser, updateStoredUser } from './lib/authApi'
import { ROUTES } from './routes'
import { identifyPostHogUser, isPostHogEnabled, resetPostHogUser } from './lib/posthog'

function syncPostHogFromSession(): void {
  if (!isPostHogEnabled()) return
  const u = getStoredUser()
  if (u?.id) {
    identifyPostHogUser(u.id, { email: u.email, name: u.name })
  }
}

const _serverUrl = (import.meta.env.VITE_SIGNALING_SERVER_URL as string) || 'http://localhost:4001'
const SIGNALING_SERVER = _serverUrl.replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://')

function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const output = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i)
  return output
}

async function registerPushSubscription(socket: WebSocket, vapidPublicKey: string): Promise<void> {
  try {
    const reg = await navigator.serviceWorker.ready
    // Only subscribe if permission is already granted.
    // The UI toggle will request permission when the user explicitly enables notifications.
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource
      })
    }
    if (sub && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'pushSubscription', subscription: sub.toJSON() }))
    }
  } catch (e) {
    console.warn('Push subscription failed:', e)
  }
}

const GUEST_NAME = 'Guest'
const REPORT_BLOCKED_MESSAGE_KEY = 'oolo_report_blocked_message'

/** Only these routes need the signaling socket. Keeping `/` and legal pages off the socket avoids blocking bfcache (open WebSocket disqualifies the page in Chromium). */
const PATHS_NEED_SIGNALING = new Set<string>([ROUTES.SIGN_IN, ROUTES.ONBOARDING, ROUTES.CALL])

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const needsSignaling = PATHS_NEED_SIGNALING.has(location.pathname)
  const [ws, setWs] = useState<WebSocket | null>(null)
  const [onlineCount, setOnlineCount] = useState(0)
  const [queueCount, setQueueCount] = useState(0)
  const [countryCount, setCountryCount] = useState(0)
  const [liveCountryBreakdown, setLiveCountryBreakdown] = useState<LiveCountryBreakdownEntry[]>([])
  const [isInCall, setIsInCall] = useState(false)
  const [userId, setUserId] = useState<string | null>(null)
  const [vapidPublicKey, setVapidPublicKey] = useState<string | null>(null)
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | null>(() => {
    if (typeof Notification === 'undefined') return null
    return Notification.permission
  })
  const [pushEnabled, setPushEnabled] = useState(false)
  const pushEnabledRef = useRef(pushEnabled)
  useEffect(() => {
    pushEnabledRef.current = pushEnabled
  }, [pushEnabled])
  const [userName, setUserName] = useState<string>(() => {
    const stored = getStoredUser()
    if (stored?.name) {
      const first = stored.name.trim().split(/\s+/)[0]
      if (first) return first
    }
    return GUEST_NAME
  })
  const [lobbyNotification, setLobbyNotification] = useState<{ userName: string; message: string; shownAt: number } | null>(null)
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [isOnboarded, setIsOnboarded] = useState(false)
  const ooloEmail = (import.meta.env.VITE_OOLO_EMAIL as string)

  useEffect(() => {
    if (!isPostHogEnabled()) return
    if (!isSignedIn) {
      resetPostHogUser()
      return
    }
    syncPostHogFromSession()
  }, [isSignedIn, isOnboarded])

  const refreshPushEnabled = useCallback(async () => {
    try {
      if (!('serviceWorker' in navigator)) {
        setPushEnabled(false)
        return
      }
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      setPushEnabled(!!sub)
    } catch {
      setPushEnabled(false)
    }
  }, [])

  const requestNotificationPermission = useCallback(async (): Promise<NotificationPermission | null> => {
    try {
      if (typeof Notification === 'undefined') return null
      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)
      return permission
    } catch (e) {
      console.warn('Request notification permission failed:', e)
      return null
    }
  }, [])

  const enablePushNotifications = useCallback(async () => {
    try {
      if (typeof Notification === 'undefined') return
      const permission = await Notification.requestPermission()
      setNotificationPermission(permission)
      if (permission !== 'granted') return

      if (!vapidPublicKey) {
        // VAPID public key is provided by the server over the websocket.
        // If it's not available yet, we'll wait until `id` message arrives.
        await refreshPushEnabled()
        return
      }

      if (!ws || ws.readyState !== WebSocket.OPEN) return
      await registerPushSubscription(ws, vapidPublicKey)
      await refreshPushEnabled()
    } catch (e) {
      console.warn('Enable push failed:', e)
    }
  }, [refreshPushEnabled, vapidPublicKey, ws])

  const disablePushNotifications = useCallback(async () => {
    try {
      if (!('serviceWorker' in navigator)) return
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (sub) await sub.unsubscribe()

      setPushEnabled(false)
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: 'pushSubscriptionUnsubscribe' }))
      }
    } catch (e) {
      console.warn('Disable push failed:', e)
    }
  }, [ws])

  const NOTIFY_TOAST_MS = 5000
  useEffect(() => {
    if (!lobbyNotification?.shownAt) return
    const check = () => {
      if (Date.now() - lobbyNotification.shownAt >= NOTIFY_TOAST_MS) {
        setLobbyNotification(null)
      }
    }
    const id = setInterval(check, 500)
    check()
    return () => clearInterval(id)
  }, [lobbyNotification?.shownAt])

  useEffect(() => {
    if (!needsSignaling) {
      return
    }

    let active = true
    const socket = new WebSocket(SIGNALING_SERVER)

    socket.onopen = () => {
      if (!active) return
      console.log(`[WebSocket] Connected to signaling server: ${SIGNALING_SERVER}`)
      setWs(socket)
    }

    socket.onmessage = (ev: MessageEvent) => {
      if (!active) return
      const msg = JSON.parse(ev.data) as {
        type: string
        id?: string
        vapidPublicKey?: string
        count?: number
        queueCount?: number
        countryCount?: number
        countryBreakdown?: unknown
        userName?: string
        message?: string
      }
      if (msg.type === 'id') {
        setUserId(msg.id ?? null)
        if (msg.vapidPublicKey) setVapidPublicKey(msg.vapidPublicKey)
        setUserName((prev) => {
          if (prev) {
            const stored = getStoredUser()
            socket.send(JSON.stringify({
              type: 'setUsername',
              username: prev,
              country: stored?.country ?? null,
              gender: stored?.gender ?? null,
            }))
          }
          return prev
        })
        void refreshPushEnabled()
        if (msg.vapidPublicKey && 'PushManager' in window && 'serviceWorker' in navigator) {
          // Subscribe only if the permission is already granted.
          void registerPushSubscription(socket, msg.vapidPublicKey).then(() => {
            void refreshPushEnabled()
          })
        }
      }
      if (msg.type === 'onlineCount') {
        setOnlineCount(msg.count ?? 0)
        if (msg.queueCount !== undefined) setQueueCount(msg.queueCount)
        setCountryCount(msg.countryCount ?? 0)
        const raw = msg.countryBreakdown
        const next: LiveCountryBreakdownEntry[] = []
        if (Array.isArray(raw)) {
          for (const row of raw) {
            if (!row || typeof row !== 'object') continue
            const o = row as { country?: unknown; count?: unknown }
            if (typeof o.country !== 'string') continue
            const c = o.country.trim()
            if (!c) continue
            const n =
              typeof o.count === 'number' && Number.isFinite(o.count) ? Math.max(0, Math.floor(o.count)) : 0
            if (n > 0) next.push({ country: c, count: n })
          }
        }
        next.sort((a, b) => b.count - a.count || a.country.localeCompare(b.country))
        setLiveCountryBreakdown(next)
      }
      if (msg.type === 'queueCount') {
        setQueueCount(msg.count ?? 0)
      }
      if (msg.type === 'lobbyWaitingNotification' && msg.userName != null && msg.message != null) {
        setLobbyNotification({ userName: msg.userName, message: msg.message, shownAt: Date.now() })
        if (typeof Notification !== 'undefined') {
          // Only show browser notifications if the user has enabled push notifications.
          // (Notification.permission cannot be programmatically toggled; we respect the user's toggle by
          // gating the actual Notification API calls.)
          if (pushEnabledRef.current) {
            if (Notification.permission === 'granted') {
              new Notification('Oolo', { body: msg.message })
            } else if (Notification.permission === 'default') {
              Notification.requestPermission().then((p) => {
                if (p === 'granted') new Notification('Oolo', { body: msg.message })
              })
            }
          }
        }
      }

      if (msg.type === 'report_blocked') {
        const reportedCount = Number((msg as { reported_count?: number }).reported_count ?? 0)
        const message =
          `You are reported more than 3 times. Kindly mail the team at ${ooloEmail} to get unblocked.`

        try {
          localStorage.setItem(REPORT_BLOCKED_MESSAGE_KEY, message)
        } catch {
          // ignore storage failures
        }

        // Ensure the user does not remain in /call routes.
        setIsInCall(false)
        setIsOnboarded(false)
        setIsSignedIn(false)
        navigate(ROUTES.SIGN_IN)
        void reportedCount
      }
    }

    socket.onclose = (event) => {
      if (!active) return
      console.log(`[WebSocket] Disconnected from signaling server: ${SIGNALING_SERVER}. Code: ${event.code}, Reason: ${event.reason}`)
      setWs(null)
    }

    socket.onerror = (error: Event) => {
      console.error(`[WebSocket] Connection error with ${SIGNALING_SERVER}:`, error)
    }

    return () => {
      active = false
      if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
        socket.close()
      }
      setWs(null)
      setUserId(null)
      setVapidPublicKey(null)
      setOnlineCount(0)
      setQueueCount(0)
      setCountryCount(0)
      setLiveCountryBreakdown([])
      setLobbyNotification(null)
    }
  }, [needsSignaling])

  // Let the signaling server know the DB UUID for this authenticated user,
  // so it can include the peer's DB id in the `matched` payload.
  useEffect(() => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (!isSignedIn) return
    const stored = getStoredUser()
    const dbUserId = stored?.id ?? null
    if (!dbUserId) return
    ws.send(JSON.stringify({ type: 'setDbUserId', dbUserId }))
  }, [ws, isSignedIn])

  const startCall = useCallback((nameOverride?: string) => {
    setUserName((prev) => {
      const finalName = nameOverride || prev || GUEST_NAME
      if (ws && ws.readyState === WebSocket.OPEN && finalName) {
        const stored = getStoredUser()
        ws.send(JSON.stringify({
          type: 'setUsername',
          username: finalName,
          country: stored?.country ?? null,
          gender: stored?.gender ?? null,
        }))
      }
      return finalName
    })
    setIsInCall(true)
  }, [ws])

  const handleEndCall = useCallback(() => {
    setIsInCall(false)
    setIsOnboarded(false)
    setIsSignedIn(false)
    navigate(ROUTES.HOME)
  }, [navigate])

  const handleLogout = useCallback(() => {
    setIsInCall(false)
    setIsOnboarded(false)
    setIsSignedIn(false)
    navigate(ROUTES.HOME)
  }, [navigate])

  const handleSignIn = useCallback(async (user?: AuthUser) => {
    if (user?.name) {
      const first = user.name.trim().split(/\s+/)[0]
      if (first) {
        setUserName(first)
        if (ws && ws.readyState === WebSocket.OPEN) {
          const stored = getStoredUser()
          ws.send(JSON.stringify({
            type: 'setUsername',
            username: first,
            country: stored?.country ?? null,
            gender: stored?.gender ?? null,
          }))
        }
      }
    }
    setIsSignedIn(true)

    // Check if this user has already completed onboarding in the DB
    try {
      const me = await fetchMe()
      if (me?.onboarded_at) {
        updateStoredUser(me)
        setIsOnboarded(true)
        setIsInCall(true)
        if (me.name) {
          const first = me.name.trim().split(/\s+/)[0]
          if (first) {
            setUserName(first)
            if (ws && ws.readyState === WebSocket.OPEN) {
              ws.send(JSON.stringify({
                type: 'setUsername',
                username: first,
                country: me.country ?? null,
                gender: me.gender ?? null,
              }))
            }
          }
        }
        syncPostHogFromSession()
        navigate(ROUTES.CALL)
        return
      }
    } catch {
      // DB unavailable — fall through to onboarding
    }

    syncPostHogFromSession()
    navigate(ROUTES.ONBOARDING)
  }, [navigate, ws])

  const handleOnboardingComplete = useCallback(async (data?: unknown) => {
    void data
    setIsOnboarded(true)
    setUserName((prev) => {
      const finalName = prev || GUEST_NAME
      if (ws && ws.readyState === WebSocket.OPEN && finalName) {
        const stored = getStoredUser()
        ws.send(JSON.stringify({
          type: 'setUsername',
          username: finalName,
          country: stored?.country ?? null,
          gender: stored?.gender ?? null,
        }))
      }
      return finalName
    })
    setIsInCall(true)
    navigate(ROUTES.CALL)
  }, [navigate, ws])

  const contextValue: AppContextValue = {
    ws,
    onlineCount,
    queueCount,
    countryCount,
    liveCountryBreakdown,
    userId,
    userName,
    notificationPermission,
    pushEnabled,
    setUserName,
    isSignedIn,
    isOnboarded,
    isInCall,
    lobbyNotification,
    startCall,
    handleEndCall,
    handleLogout,
    handleSignIn,
    handleOnboardingComplete,
    enablePushNotifications,
    disablePushNotifications,
    requestNotificationPermission,
  }

  return (
    <AppContext.Provider value={contextValue}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path={ROUTES.HOME} element={<LandingPage />} />
          <Route path={ROUTES.SIGN_IN} element={<SignInPage />} />
          <Route
            path={ROUTES.ONBOARDING}
            element={
              isSignedIn ? (
                <OnboardingPage />
              ) : (
                <Navigate to={ROUTES.SIGN_IN} replace />
              )
            }
          />
          <Route
            path={ROUTES.CALL}
            element={
              isInCall && isSignedIn && isOnboarded ? (
                <div className="app">
                  {lobbyNotification && (
                    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] px-4 py-3 bg-amber-600 text-white rounded-lg shadow-lg max-w-[90vw]">
                      <span>{lobbyNotification.message}</span>
                    </div>
                  )}
                  <CallPage
                    ws={ws}
                    userId={userId}
                    userName={userName}
                    queueCount={queueCount}
                    onlineCount={onlineCount}
                    onEndCall={handleEndCall}
                  />
                </div>
              ) : (
                <Navigate to={isSignedIn ? ROUTES.ONBOARDING : ROUTES.SIGN_IN} replace />
              )
            }
          />
          <Route path={ROUTES.TERMS} element={<TermsPage />} />
          <Route path={ROUTES.PRIVACY} element={<PrivacyPolicyPage />} />
          <Route path={ROUTES.SAFETY} element={<SafetyPage />} />
          <Route path={ROUTES.HELP} element={<HelpCenterPage />} />
          <Route path={ROUTES.SUGGESTIONS} element={<SuggestionsPage />} />
          <Route path={ROUTES.METRICS} element={<MetricsPage />} />
          <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
        </Routes>
      </Suspense>
    </AppContext.Provider>
  )
}
