import React, { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom'

const LandingPage = lazy(() => import('./components/LandingPage'))
const StartPage = lazy(() => import('./components/StartPage'))
const CallPage = lazy(() => import('./components/dashboard/CallPage'))
const TermsPage = lazy(() => import('./components/legal/TermsPage'))
const PrivacyPolicyPage = lazy(() => import('./components/legal/PrivacyPolicyPage'))
const SafetyPage = lazy(() => import('./components/legal/SafetyPage'))
const HelpCenterPage = lazy(() => import('./components/legal/HelpCenterPage'))
const MetricsPage = lazy(() => import('./components/metrics/MetricsPage'))

function RouteFallback() {
  return (
    <div className="w-full h-full flex items-center justify-center text-neutral-500 dark:text-neutral-400 text-sm">
      Loading…
    </div>
  )
}
import { AppContext, type AppContextValue } from './context/AppContext'
import { getSignalingWsUrl } from './lib/api'
import { ROUTES } from './routes'

const SIGNALING_SERVER = getSignalingWsUrl()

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
const NICKNAME_KEY = 'oolo_nickname'

function readStoredNickname(): string {
  try {
    const v = localStorage.getItem(NICKNAME_KEY)
    return v && v.trim() ? v.trim() : ''
  } catch {
    return ''
  }
}

/** Only these routes need the signaling socket. Keeping `/` and legal pages off the socket avoids blocking bfcache (open WebSocket disqualifies the page in Chromium). */
const PATHS_NEED_SIGNALING = new Set<string>([ROUTES.START, ROUTES.CALL])

export default function App() {
  const navigate = useNavigate()
  const location = useLocation()
  const needsSignaling = PATHS_NEED_SIGNALING.has(location.pathname)
  const [ws, setWs] = useState<WebSocket | null>(null)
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
  const [userName, setUserNameState] = useState<string>(() => readStoredNickname() || GUEST_NAME)
  const userNameRef = useRef(userName)
  const [lobbyNotification, setLobbyNotification] = useState<{ userName: string; message: string; shownAt: number } | null>(null)

  const setUserName = useCallback((name: string) => {
    const finalName = name.trim() || GUEST_NAME
    userNameRef.current = finalName
    setUserNameState(finalName)
    try {
      if (finalName === GUEST_NAME) localStorage.removeItem(NICKNAME_KEY)
      else localStorage.setItem(NICKNAME_KEY, finalName)
    } catch {
      // ignore storage failures
    }
  }, [])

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
        userName?: string
        message?: string
      }
      if (msg.type === 'id') {
        setUserId(msg.id ?? null)
        if (msg.vapidPublicKey) setVapidPublicKey(msg.vapidPublicKey)
        socket.send(JSON.stringify({ type: 'setUsername', username: userNameRef.current }))
        void refreshPushEnabled()
        if (msg.vapidPublicKey && 'PushManager' in window && 'serviceWorker' in navigator) {
          // Subscribe only if the permission is already granted.
          void registerPushSubscription(socket, msg.vapidPublicKey).then(() => {
            void refreshPushEnabled()
          })
        }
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
      setLobbyNotification(null)
    }
  }, [needsSignaling])

  const startCall = useCallback((nameOverride?: string) => {
    if (nameOverride !== undefined) setUserName(nameOverride)
    const finalName = userNameRef.current
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'setUsername', username: finalName }))
    }
    setIsInCall(true)
    navigate(ROUTES.CALL)
  }, [navigate, setUserName, ws])

  const handleEndCall = useCallback(() => {
    setIsInCall(false)
    navigate(ROUTES.HOME)
  }, [navigate])

  const contextValue: AppContextValue = {
    ws,
    userId,
    userName,
    notificationPermission,
    pushEnabled,
    setUserName,
    isInCall,
    lobbyNotification,
    startCall,
    handleEndCall,
    enablePushNotifications,
    disablePushNotifications,
    requestNotificationPermission,
  }

  return (
    <AppContext.Provider value={contextValue}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path={ROUTES.HOME} element={<LandingPage />} />
          <Route path={ROUTES.START} element={<StartPage />} />
          {/* Old sign-in / onboarding links go to the start page. */}
          <Route path="/sign-in" element={<Navigate to={ROUTES.START} replace />} />
          <Route path="/onboarding" element={<Navigate to={ROUTES.START} replace />} />
          <Route
            path={ROUTES.CALL}
            element={
              isInCall ? (
                <div className="app">
                  {lobbyNotification && (
                    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] px-4 py-3 bg-amber-600 text-white rounded-lg shadow-lg max-w-[90vw]">
                      <span>{lobbyNotification.message}</span>
                    </div>
                  )}
                  <CallPage ws={ws} userId={userId} userName={userName} onEndCall={handleEndCall} />
                </div>
              ) : (
                <Navigate to={ROUTES.START} replace />
              )
            }
          />
          <Route path={ROUTES.TERMS} element={<TermsPage />} />
          <Route path={ROUTES.PRIVACY} element={<PrivacyPolicyPage />} />
          <Route path={ROUTES.SAFETY} element={<SafetyPage />} />
          <Route path={ROUTES.HELP} element={<HelpCenterPage />} />
          <Route path={ROUTES.METRICS} element={<MetricsPage />} />
          <Route path="*" element={<Navigate to={ROUTES.HOME} replace />} />
        </Routes>
      </Suspense>
    </AppContext.Provider>
  )
}
