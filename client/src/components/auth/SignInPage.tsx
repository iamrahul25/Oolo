import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Shield, LogOut } from 'lucide-react'
import { GoogleOAuthProvider, GoogleLogin, type CredentialResponse } from '@react-oauth/google'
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
import LiveCountryStatsColumn from './LiveCountryStatsColumn'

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
  const { handleSignIn, handleLogout, onlineCount, queueCount, countryCount, liveCountryBreakdown } = useApp()
  const [googleLoading, setGoogleLoading] = useState(false)
  const [googleError, setGoogleError] = useState<string | null>(null)
  const [continueLoading, setContinueLoading] = useState(false)
  const [reportBlockError, setReportBlockError] = useState<string | null>(null)
  /** When true, user chose to sign in with a different account — show Google button again */
  const [forceGoogleChooser, setForceGoogleChooser] = useState(false)
  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string) || ''
  const REPORT_BLOCKED_MESSAGE_KEY = 'oolo_report_blocked_message'

  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialSettingsTab, setInitialSettingsTab] = useState('account')
  /** null = still checking; only enable “Continue as” when true */
  const [backendReachable, setBackendReachable] = useState<boolean | null>(null)
  const [backendHealthMessage, setBackendHealthMessage] = useState('')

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

  useEffect(() => {
    if (!hasStoredSession) {
      setBackendReachable(null)
      setBackendHealthMessage('')
      return
    }
    let cancelled = false
    async function ping() {
      const r = await fetchBackendHealth()
      if (cancelled) return
      setBackendReachable(r.ok)
      setBackendHealthMessage(r.ok ? '' : r.message)
    }
    void ping()
    const interval = window.setInterval(() => void ping(), 12000)
    const onVis = () => {
      if (document.visibilityState === 'visible') void ping()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      cancelled = true
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', onVis)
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

  const cardOuterClass = isDark
    ? 'w-[4.75rem] h-[4.75rem] rounded-2xl flex items-center justify-center p-2 shadow-2xl overflow-hidden bg-white/[0.04] backdrop-blur-xl border border-white/[0.08]'
    : 'w-[4.75rem] h-[4.75rem] bg-white rounded-2xl flex items-center justify-center p-2 shadow-2xl overflow-hidden border border-gray-200'

  const mainCardClass = isDark
    ? 'rounded-3xl p-10 text-center bg-white/[0.04] backdrop-blur-xl border border-white/[0.08] shadow-2xl'
    : 'rounded-3xl p-10 text-center bg-white/90 backdrop-blur-xl border border-gray-200 shadow-2xl shadow-gray-200/40'

  const titleClass = isDark ? 'text-3xl font-bold text-white mb-3' : 'text-3xl font-bold text-gray-900 mb-3'
  const bodyTextClass = isDark ? 'text-gray-400 mb-8 leading-relaxed' : 'text-gray-600 mb-8 leading-relaxed'

  const primaryBtnClass = isDark
    ? 'w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold py-4 px-6 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:shadow-indigo-500/25 hover:-translate-y-0.5 active:translate-y-0 mb-2 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70 disabled:pointer-events-none disabled:translate-y-0 disabled:shadow-none'
    : 'w-full bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold py-4 px-6 rounded-2xl transition-all shadow-lg hover:shadow-xl hover:shadow-indigo-500/25 hover:-translate-y-0.5 active:translate-y-0 mb-2 flex items-center justify-center gap-3 cursor-pointer disabled:opacity-70 disabled:pointer-events-none disabled:translate-y-0 disabled:shadow-none'

  const logoutBtnClass = isDark
    ? 'w-full border border-white/15 text-gray-300 font-semibold py-3 px-6 rounded-2xl hover:bg-white/5 hover:border-red-500/40 hover:text-red-300 transition-all mb-2 flex items-center justify-center gap-2 cursor-pointer'
    : 'w-full border border-gray-300 text-gray-700 font-semibold py-3 px-6 rounded-2xl hover:bg-gray-50 hover:border-red-300 hover:text-red-600 transition-all mb-2 flex items-center justify-center gap-2 cursor-pointer'

  const footerTextClass = 'flex items-center justify-center gap-2 text-sm text-gray-500'
  const statsClass =
    'mt-8 flex justify-center gap-6 text-sm text-gray-500 pb-[max(7rem,env(safe-area-inset-bottom,0px)+4rem)] md:pb-10'

  const selectBaseClass =
    'w-full px-4 py-3 pr-10 rounded-2xl border-2 text-sm font-medium appearance-none transition-all focus:outline-none cursor-pointer'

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
      {/* flex-1 min-h-0 gives a bounded height so overflow-y-auto can scroll.
          justify-center is intentionally absent — it clips top overflow in flex columns. */}
      <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-y-contain scroll-smooth">
        <div className="flex flex-col items-center w-full px-4 py-8">
        <div className="w-full max-w-md my-auto">
          <div className="flex justify-center mb-8">
            <div className={cardOuterClass}>
              <img src="/images/image3.png" alt="Oolo" className="w-full h-full object-contain" />
            </div>
          </div>

        <div className={mainCardClass}>
          <h1 className={titleClass}>Welcome to Oolo</h1>
          <p className={bodyTextClass}>
            Join the world&apos;s most secure and premium community for spontaneous human connections.
          </p>

          {!googleClientId ? (
            <div
              className={`w-full py-4 px-6 rounded-2xl mb-3 text-center text-sm ${
                isDark ? 'bg-amber-500/10 text-amber-200 border border-amber-500/30' : 'bg-amber-50 text-amber-900 border border-amber-200'
              }`}
            >
              Set <code className="text-xs">VITE_GOOGLE_CLIENT_ID</code> and server{' '}
              <code className="text-xs">GOOGLE_CLIENT_ID</code> / <code className="text-xs">JWT_SECRET</code> to enable Google Sign-In.
            </div>
          ) : hasStoredSession ? (
            <div className="w-full mb-3 flex flex-col items-center gap-3">
              {/* User profile card */}
              <div className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl border ${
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

              <div className="w-full flex flex-col gap-3 mt-1">
                <div className="w-full text-left">
                  <div className={`text-xs font-semibold mb-2 ${isDark ? 'text-white/80' : 'text-gray-600'}`}>Match filters</div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="relative">
                      <select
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
                        aria-label="Match gender filter"
                      >
                        {MATCH_GENDERS.map((g) => {
                          const label = g.value === '' ? 'Any' : `${'emoji' in g ? (g.emoji as string) + ' ' : ''}${g.label}`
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

                    <div className="relative">
                      <select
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
                        aria-label="Match country filter"
                      >
                        <option value="">Any</option>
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
                <span className="flex items-center gap-1">
                  {continueLoading ? 'Connecting as' : 'Continue as'}
                  <span className="font-bold ml-0.5">{continueAsName}</span>
                </span>
              </button>
              {backendReachable === null && (
                <p
                  className={`text-sm text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}
                  role="status"
                >
                  Checking server connection…
                </p>
              )}
              {backendReachable === false && (
                <p
                  className={`text-sm text-center leading-relaxed ${isDark ? 'text-amber-200/90' : 'text-amber-800'}`}
                  role="alert"
                >
                  <span className="font-semibold block mb-1">Server unavailable</span>
                  {backendHealthMessage ||
                    'Waiting for the Oolo backend. Start the server or check your network — we retry automatically every few seconds.'}
                </p>
              )}
              {reportBlockError && (
                <p className={`mt-2 text-sm ${isDark ? 'text-red-300' : 'text-red-600'} text-center`}>
                  {reportBlockError}
                </p>
              )}
              <button
                type="button"
                onClick={handleUseDifferentAccount}
                className={logoutBtnClass}
                aria-label="Log out"
              >
                <LogOut className="w-4 h-4" />
                Logout
              </button>
            </div>
          ) : (
            <div className="w-full mb-3 flex flex-col items-center gap-2">
              <div
                className={`w-full min-h-[56px] rounded-2xl flex items-center justify-center overflow-hidden shadow-lg transition-all hover:shadow-xl hover:shadow-indigo-500/25 hover:-translate-y-0.5 active:translate-y-0 ${
                  isDark ? 'bg-white/[0.06] border border-white/[0.1]' : 'bg-white border border-gray-200'
                } ${googleLoading ? 'pointer-events-none opacity-70' : ''}`}
              >
                <GoogleLogin
                  onSuccess={handleGoogleSuccess}
                  onError={() => setGoogleError('Google Sign-In was cancelled or failed')}
                  useOneTap={false}
                  theme={isDark ? 'filled_black' : 'outline'}
                  size="large"
                  text="signin_with"
                  shape="rectangular"
                  width="384"
                />
              </div>
              {googleError && (
                <p className="text-sm text-red-400 text-center w-full" role="alert">
                  {googleError}
                </p>
              )}
            </div>
          )}

          <div className={footerTextClass}>
            <Shield className="w-4 h-4 text-emerald-500" />
            <span>High-trust, encrypted connections</span>
          </div>

          <p className="mt-6 text-xs text-gray-400 leading-relaxed">
            By continuing, you agree to our{' '}
            <Link to={ROUTES.TERMS} className="text-indigo-500 hover:text-indigo-400 hover:underline font-medium">
              Terms of Service
            </Link>
            {' '}and{' '}
            <Link to={ROUTES.PRIVACY} className="text-indigo-500 hover:text-indigo-400 hover:underline font-medium">
              Privacy Policy
            </Link>
            , and confirm you are 18 or older and have read our{' '}
            <Link to={ROUTES.SAFETY} className="text-indigo-500 hover:text-indigo-400 hover:underline font-medium">
              Community Guidelines
            </Link>
            .
          </p>
        </div>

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
        </div>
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
