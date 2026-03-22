import React, { useEffect, useMemo, useState } from 'react'
import { User, Users, Venus, Mars, VenusAndMars, HelpCircle, ShieldAlert, Bell, BellOff, Star } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { fetchWithAuth, getSignalingServerBaseUrlOrFallback, getStoredToken } from '../../lib/authApi'

// ISO 3166-1 alpha-2 code for flag image URL (flagcdn.com). Handles country name or 2-letter code.
const COUNTRY_TO_CODE: Record<string, string> = {
  Afghanistan: 'af', Albania: 'al', Algeria: 'dz', Argentina: 'ar', Australia: 'au', Austria: 'at',
  Bangladesh: 'bd', Belgium: 'be', Brazil: 'br', Canada: 'ca', Chile: 'cl', China: 'cn', Colombia: 'co',
  Croatia: 'hr', 'Czech Republic': 'cz', Denmark: 'dk', Egypt: 'eg', Ethiopia: 'et', Finland: 'fi',
  France: 'fr', Germany: 'de', Ghana: 'gh', Greece: 'gr', Hungary: 'hu', India: 'in', Indonesia: 'id',
  Iran: 'ir', Iraq: 'iq', Ireland: 'ie', Israel: 'il', Italy: 'it', Japan: 'jp', Jordan: 'jo', Kenya: 'ke',
  Malaysia: 'my', Mexico: 'mx', Morocco: 'ma', Netherlands: 'nl', 'New Zealand': 'nz', Nigeria: 'ng',
  Norway: 'no', Pakistan: 'pk', Peru: 'pe', Philippines: 'ph', Poland: 'pl', Portugal: 'pt', Romania: 'ro',
  Russia: 'ru', 'Saudi Arabia': 'sa', 'South Africa': 'za', 'South Korea': 'kr', Spain: 'es', 'Sri Lanka': 'lk',
  Sweden: 'se', Switzerland: 'ch', Tanzania: 'tz', Thailand: 'th', Turkey: 'tr', Uganda: 'ug', Ukraine: 'ua',
  'United Arab Emirates': 'ae', 'United Kingdom': 'gb', 'United States': 'us', Venezuela: 've', Vietnam: 'vn',
  Zimbabwe: 'zw',
}

function getCountryCodeForFlag(val: string | null | undefined): string {
  if (!val || !val.trim()) return ''
  const t = val.trim()
  if (t.length === 2 && /^[A-Za-z]{2}$/i.test(t)) return t.toLowerCase()
  return COUNTRY_TO_CODE[t] ?? ''
}

type GenderKind = 'female' | 'male' | 'nonbinary' | 'prefer_not' | null
function getGenderStyle(gender: string | null | undefined): { icon: React.ReactNode; iconClass: string; textClass: string } {
  const raw = !gender ? '' : gender.trim().toLowerCase().replace(/\s+/g, '_')
  const kind: GenderKind =
    raw === 'female' ? 'female'
    : raw === 'male' ? 'male'
    : raw === 'nonbinary' ? 'nonbinary'
    : raw === 'prefer_not' || raw === 'prefer_not_to_say' ? 'prefer_not'
    : null
  const baseIcon = 'w-4 h-4 shrink-0'
  switch (kind) {
    case 'female':
      return { icon: <Venus className={baseIcon} aria-hidden />, iconClass: 'text-pink-400', textClass: 'text-pink-600 dark:text-pink-400' }
    case 'male':
      return { icon: <Mars className={baseIcon} aria-hidden />, iconClass: 'text-blue-500', textClass: 'text-blue-600 dark:text-blue-400' }
    case 'nonbinary':
      return { icon: <VenusAndMars className={baseIcon} aria-hidden />, iconClass: 'text-violet-500', textClass: 'text-violet-600 dark:text-violet-400' }
    case 'prefer_not':
      return { icon: <HelpCircle className={baseIcon} aria-hidden />, iconClass: 'text-slate-500', textClass: 'text-slate-600 dark:text-slate-400' }
    default:
      return { icon: <Users className={baseIcon} aria-hidden />, iconClass: 'text-gray-500 dark:text-gray-400', textClass: '' }
  }
}

const RATING_SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as const

export interface PeerTabProps {
  peerUsername: string | null
  peerCountry: string | null
  peerGender: string | null
  peerDbId: string | null
  matched: boolean
  theme: 'light' | 'dark'
  onReportPeer: () => void
}

export default function PeerTab({
  peerUsername,
  peerCountry,
  peerGender,
  peerDbId,
  matched,
  theme,
  onReportPeer,
}: PeerTabProps) {
  const isLight = theme === 'light'
  const { notificationPermission, pushEnabled, enablePushNotifications, disablePushNotifications, requestNotificationPermission } = useApp()
  const [isTogglingNotifications, setIsTogglingNotifications] = useState(false)
  const [isRequestingPermission, setIsRequestingPermission] = useState(false)
  const [ratedSum, setRatedSum] = useState(0)
  const [noOfUserRated, setNoOfUserRated] = useState(0)
  const [loadingStats, setLoadingStats] = useState(false)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [ratingPick, setRatingPick] = useState<number | null>(null)
  const [submittingRating, setSubmittingRating] = useState(false)
  const [ratingSubmitError, setRatingSubmitError] = useState<string | null>(null)
  const pillOn = isLight
    ? 'bg-white/90 hover:bg-white shadow-md'
    : 'bg-slate-700 hover:bg-slate-600 shadow-md border border-slate-600'

  const permission = notificationPermission ?? 'unknown'
  const isPermissionGranted = notificationPermission === 'granted'
  const isPermissionDenied = notificationPermission === 'denied'

  const averageRating = useMemo(() => {
    if (noOfUserRated <= 0) return null
    return ratedSum / noOfUserRated
  }, [ratedSum, noOfUserRated])

  const canRatePeer = Boolean(peerDbId && getStoredToken())

  useEffect(() => {
    if (!matched || !peerDbId) {
      setRatedSum(0)
      setNoOfUserRated(0)
      setRatingPick(null)
      setStatsError(null)
      setRatingSubmitError(null)
      return
    }

    let cancelled = false
    setLoadingStats(true)
    setStatsError(null)
    setRatingPick(null)

    const load = async () => {
      try {
        const base = getSignalingServerBaseUrlOrFallback()
        const statsRes = await fetch(`${base}/api/users/${encodeURIComponent(peerDbId)}/peer-rating-stats`)
        if (!statsRes.ok) {
          if (!cancelled) setStatsError('Could not load peer rating.')
          return
        }
        const stats = (await statsRes.json()) as { rated_sum?: number; no_of_user_rated?: number }
        if (cancelled) return
        setRatedSum(typeof stats.rated_sum === 'number' ? stats.rated_sum : 0)
        setNoOfUserRated(typeof stats.no_of_user_rated === 'number' ? stats.no_of_user_rated : 0)

        if (getStoredToken()) {
          const mineRes = await fetchWithAuth(`/api/users/${encodeURIComponent(peerDbId)}/my-peer-rating`)
          if (mineRes.ok && !cancelled) {
            const mine = (await mineRes.json()) as { my_rating?: number | null }
            if (typeof mine.my_rating === 'number') setRatingPick(mine.my_rating)
            else setRatingPick(null)
          }
        }
      } catch {
        if (!cancelled) setStatsError('Could not load peer rating.')
      } finally {
        if (!cancelled) setLoadingStats(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [matched, peerDbId])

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
            <div>
              <span className={`text-xs font-medium uppercase tracking-wider ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Gender</span>
              {(() => {
                const style = getGenderStyle(peerGender)
                return (
                  <p className="mt-0.5 text-sm font-medium flex items-center gap-2">
                    <span className={style.iconClass}>{style.icon}</span>
                    <span className={style.textClass || (isLight ? 'text-gray-900' : 'text-gray-100')}>
                      {peerGender ? peerGender.charAt(0).toUpperCase() + peerGender.slice(1).replace(/_/g, ' ') : '—'}
                    </span>
                  </p>
                )
              })()}
            </div>
            <div>
              <span className={`text-xs font-medium uppercase tracking-wider ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Country</span>
              <p className={`mt-0.5 text-sm font-medium flex items-center gap-2 ${isLight ? 'text-gray-900' : 'text-gray-100'}`}>
                {peerCountry ? (
                  <>
                    {getCountryCodeForFlag(peerCountry) && (
                      <img
                        src={`https://flagcdn.com/w40/${getCountryCodeForFlag(peerCountry)}.png`}
                        alt=""
                        className="w-6 h-4 object-cover rounded shrink-0"
                        width={24}
                        height={16}
                      />
                    )}
                    <span>{peerCountry}</span>
                  </>
                ) : '—'}
              </p>
            </div>

            <div className={`rounded-xl p-3 space-y-3 ${isLight ? 'bg-white border border-gray-200' : 'bg-slate-900/40 border border-slate-600'}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`text-xs font-medium uppercase tracking-wider ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                  Average peer rating
                </span>
                <Star className={`w-4 h-4 shrink-0 ${isLight ? 'text-amber-500' : 'text-amber-400'}`} aria-hidden />
              </div>
              {statsError ? (
                <p className={`text-sm ${isLight ? 'text-red-600' : 'text-red-300'}`}>{statsError}</p>
              ) : loadingStats ? (
                <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>Loading…</p>
              ) : averageRating == null ? (
                <p className={`text-sm ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>No ratings yet (scale 1–10).</p>
              ) : (
                <p className={`text-2xl font-semibold tabular-nums ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  {averageRating.toFixed(1)}
                  <span className={`text-sm font-normal ml-2 ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                    / 10 · {noOfUserRated} {noOfUserRated === 1 ? 'rating' : 'ratings'}
                  </span>
                </p>
              )}

              {!peerDbId ? (
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                  Ratings are available when your partner is signed in with an account.
                </p>
              ) : !getStoredToken() ? (
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                  Sign in to rate this peer (1–10).
                </p>
              ) : (
                <>
                  <span className={`text-xs font-medium uppercase tracking-wider ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
                    Rate your peer
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {RATING_SCALE.map((n) => (
                      <button
                        key={n}
                        type="button"
                        disabled={!canRatePeer || submittingRating}
                        onClick={() => setRatingPick(n)}
                        className={`min-w-[2rem] h-8 px-1 rounded-lg text-xs font-semibold transition-colors ${
                          ratingPick === n
                            ? isLight
                              ? 'bg-[#1337ec] text-white'
                              : 'bg-indigo-500 text-white'
                            : isLight
                              ? 'bg-gray-100 hover:bg-gray-200 text-gray-800'
                              : 'bg-slate-700 hover:bg-slate-600 text-gray-100'
                        } disabled:opacity-40 disabled:cursor-not-allowed`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                  {ratingSubmitError && (
                    <p className={`text-xs ${isLight ? 'text-red-600' : 'text-red-300'}`}>{ratingSubmitError}</p>
                  )}
                  <button
                    type="button"
                    disabled={!canRatePeer || ratingPick == null || submittingRating}
                    onClick={async () => {
                      if (!peerDbId || ratingPick == null) return
                      setSubmittingRating(true)
                      setRatingSubmitError(null)
                      try {
                        const res = await fetchWithAuth(`/api/users/${encodeURIComponent(peerDbId)}/rate-peer`, {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ rating: ratingPick }),
                        })
                        const data = (await res.json().catch(() => ({}))) as {
                          rated_sum?: number
                          no_of_user_rated?: number
                          error?: string
                        }
                        if (!res.ok) {
                          setRatingSubmitError(data.error || 'Could not save rating.')
                          return
                        }
                        if (typeof data.rated_sum === 'number') setRatedSum(data.rated_sum)
                        if (typeof data.no_of_user_rated === 'number') setNoOfUserRated(data.no_of_user_rated)
                      } catch {
                        setRatingSubmitError('Could not save rating.')
                      } finally {
                        setSubmittingRating(false)
                      }
                    }}
                    className={`w-full py-2 rounded-xl text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                      isLight
                        ? 'bg-gray-900 hover:bg-gray-800 text-white'
                        : 'bg-white/10 hover:bg-white/15 text-white'
                    }`}
                  >
                    {submittingRating ? 'Saving…' : ratingPick != null ? 'Submit rating' : 'Choose a score first'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
