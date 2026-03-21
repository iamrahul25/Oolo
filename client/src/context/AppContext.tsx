import { createContext, useContext } from 'react'
import type { AuthUser } from '../lib/authApi'

export interface LobbyNotification {
  userName: string
  message: string
  shownAt: number
}

/** Live connected users per country (from signaling server). */
export interface LiveCountryBreakdownEntry {
  country: string
  count: number
}

export interface AppContextValue {
  ws: WebSocket | null
  onlineCount: number
  queueCount: number
  countryCount: number
  liveCountryBreakdown: LiveCountryBreakdownEntry[]
  userId: string | null
  userName: string
  notificationPermission: NotificationPermission | null
  pushEnabled: boolean
  setUserName: (name: string) => void
  isSignedIn: boolean
  isOnboarded: boolean
  isInCall: boolean
  lobbyNotification: LobbyNotification | null
  startCall: (nameOverride?: string) => void
  handleEndCall: () => void
  handleLogout: () => void
  handleSignIn: (user?: AuthUser) => void
  handleOnboardingComplete: (data?: unknown) => void
  enablePushNotifications: () => Promise<void>
  disablePushNotifications: () => Promise<void>
  requestNotificationPermission: () => Promise<NotificationPermission | null>
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp() {
  const ctx = useContext(AppContext)
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider')
  }
  return ctx
}

export { AppContext }
