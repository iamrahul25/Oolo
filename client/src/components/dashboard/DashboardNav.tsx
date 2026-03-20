import React from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun, Bell } from 'lucide-react'
import { ROUTES } from '../../routes'

export default function DashboardNav({
  onlineCount,
  theme,
  onThemeChange,
  onEndCall: _onEndCall,
  onOpenSettings,
  notifyCooldownRemaining,
  onNotify,
}) {
  const isLight = theme === 'light'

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
      </div>
    </nav>
  )
}
