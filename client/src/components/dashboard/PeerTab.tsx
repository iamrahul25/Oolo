import React, { useMemo, useState } from 'react'
import { User, ShieldAlert, Bell, BellOff } from 'lucide-react'
import { useApp } from '../../context/AppContext'

export interface PeerTabProps {
  peerUsername: string | null
  matched: boolean
  theme: 'light' | 'dark'
  onReportPeer: () => void
}

export default function PeerTab({
  peerUsername,
  matched,
  theme,
  onReportPeer,
}: PeerTabProps) {
  const isLight = theme === 'light'
  const { notificationPermission, pushEnabled, enablePushNotifications, disablePushNotifications, requestNotificationPermission } = useApp()
  const [isTogglingNotifications, setIsTogglingNotifications] = useState(false)
  const [isRequestingPermission, setIsRequestingPermission] = useState(false)
  const pillOn = isLight
    ? 'bg-white/90 hover:bg-white shadow-md'
    : 'bg-slate-700 hover:bg-slate-600 shadow-md border border-slate-600'

  const permission = notificationPermission ?? 'unknown'
  const isPermissionGranted = notificationPermission === 'granted'
  const isPermissionDenied = notificationPermission === 'denied'

  const notificationButton = useMemo(() => {
    // "On/Off" here means "push notifications will be sent to this browser".
    // Permission may remain "granted" even if we unsubscribe (so we also check `pushEnabled`).
    const isOn = isPermissionGranted && pushEnabled
    return {
      isOn,
      icon: isOn ? <BellOff className="w-4 h-4" aria-hidden /> : <Bell className="w-4 h-4" aria-hidden />,
      title: isOn ? 'Disable push notifications' : 'Enable push notifications',
    }
  }, [isPermissionGranted, pushEnabled])

  return (
    <div
      className="flex-1 overflow-y-auto px-4 py-4 min-h-0"
      style={{ overscrollBehavior: 'contain' }}
    >
      {!matched ? (
        <div className="flex items-center justify-center py-8">
          <p className={`text-sm text-center ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
            Connect with a partner to see their details.
          </p>
        </div>
      ) : (
        <div className={`rounded-xl p-4 space-y-4 ${isLight ? 'bg-gray-50 border border-gray-200' : 'bg-slate-800/50 border border-slate-700'}`}>
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isLight ? 'bg-gray-200' : 'bg-slate-700'}`}>
                <User className={`w-5 h-5 ${isLight ? 'text-gray-600' : 'text-gray-300'}`} />
              </div>
              <span className={`text-lg font-semibold ${isLight ? 'text-gray-900' : 'text-white'}`}>
                Connected peer
              </span>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onReportPeer}
                aria-label="Report user"
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${pillOn}`}
                title="Report user"
              >
                <ShieldAlert className={`w-4 h-4 ${isLight ? 'text-red-600' : 'text-red-300'}`} />
              </button>

              <button
                type="button"
                onClick={async () => {
                  if (isTogglingNotifications) return
                  setIsTogglingNotifications(true)
                  try {
                    if (notificationPermission !== 'granted') {
                      await enablePushNotifications()
                    } else if (pushEnabled) {
                      await disablePushNotifications()
                    } else {
                      await enablePushNotifications()
                    }
                  } finally {
                    setIsTogglingNotifications(false)
                  }
                }}
                aria-label="Toggle notifications"
                aria-pressed={notificationButton.isOn}
                disabled={isTogglingNotifications}
                className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${pillOn} disabled:opacity-50 disabled:cursor-not-allowed`}
                title={`${notificationButton.title} (permission: ${permission})`}
              >
                <span className={`${isLight ? 'text-amber-600' : 'text-amber-300'}`}>{notificationButton.icon}</span>
              </button>
            </div>
          </div>

          <div className={`text-xs ${isLight ? 'text-gray-500' : 'text-gray-400'} mb-3`}>
            Browser permission (read-only):{' '}
            <span className={isPermissionGranted ? (isLight ? 'text-green-700' : 'text-green-300') : ''}>{permission}</span>
            {' '}
            | Push delivery: <span className={pushEnabled ? (isLight ? 'text-green-700' : 'text-green-300') : ''}>{pushEnabled ? 'On' : 'Off'}</span>
          </div>

          <div className="mb-3">
            <button
              type="button"
              onClick={async () => {
                if (isRequestingPermission) return
                setIsRequestingPermission(true)
                try {
                  if (notificationPermission === 'granted') {
                    // Permission already granted; just enable push.
                    await enablePushNotifications()
                    return
                  }
                  const next = await requestNotificationPermission()
                  if (next === 'granted') {
                    await enablePushNotifications()
                  }
                } finally {
                  setIsRequestingPermission(false)
                }
              }}
              disabled={isRequestingPermission}
              className={`w-full px-3 py-2 rounded-xl text-sm font-medium transition-colors ${
                isLight
                  ? 'bg-amber-50 hover:bg-amber-100 text-amber-900'
                  : 'bg-amber-900/50 hover:bg-amber-800/50 text-amber-200'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
              title="Requests browser permission (Notification.permission)."
            >
              {isPermissionGranted ? 'Notifications allowed' : isPermissionDenied ? 'Try allow notifications again' : 'Allow notifications'}
            </button>

            {isPermissionDenied && (
              <div className={`mt-2 text-[11px] ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                If it stays <span className={isLight ? 'text-red-700' : 'text-red-300'}>denied</span>, update it in your browser site settings.
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div>
              <span className={`text-xs font-medium uppercase tracking-wider ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Name</span>
              <p className={`mt-0.5 text-sm font-medium flex items-center gap-2 ${isLight ? 'text-gray-900' : 'text-gray-100'}`}>
                <User className={`w-4 h-4 shrink-0 ${isLight ? 'text-gray-500' : 'text-gray-400'}`} aria-hidden />
                <span>{peerUsername || '—'}</span>
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
