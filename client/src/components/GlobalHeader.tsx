import React from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun, Maximize2, Minimize2 } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import { useFullscreen } from '../context/FullscreenContext'
import { ROUTES } from '../routes'

export default function GlobalHeader() {
  const { isDark, toggleTheme } = useTheme()
  const { isFullscreen, toggleBrowserFullscreen } = useFullscreen()

  const headerClass = isDark
    ? 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#09090f] border-b border-white/5 shadow-lg shadow-black/20'
    : 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#f4f6ff] border-b border-gray-200 shadow-lg shadow-gray-200/40'

  const logoTextClass = isDark
    ? 'font-bold text-lg tracking-tight text-white'
    : 'font-bold text-lg tracking-tight text-gray-900'

  const fullscreenBtnClass = isDark
    ? 'p-2 rounded-xl border border-gray-600/45 hover:border-gray-500/55 bg-white/10 hover:bg-white/15 text-gray-300 shadow-sm transition-all cursor-pointer'
    : 'p-2 rounded-xl border border-gray-400/65 hover:border-gray-500 bg-black/5 hover:bg-black/10 text-gray-700 shadow-sm transition-all cursor-pointer'

  const themeToggleBtnClass = isDark
    ? 'group relative cursor-pointer overflow-hidden p-2 rounded-xl border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.14] via-orange-500/[0.09] to-amber-600/[0.07] text-amber-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all duration-300 hover:border-amber-400/55 hover:from-amber-500/[0.22] hover:via-orange-500/[0.14] hover:to-amber-600/[0.12] hover:text-amber-50 hover:shadow-[0_0_28px_-8px_rgba(251,191,36,0.55)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090f]'
    : 'group relative cursor-pointer overflow-hidden p-2 rounded-xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50 via-violet-50/90 to-indigo-100/80 text-indigo-700 shadow-sm transition-all duration-300 hover:border-indigo-300 hover:from-indigo-100 hover:via-violet-100 hover:to-indigo-50 hover:text-indigo-900 hover:shadow-[0_0_28px_-8px_rgba(99,102,241,0.4)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f6ff]'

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
          onClick={() => void toggleBrowserFullscreen()}
          className={fullscreenBtnClass}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
          title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
        >
          {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
        </button>
        <button
          type="button"
          onClick={toggleTheme}
          className={themeToggleBtnClass}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? (
            <Sun size={18} className="transition-transform duration-300 ease-out group-hover:rotate-45" aria-hidden />
          ) : (
            <Moon size={18} className="transition-transform duration-300 ease-out group-hover:-rotate-12" aria-hidden />
          )}
        </button>

      </div>
    </header>
  )
}
