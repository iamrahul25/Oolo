import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Lock, ArrowRight } from 'lucide-react'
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

/** Same hero video + motion as LandingPage — scoped styles for float / spin rings. */
function SignInAnimatedHero({ isDark }: { isDark: boolean }) {
  const overlayGrad = isDark ? 'from-[#09090f]/70' : 'from-[#f4f6ff]/70'
  return (
    <div
      className={
        isDark
          ? 'relative w-full min-h-[200px] sm:min-h-[240px] lg:min-h-0 lg:h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-violet-950/35 via-[#121018] to-[#09090f]'
          : 'relative w-full min-h-[200px] sm:min-h-[240px] lg:min-h-0 lg:h-full flex items-center justify-center overflow-hidden bg-gradient-to-br from-violet-100/40 via-[#f4f6ff] to-white'
      }
    >
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div
          className={`absolute -top-24 -left-16 w-[280px] h-[280px] md:w-[340px] md:h-[340px] rounded-full blur-[90px] signin-anim-float ${isDark ? 'bg-violet-600/20' : 'bg-violet-400/25'}`}
        />
        <div
          className={`absolute top-1/3 right-0 w-[220px] h-[220px] rounded-full blur-[80px] signin-anim-float signin-delay-2 ${isDark ? 'bg-indigo-600/15' : 'bg-indigo-300/20'}`}
        />
        <div
          className={`absolute bottom-0 left-1/4 w-[200px] h-[200px] rounded-full blur-[70px] signin-anim-float signin-delay-4 ${isDark ? 'bg-fuchsia-900/15' : 'bg-fuchsia-200/25'}`}
        />
      </div>

      <div className="relative z-10 flex flex-col items-center justify-center px-4 py-6 sm:py-8 lg:py-9 w-full">
        <div className="relative flex items-center justify-center">
          <div className="absolute w-[230px] h-[230px] sm:w-[275px] sm:h-[275px] md:w-[310px] md:h-[310px] lg:w-[340px] lg:h-[340px] rounded-full border border-violet-500/10 signin-anim-spin-slow" />
          <div
            className="absolute w-[260px] h-[260px] sm:w-[310px] sm:h-[310px] md:w-[350px] md:h-[350px] lg:w-[385px] lg:h-[385px] rounded-full border border-violet-500/[0.07] signin-anim-spin-slow"
            style={{ animationDirection: 'reverse', animationDuration: '28s' }}
          />

          <div className="relative z-10 w-[185px] h-[185px] sm:w-[230px] sm:h-[230px] md:w-[260px] md:h-[260px] lg:w-[290px] lg:h-[290px] rounded-2xl overflow-hidden shadow-xl shadow-violet-900/35 signin-anim-float">
            <video
              className="w-full h-full object-cover"
              poster="/images/animated.webp"
              width={720}
              height={402}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
              aria-label="Oolo in action"
            >
              <source src="/images/hero-loop.webm" type="video/webm" />
              <source src="/images/hero-loop.mp4" type="video/mp4" />
            </video>
            <div className={`absolute inset-0 bg-gradient-to-t ${overlayGrad} via-transparent to-transparent pointer-events-none`} />
          </div>
        </div>
      </div>
    </div>
  )
}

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

  const splitShellClass = isDark
    ? 'w-full max-w-4xl min-h-0 rounded-[28px] overflow-hidden flex flex-col items-stretch lg:flex-row lg:items-stretch border border-white/[0.08] bg-[#12121a]/80 shadow-2xl shadow-black/40'
    : 'w-full max-w-4xl min-h-0 rounded-[28px] overflow-hidden flex flex-col items-stretch lg:flex-row lg:items-stretch border border-gray-200 bg-white shadow-2xl shadow-gray-200/50'

  const splitDividerClass = isDark ? 'border-white/[0.06]' : 'border-gray-200/90'

  const formPanelClass = isDark
    ? 'w-full lg:w-[48%] lg:flex-shrink-0 flex min-h-0 flex-col justify-center text-left px-5 py-6 sm:px-6 lg:px-7 bg-[#1e1e26] min-w-0 lg:h-full'
    : 'w-full lg:w-[48%] lg:flex-shrink-0 flex min-h-0 flex-col justify-center text-left px-5 py-6 sm:px-6 lg:px-7 bg-[#fafbff] min-w-0 lg:h-full'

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
      {/* flex-1 min-h-0 gives a bounded height so overflow-y-auto can scroll.
          justify-center is intentionally absent — it clips top overflow in flex columns. */}
      <div className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-y-contain scroll-smooth">
        <style>{`
          @keyframes signin-float {
            0%, 100% { transform: translateY(0); }
            50% { transform: translateY(-14px); }
          }
          @keyframes signin-spin-slow {
            from { transform: rotate(0deg); }
            to { transform: rotate(360deg); }
          }
          .signin-anim-float { animation: signin-float 5s ease-in-out infinite; }
          .signin-anim-spin-slow { animation: signin-spin-slow 20s linear infinite; }
          .signin-delay-2 { animation-delay: 0.2s; }
          .signin-delay-4 { animation-delay: 0.4s; }
        `}</style>
        <div className="flex flex-col items-center w-full px-4 sm:px-6 md:px-8 lg:px-10 py-3 sm:py-4 md:py-5">
          <div className={`${splitShellClass} w-full`}>
            <div className={`w-full lg:w-[52%] lg:flex-shrink-0 border-b lg:border-b-0 lg:border-r ${splitDividerClass}`}>
              <SignInAnimatedHero isDark={isDark} />
            </div>

            <div className={formPanelClass}>
            <div className="flex w-full max-w-md flex-col gap-4 lg:mx-0 lg:max-w-none lg:gap-5">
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
                <p
                  className={`text-sm text-left leading-relaxed ${isDark ? 'text-amber-200/90' : 'text-amber-800'}`}
                  role="alert"
                >
                  <span className="font-semibold block mb-1">Server unavailable</span>
                  {backendHealthMessage ||
                    'Waiting for the Oolo backend. Start the server or check your network — we retry automatically every few seconds.'}
                </p>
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
                  className={`cursor-pointer font-normal underline underline-offset-2 decoration-gray-500/40 transition-colors ${
                    isDark
                      ? 'text-gray-400 hover:text-gray-300 hover:decoration-gray-400'
                      : 'text-gray-600 hover:text-gray-800 hover:decoration-gray-500'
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
                  Or continue with
                </span>
                <div className={`flex-1 h-px ${isDark ? 'bg-white/10' : 'bg-gray-200'}`} />
              </div>
              <div
                className={`w-full min-h-[48px] rounded-xl flex items-center justify-center overflow-hidden shadow-md transition-all hover:shadow-lg hover:shadow-indigo-500/25 hover:-translate-y-0.5 active:translate-y-0 ${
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
