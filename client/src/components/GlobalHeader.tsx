import React from 'react'

export default function GlobalHeader() {
  return (
    <header className="flex items-center justify-between px-3 py-2 md:px-4 md:py-2 bg-white border-b border-gray-100 shadow-sm">
      {/* Left: logo + AnyConnect */}
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 bg-[#1337ec] rounded-xl flex items-center justify-center p-1.5 flex-shrink-0">
          <div className="grid grid-cols-2 gap-[3px] w-full h-full">
            <div className="bg-white rounded-[2px]" />
            <div className="bg-white rounded-[2px]" />
            <div className="bg-white rounded-[2px]" />
            <div className="bg-white rounded-[2px]" />
          </div>
        </div>
        <span className="font-bold text-lg tracking-tight text-gray-900">
          AnyConnect
        </span>
      </div>

      {/* Right: Safety & Help Center */}
      <div className="flex items-center gap-4 md:gap-6">
        <a
          href="#safety"
          className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
        >
          Safety
        </a>
        <a
          href="#help"
          className="text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors cursor-pointer"
        >
          Help Center
        </a>
      </div>
    </header>
  )
}
