import React from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/ThemeContext'
import type { LegalPage } from '../types'

interface GlobalHeaderProps {
  onNavigateTo?: (page: LegalPage) => void
}

export default function GlobalHeader({ onNavigateTo }: GlobalHeaderProps) {
  const { isDark, toggleTheme } = useTheme()

  const headerClass = isDark
    ? 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#09090f] border-b border-white/5 shadow-lg shadow-black/20'
    : 'flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-[#f4f6ff] border-b border-gray-200 shadow-lg shadow-gray-200/40'

  const logoTextClass = isDark
    ? 'font-bold text-lg tracking-tight text-white'
    : 'font-bold text-lg tracking-tight text-gray-900'

  const linkClass = isDark
    ? 'text-sm font-medium text-gray-400 hover:text-white transition-colors cursor-pointer'
    : 'text-sm font-medium text-gray-500 hover:text-gray-900 transition-colors cursor-pointer'

  const toggleBtnClass = isDark
    ? 'p-2 rounded-xl bg-white/10 hover:bg-white/15 text-gray-300 transition-all cursor-pointer'
    : 'p-2 rounded-xl bg-black/5 hover:bg-black/10 text-gray-700 transition-all cursor-pointer'

  return (
    <header className={headerClass}>
      <div className="flex items-center gap-1.5">
        <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center p-0 flex-shrink-0 overflow-hidden">
          <img src="/images/image-logo.png" alt="Oolo" className="w-full h-full object-contain" />
        </div>
        <span className={logoTextClass}>Oolo</span>
      </div>

      <div className="flex items-center gap-3 md:gap-4">
        <button
          type="button"
          onClick={toggleTheme}
          className={toggleBtnClass}
          aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {isDark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
        <div className="flex items-center gap-4 md:gap-6">
          <button
            onClick={() => onNavigateTo?.('safety')}
            className={linkClass}
          >
            Safety
          </button>
          <button
            onClick={() => onNavigateTo?.('help')}
            className={linkClass}
          >
            Help Center
          </button>
        </div>
      </div>
    </header>
  )
}
