import React, { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun, User, LogOut, Lightbulb } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { ROUTES } from '../routes'
import { getStoredUser } from '../lib/authApi'

interface GlobalHeaderProps {
  onOpenSettings?: (tab?: string) => void
  onLogout?: () => void
}

export default function GlobalHeader({ onOpenSettings, onLogout }: GlobalHeaderProps) {
  const { isDark, toggleTheme } = useTheme()
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const storedUser = getStoredUser()
  const displayName = storedUser?.name || 'You'
  const displayEmail = storedUser?.email || null
  const displayPicture = storedUser?.picture || null
  const avatarInitial = displayName.charAt(0).toUpperCase()

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowProfileMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const headerClass = isDark
    ? 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#09090f] border-b border-white/5 shadow-lg shadow-black/20'
    : 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#f4f6ff] border-b border-gray-200 shadow-lg shadow-gray-200/40'

  const logoTextClass = isDark
    ? 'font-bold text-lg tracking-tight text-white'
    : 'font-bold text-lg tracking-tight text-gray-900'

  const toggleBtnClass = isDark
    ? 'p-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-300 transition-all cursor-pointer'
    : 'p-2 rounded-xl bg-black/5 hover:bg-black/10 text-gray-700 transition-all cursor-pointer'

  return (
    <header className={headerClass}>
      <Link to={ROUTES.HOME} className="flex items-center gap-1.5 cursor-pointer">
        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-transparent p-0">
          <img src="/images/logo-icon-removed-bg.webp" alt="Oolo" className="h-full w-full object-contain" />
        </div>
        <span className={logoTextClass}>Oolo</span>
      </Link>

      <div className="flex items-center gap-3 md:gap-4">
        <button
          type="button"
          onClick={toggleTheme}
          className={toggleBtnClass}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        {/* Profile avatar with dropdown — only shown when user is logged in */}
        {storedUser && (
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => setShowProfileMenu((prev) => !prev)}
              className={`w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center transition-colors flex-shrink-0 ${
                displayPicture ? '' : isDark ? 'bg-orange-500 hover:bg-orange-600 text-white' : 'bg-orange-400 hover:bg-orange-500 text-white'
              }`}
              title={displayName}
            >
              {displayPicture ? (
                <img src={displayPicture} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <span className="text-sm font-bold select-none">{avatarInitial}</span>
              )}
            </button>

            {/* Dropdown Menu */}
            {showProfileMenu && (
              <div
                className={`absolute right-0 mt-2 w-56 rounded-xl shadow-xl border overflow-hidden z-50 ${
                  isDark ? 'bg-[#020617] border-slate-800' : 'bg-white border-gray-200'
                }`}
              >
                {/* User Info Header */}
                <div className={`px-4 py-3 border-b flex items-center gap-3 ${isDark ? 'border-slate-800' : 'border-gray-100'}`}>
                  {displayPicture ? (
                    <img src={displayPicture} alt={displayName} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                  ) : (
                    <div className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold ${
                      isDark ? 'bg-orange-500 text-white' : 'bg-orange-400 text-white'
                    }`}>
                      {avatarInitial}
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className={`text-sm font-semibold truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>
                      {displayName}
                    </p>
                    {displayEmail ? (
                      <p className={`text-xs truncate ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>
                        {displayEmail}
                      </p>
                    ) : (
                      <p className={`text-xs truncate ${isDark ? 'text-slate-500' : 'text-gray-500'}`}>
                        @{displayName.toLowerCase().replace(/\s+/g, '')}
                      </p>
                    )}
                  </div>
                </div>

                {/* Menu Items */}
                <div className="py-1">
                  <button
                    onClick={() => { setShowProfileMenu(false); onOpenSettings?.('account') }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    My Account
                  </button>
                  <Link
                    to={ROUTES.SUGGESTIONS}
                    onClick={() => setShowProfileMenu(false)}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Lightbulb className="w-4 h-4" />
                    Suggestions
                  </Link>

                  {/* Disabled for now (not required yet):
                  <button
                    onClick={() => { setShowProfileMenu(false); onOpenSettings?.('billing') }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <CreditCard className="w-4 h-4" />
                    Subscription & Billing
                  </button>

                  <button
                    onClick={() => { setShowProfileMenu(false); onOpenSettings?.('privacy') }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Shield className="w-4 h-4" />
                    Privacy & Safety
                  </button>

                  <button
                    onClick={() => { setShowProfileMenu(false); onOpenSettings?.('preferences') }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-slate-800 text-slate-300' : 'hover:bg-gray-100 text-gray-700'
                    }`}
                  >
                    <Settings className="w-4 h-4" />
                    Preferences
                  </button>
                  */}
                </div>

                {/* Logout */}
                <div className={`border-t ${isDark ? 'border-slate-800' : 'border-gray-100'}`}>
                  <button
                    onClick={() => { setShowProfileMenu(false); onLogout?.() }}
                    className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                      isDark ? 'hover:bg-red-950 text-red-400' : 'hover:bg-red-50 text-red-600'
                    }`}
                  >
                    <LogOut className="w-4 h-4" />
                    Log out
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  )
}
