import React, { useState, useRef, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun, Settings, User, CreditCard, Shield, LogOut, Bell } from 'lucide-react'
import { getStoredUser } from '../../lib/authApi'
import { ROUTES } from '../../routes'

export default function DashboardNav({
  onlineCount,
  theme,
  onThemeChange,
  onEndCall: _onEndCall,
  userName,
  onOpenSettings,
  onLogout,
  notifyCooldownRemaining,
  onNotify,
}) {
  const isLight = theme === 'light'
  const [showProfileMenu, setShowProfileMenu] = useState(false)
  const menuRef = useRef(null)

  const storedUser = getStoredUser()
  const displayName = storedUser?.name || userName || 'You'
  const displayEmail = storedUser?.email || null
  const displayPicture = storedUser?.picture || null
  const avatarInitial = displayName.charAt(0).toUpperCase()

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event) {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setShowProfileMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <nav
      className={`flex items-center justify-between px-5 py-3.5 flex-shrink-0 border-b ${
        isLight ? 'bg-white border-gray-100' : 'bg-[#050816] border-slate-800'
      }`}
    >
      {/* Logo */}
      <Link to={ROUTES.HOME} className="flex items-center gap-1.5 cursor-pointer">
        <div className={`w-9 h-9 rounded-xl flex items-center justify-center p-0 flex-shrink-0 overflow-hidden ${isLight ? 'bg-white' : 'bg-slate-800'}`}>
          <img src="/images/image-logo.png" alt="Oolo" className="w-full h-full object-contain" />
        </div>
        <span className={`font-bold text-lg tracking-tight ${isLight ? 'text-gray-900' : 'text-white'}`}>
          Oolo
        </span>
      </Link>

      {/* Center nav links */}
      <div className="hidden md:flex items-center gap-7">
        <Link
          to={ROUTES.HOME}
          className={`text-sm font-medium transition-colors ${
            isLight ? 'text-gray-500 hover:text-gray-900' : 'text-gray-400 hover:text-white'
          }`}
        >
          Home
        </Link>
        <button
          type="button"
          onClick={() => onOpenSettings?.('billing')}
          className={`text-sm font-medium transition-colors ${
            isLight ? 'text-gray-500 hover:text-gray-900' : 'text-gray-400 hover:text-white'
          }`}
        >
          Premium
        </button>
        <button
          type="button"
          onClick={() => onOpenSettings?.('privacy')}
          className={`text-sm font-medium transition-colors ${
            isLight ? 'text-gray-500 hover:text-gray-900' : 'text-gray-400 hover:text-white'
          }`}
        >
          Safety
        </button>
      </div>

      {/* Right side */}
      <div className="flex items-center gap-2.5">
        {/* Online count badge */}
        <div
          className={`hidden sm:flex items-center gap-1.5 rounded-full px-3 py-1.5 ${
            isLight ? 'bg-gray-100' : 'bg-slate-800'
          }`}
        >
          <span className="w-2 h-2 bg-green-500 rounded-full flex-shrink-0 animate-pulse" />
          <span className={`text-xs font-medium whitespace-nowrap ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
            {(onlineCount ?? 0).toLocaleString()} Online
          </span>
        </div>

        {/* Theme toggle */}
        <button
          onClick={onThemeChange}
          className={`w-9 h-9 rounded-xl flex items-center justify-center transition-colors flex-shrink-0 ${
            isLight
              ? 'bg-gray-100 text-gray-500 hover:bg-gray-200 hover:text-gray-800'
              : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white'
          }`}
          title={isLight ? 'Switch to dark mode' : 'Switch to light mode'}
        >
          {isLight ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        {/* Notify others (while waiting) */}
        {typeof notifyCooldownRemaining === 'number' && onNotify && (
          <button
            onClick={onNotify}
            disabled={notifyCooldownRemaining > 0}
            className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors ${
              notifyCooldownRemaining > 0
                ? 'bg-gray-300/90 text-gray-500 cursor-not-allowed'
                : 'bg-amber-400/90 backdrop-blur-sm text-white hover:bg-amber-500'
            }`}
            title={notifyCooldownRemaining > 0 ? `${notifyCooldownRemaining}s` : 'Notify others'}
          >
            <Bell className="w-4 h-4" />
          </button>
        )}

        {/* User avatar with dropdown menu */}
        <div className="relative" ref={menuRef}>
          <button
            onClick={() => setShowProfileMenu((prev) => !prev)}
            className={`w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center transition-colors flex-shrink-0 ${
              displayPicture ? '' : isLight ? 'bg-orange-400 hover:bg-orange-500 text-white' : 'bg-orange-500 hover:bg-orange-600 text-white'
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
                isLight ? 'bg-white border-gray-200' : 'bg-[#020617] border-slate-800'
              }`}
            >
              {/* User Info Header */}
              <div className={`px-4 py-3 border-b flex items-center gap-3 ${isLight ? 'border-gray-100' : 'border-slate-800'}`}>
                {displayPicture ? (
                  <img src={displayPicture} alt={displayName} className="w-9 h-9 rounded-full object-cover flex-shrink-0" />
                ) : (
                  <div className={`w-9 h-9 rounded-full flex-shrink-0 flex items-center justify-center text-sm font-bold ${
                    isLight ? 'bg-orange-400 text-white' : 'bg-orange-500 text-white'
                  }`}>
                    {avatarInitial}
                  </div>
                )}
                <div className="min-w-0">
                  <p className={`text-sm font-semibold truncate ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    {displayName}
                  </p>
                  {displayEmail ? (
                    <p className={`text-xs truncate ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                      {displayEmail}
                    </p>
                  ) : (
                    <p className={`text-xs truncate ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                      @{displayName.toLowerCase().replace(/\s+/g, '')}
                    </p>
                  )}
                </div>
              </div>

              {/* Menu Items */}
              <div className="py-1">
                <button
                  onClick={() => {
                    setShowProfileMenu(false)
                    onOpenSettings?.('account')
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isLight ? 'hover:bg-gray-100 text-gray-700' : 'hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <User className="w-4 h-4" />
                  My Account
                </button>

                <button
                  onClick={() => {
                    setShowProfileMenu(false)
                    onOpenSettings?.('billing')
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isLight ? 'hover:bg-gray-100 text-gray-700' : 'hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <CreditCard className="w-4 h-4" />
                  Subscription & Billing
                </button>

                <button
                  onClick={() => {
                    setShowProfileMenu(false)
                    onOpenSettings?.('privacy')
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isLight ? 'hover:bg-gray-100 text-gray-700' : 'hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <Shield className="w-4 h-4" />
                  Privacy & Safety
                </button>

                <button
                  onClick={() => {
                    setShowProfileMenu(false)
                    onOpenSettings?.('preferences')
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isLight ? 'hover:bg-gray-100 text-gray-700' : 'hover:bg-slate-800 text-slate-300'
                  }`}
                >
                  <Settings className="w-4 h-4" />
                  Preferences
                </button>
              </div>

              {/* Logout */}
              <div className={`border-t ${isLight ? 'border-gray-100' : 'border-slate-800'}`}>
                <button
                  onClick={() => {
                    setShowProfileMenu(false)
                    onLogout?.()
                  }}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 text-sm transition-colors ${
                    isLight ? 'hover:bg-red-50 text-red-600' : 'hover:bg-red-950 text-red-400'
                  }`}
                >
                  <LogOut className="w-4 h-4" />
                  Log out
                </button>
              </div>

            </div>
          )}
        </div>
      </div>
    </nav>
  )
}
