import React, { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Lock } from 'lucide-react'
import GlobalHeader from './GlobalHeader'
import { useTheme } from '../context/ThemeContext'
import { useApp } from '../context/AppContext'
import { ROUTES } from '../routes'

/** After this long without a socket, tell the person the server can't be reached. */
const SERVER_WAIT_HINT_MS = 8000
const NICKNAME_MAX_LEN = 30

/**
 * Entry point before a call: no account, no sign-in. Pick an optional nickname,
 * confirm you're 18+, and you're matched with whoever is waiting next.
 */
export default function StartPage() {
  const { isDark } = useTheme()
  const { ws, userName, startCall } = useApp()
  const [nickname, setNickname] = useState(userName === 'Guest' ? '' : userName)
  const [isAdult, setIsAdult] = useState(false)
  const [serverSlow, setServerSlow] = useState(false)

  const connected = Boolean(ws && ws.readyState === WebSocket.OPEN)

  useEffect(() => {
    if (connected) {
      setServerSlow(false)
      return
    }
    const t = window.setTimeout(() => setServerSlow(true), SERVER_WAIT_HINT_MS)
    return () => window.clearTimeout(t)
  }, [connected])

  const canStart = connected && isAdult

  const handleStart = (e: React.FormEvent) => {
    e.preventDefault()
    if (!canStart) return
    startCall(nickname)
  }

  const rootClass = isDark
    ? 'h-screen flex flex-col bg-[#09090f] text-white'
    : 'h-screen flex flex-col bg-[#f4f6ff] text-gray-900'

  const cardClass = isDark
    ? 'w-full max-w-[min(100%,500px)] lg:max-w-4xl rounded-[28px] overflow-hidden flex flex-col lg:flex-row items-stretch border border-white/[0.08] bg-[#12121a]/80 shadow-2xl shadow-black/40 mx-auto'
    : 'w-full max-w-[min(100%,500px)] lg:max-w-4xl rounded-[28px] overflow-hidden flex flex-col lg:flex-row items-stretch border border-gray-200 bg-white shadow-2xl shadow-gray-200/50 mx-auto'

  const heroClass = `w-full lg:w-[52%] flex items-center justify-center p-8 sm:p-10 border-b lg:border-b-0 lg:border-r ${
    isDark
      ? 'border-white/[0.06] bg-gradient-to-br from-[#1a1530] via-[#12121a] to-[#0c1224]'
      : 'border-gray-200/90 bg-gradient-to-br from-indigo-50 via-white to-amber-50'
  }`

  const formClass = isDark
    ? 'w-full lg:w-[48%] flex flex-col justify-center px-5 py-6 sm:px-6 lg:px-7 bg-[#1e1e26]'
    : 'w-full lg:w-[48%] flex flex-col justify-center px-5 py-6 sm:px-6 lg:px-7 bg-[#fafbff]'

  const mutedText = isDark ? 'text-gray-400' : 'text-gray-600'
  const linkClass = `font-medium hover:underline ${isDark ? 'text-blue-400 hover:text-blue-300' : 'text-blue-600 hover:text-blue-500'}`

  return (
    <div className={rootClass}>
      <GlobalHeader />
      <div className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto">
        <div className="flex min-h-full w-full flex-col px-4 sm:px-6 lg:px-10 py-4 md:py-6">
          <div className="my-auto flex w-full flex-col items-center">
            <div className={cardClass}>
              <div className={heroClass}>
                <img
                  src="/images/image2.webp"
                  alt="Oolo — chat, video, play"
                  width={819}
                  height={819}
                  decoding="async"
                  className="w-full max-w-[220px] lg:max-w-[340px] h-auto select-none"
                  draggable={false}
                />
              </div>

              <form className={formClass} onSubmit={handleStart}>
                <div className="flex w-full flex-col gap-4 lg:gap-5">
                  <h1 className={`text-2xl sm:text-3xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    Someone&apos;s already waiting.
                  </h1>
                  <p className={`${mutedText} leading-snug text-sm max-w-lg`}>
                    No sign-up, no filters. Hit start and you&apos;re connected with the next person who&apos;s ready —
                    chat, video and play games together.
                  </p>

                  <label className="flex flex-col gap-1.5">
                    <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                      Nickname (optional)
                    </span>
                    <input
                      type="text"
                      value={nickname}
                      onChange={(e) => setNickname(e.target.value.slice(0, NICKNAME_MAX_LEN))}
                      maxLength={NICKNAME_MAX_LEN}
                      placeholder="Guest"
                      autoComplete="nickname"
                      className={`w-full px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-colors focus:outline-none ${
                        isDark
                          ? 'bg-white/[0.04] border-white/[0.12] text-white placeholder:text-white/30 focus:border-indigo-500/60'
                          : 'bg-gray-50 border-gray-200 text-gray-900 placeholder:text-gray-400 focus:border-[#1337ec]'
                      }`}
                    />
                  </label>

                  <label className={`flex items-start gap-2.5 text-sm cursor-pointer select-none ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                    <input
                      type="checkbox"
                      checked={isAdult}
                      onChange={(e) => setIsAdult(e.target.checked)}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600 cursor-pointer"
                    />
                    <span>
                      I&apos;m 18 or older and I agree to the{' '}
                      <Link to={ROUTES.TERMS} className={linkClass}>Terms</Link>,{' '}
                      <Link to={ROUTES.PRIVACY} className={linkClass}>Privacy Policy</Link> and{' '}
                      <Link to={ROUTES.SAFETY} className={linkClass}>Community Guidelines</Link>.
                    </span>
                  </label>

                  <button
                    type="submit"
                    disabled={!canStart}
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-3 px-5 rounded-xl transition-all shadow-md shadow-blue-900/25 hover:-translate-y-0.5 active:translate-y-0 active:bg-blue-700 flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:pointer-events-none text-sm"
                  >
                    {connected ? (
                      <>
                        Start meeting people
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </>
                    ) : (
                      <>
                        <span className="w-4 h-4 border-2 border-white/60 border-t-transparent rounded-full animate-spin" aria-hidden="true" />
                        Connecting to server…
                      </>
                    )}
                  </button>

                  {!connected && serverSlow && (
                    <p className={`text-sm ${isDark ? 'text-amber-200/90' : 'text-amber-800'}`} role="alert">
                      Can&apos;t reach the Oolo server right now. Check your connection and refresh the page.
                    </p>
                  )}

                  <p className={`flex items-center gap-1.5 text-xs ${mutedText}`}>
                    <Lock className={`w-3.5 h-3.5 shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} aria-hidden="true" />
                    Calls are peer-to-peer. We don&apos;t record video, audio or chat.
                  </p>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
