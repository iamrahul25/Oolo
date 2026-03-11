import React from 'react'
import type { LegalPage } from '../types'

interface GlobalHeaderProps {
  onNavigateTo?: (page: LegalPage) => void
}

export default function GlobalHeader({ onNavigateTo }: GlobalHeaderProps) {
  return (
    <header className="flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-white border-b border-gray-100 shadow-sm">
      {/* Left: logo + Oolo */}
      <div className="flex items-center gap-1.5">
        <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center p-0 flex-shrink-0 overflow-hidden">
          <img src="/images/image-logo.png" alt="Oolo" className="w-full h-full object-contain" />
        </div>
        <span className="font-bold text-lg tracking-tight text-gray-900">
          Oolo
        </span>
      </div>

      {/* Right: Safety & Help Center */}
      <div className="flex items-center gap-4 md:gap-6">
        <button
          onClick={() => onNavigateTo?.('safety')}
          className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
        >
          Safety
        </button>
        <button
          onClick={() => onNavigateTo?.('help')}
          className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
        >
          Help Center
        </button>
      </div>
    </header>
  )
}
