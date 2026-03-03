import React, { useState, useEffect } from 'react'
import SignInPage from './components/auth/SignInPage'
import OnboardingPage from './components/auth/OnboardingPage'
import CallPage from './components/dashboard/CallPage'

// Get signaling server URL from environment variable
// Vite requires VITE_ prefix for environment variables
const SIGNALING_SERVER = import.meta.env.VITE_SIGNALING_SERVER_URL || 'ws://localhost:4001'

// Convert VAPID public key (base64) to Uint8Array for PushManager
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = atob(base64)
  const output = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; ++i) output[i] = rawData.charCodeAt(i)
  return output
}

// Register for Web Push and send subscription to server (for PWA push when app is closed)
async function registerPushSubscription(socket, vapidPublicKey) {
  try {
    const reg = await navigator.serviceWorker.ready
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission()
    }
    if (Notification.permission !== 'granted') return
    let sub = await reg.pushManager.getSubscription()
    if (!sub) {
      sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
      })
    }
    if (sub && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'pushSubscription', subscription: sub.toJSON() }))
    }
  } catch (e) {
    console.warn('Push subscription failed:', e)
  }
}

// List of random meaningful names
const RANDOM_NAMES = [
  'John', 'Spider', 'Monkey', 'Lion', 'Hima', 'Tiger', 'Eagle', 'Wolf', 
  'Bear', 'Fox', 'Dragon', 'Phoenix', 'Shark', 'Falcon', 'Panther', 'Hawk',
  'Raven', 'Cobra', 'Jaguar', 'Leopard', 'Stallion', 'Thunder', 'Storm', 'Blaze',
  'Shadow', 'Nova', 'Apex', 'Zenith', 'Vortex', 'Nexus', 'Orion', 'Atlas'
]

function getRandomName() {
  return RANDOM_NAMES[Math.floor(Math.random() * RANDOM_NAMES.length)]
}

export default function App() {
  const [ws, setWs] = useState(null)
  const [onlineCount, setOnlineCount] = useState(0)
  const [queueCount, setQueueCount] = useState(0)
  const [isInCall, setIsInCall] = useState(false)
  const [userId, setUserId] = useState(null)
  const [userName, setUserName] = useState(getRandomName())
  const [lobbyNotification, setLobbyNotification] = useState(null) // { userName, message, shownAt } when someone notifies they're waiting
  
  // New auth flow states
  const [isSignedIn, setIsSignedIn] = useState(false)
  const [isOnboarded, setIsOnboarded] = useState(false)

  // Auto-dismiss lobby toast after 5s. Use interval instead of setTimeout so it works when PWA was backgrounded (mobile throttles timers).
  const NOTIFY_TOAST_MS = 5000
  useEffect(() => {
    if (!lobbyNotification?.shownAt) return
    const check = () => {
      if (Date.now() - lobbyNotification.shownAt >= NOTIFY_TOAST_MS) {
        setLobbyNotification(null)
      }
    }
    const id = setInterval(check, 500)
    check() // run once immediately in case 5s already passed (e.g. app was closed)
    return () => clearInterval(id)
  }, [lobbyNotification?.shownAt])

  useEffect(() => {
    // Connect to signaling server on mount
    const socket = new WebSocket(SIGNALING_SERVER)
    
    socket.onopen = () => {
      console.log('Connected to signaling server')
      setWs(socket)
    }

    socket.onmessage = (ev) => {
      const msg = JSON.parse(ev.data)
      if (msg.type === 'id') {
        setUserId(msg.id)
        // Send username to server after receiving ID
        if (userName) {
          socket.send(JSON.stringify({ type: 'setUsername', username: userName }))
        }
        // Register for Web Push so "Notify others" can reach users when PWA is closed
        if (msg.vapidPublicKey && 'PushManager' in window && 'serviceWorker' in navigator) {
          registerPushSubscription(socket, msg.vapidPublicKey)
        }
      }
      if (msg.type === 'onlineCount') {
        setOnlineCount(msg.count)
        if (msg.queueCount !== undefined) {
          setQueueCount(msg.queueCount)
        }
      }
      if (msg.type === 'queueCount') {
        setQueueCount(msg.count)
      }
      if (msg.type === 'lobbyWaitingNotification') {
        const { userName: fromName, message } = msg
        setLobbyNotification({ userName: fromName, message, shownAt: Date.now() })
        if (typeof Notification !== 'undefined') {
          if (Notification.permission === 'granted') {
            new Notification('AnyConnect', { body: message })
          } else if (Notification.permission === 'default') {
            Notification.requestPermission().then((p) => {
              if (p === 'granted') new Notification('AnyConnect', { body: message })
            })
          }
        }
      }
    }

    socket.onclose = () => {
      console.log('Disconnected from signaling server')
      setWs(null)
    }

    socket.onerror = (error) => {
      console.error('WebSocket error:', error)
    }

    return () => {
      if (socket.readyState === WebSocket.OPEN) {
        socket.close()
      }
    }
  }, [])

  const startCall = (nameOverride) => {
    const finalName = nameOverride || userName || getRandomName()
    setUserName(finalName)
    if (ws && ws.readyState === WebSocket.OPEN && finalName) {
      ws.send(JSON.stringify({ type: 'setUsername', username: finalName }))
    }
    setIsInCall(true)
  }

  const handleEndCall = () => {
    setIsInCall(false)
    setIsOnboarded(false)
    setIsSignedIn(false)
  }

  const _handleUserNameChange = (newName) => {
    setUserName(newName)
    if (ws && ws.readyState === WebSocket.OPEN && newName) {
      ws.send(JSON.stringify({ type: 'setUsername', username: newName }))
    }
  }

  const handleLogout = () => {
    setIsInCall(false)
    setIsOnboarded(false)
    setIsSignedIn(false)
  }

  const handleSignIn = () => {
    setIsSignedIn(true)
  }

  const handleContinueAsGuest = () => {
    const guestName = getRandomName()
    setIsSignedIn(true)
    setIsOnboarded(true)
    startCall(guestName)
  }

  const handleOnboardingComplete = (data) => {
    // Store user preferences if needed (interests, etc.)
    console.log('Onboarding complete:', data)
    setIsOnboarded(true)
    startCall()
  }

  // Show sign-in page first
  if (!isSignedIn) {
    return (
      <SignInPage
        onSignIn={handleSignIn}
        onContinueAsGuest={handleContinueAsGuest}
        onlineCount={onlineCount}
      />
    )
  }

  // Then show onboarding
  if (!isOnboarded) {
    return <OnboardingPage onComplete={handleOnboardingComplete} onlineCount={onlineCount} />
  }

  if (isInCall) {
    return (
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
          onLogout={handleLogout}
        />
      </div>
    )
  }

  // Fallback: if not in a call but signed in & onboarded,
  // send user back to sign-in flow.
  return (
    <SignInPage
      onSignIn={handleSignIn}
      onContinueAsGuest={handleContinueAsGuest}
      onlineCount={onlineCount}
    />
  )
}
