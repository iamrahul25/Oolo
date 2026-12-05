import { createContext, useContext } from 'react'

export interface LobbyNotification {
  userName: string
  message: string
  shownAt: number
}

export interface AppContextValue {
  ws: WebSocket | null
  /** This browser tab's signaling session id (assigned by the server on connect). */
  userId: string | null
  userName: string
  notificationPermission: NotificationPermission | null
  pushEnabled: boolean
  setUserName: (name: string) => void
  isInCall: boolean
  lobbyNotification: LobbyNotification | null
  /** Set the nickname (optional) and go to the call page. */
  startCall: (nameOverride?: string) => void
  handleEndCall: () => void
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
