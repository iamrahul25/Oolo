import React, { createContext, useContext } from 'react'
import type { AuthUser } from '../lib/authApi'

export interface LobbyNotification {
  userName: string
  message: string
  shownAt: number
}

export interface AppContextValue {
  ws: WebSocket | null
  onlineCount: number
  queueCount: number
  userId: string | null
  userName: string
  setUserName: (name: string) => void
  isSignedIn: boolean
  isOnboarded: boolean
  isInCall: boolean
  lobbyNotification: LobbyNotification | null
  startCall: (nameOverride?: string) => void
  handleEndCall: () => void
  handleLogout: () => void
  handleSignIn: (user?: AuthUser) => void
  handleContinueAsGuest: () => void
  handleOnboardingComplete: (data?: unknown) => void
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
