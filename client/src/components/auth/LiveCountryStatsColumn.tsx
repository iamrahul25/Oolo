import React, { useState } from 'react'
import { ChevronDown, Globe } from 'lucide-react'
import type { LiveCountryBreakdownEntry } from '../../context/AppContext'
import { countryFlagImageSrc } from '../../lib/countryFlagEmoji'

type Props = {
  countryCount: number
  breakdown: LiveCountryBreakdownEntry[]
  isDark: boolean
}

export default function LiveCountryStatsColumn({ countryCount, breakdown, isDark }: Props) {
  const [open, setOpen] = useState(false)
  const hasBreakdown = breakdown.length > 0

  const panelClass = isDark
    ? 'border border-white/10 bg-black/30 text-gray-200'
    : 'border border-gray-200 bg-white/90 text-gray-700 shadow-sm'

  return (
    <div className="text-center">
      <div className="font-bold text-lg">{countryCount.toLocaleString()}</div>
      <div className="flex items-center justify-center gap-0.5 opacity-80">
        <span>Countries</span>
        {hasBreakdown && (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className={`inline-flex rounded p-0.5 transition-colors cursor-pointer ${
              isDark ? 'hover:bg-white/10 text-gray-300' : 'hover:bg-gray-200/80 text-gray-600'
            }`}
            aria-expanded={open}
            aria-label={open ? 'Hide countries with live users' : 'Show countries with live users'}
          >
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${open ? '-rotate-180' : ''}`} />
          </button>
        )}
      </div>
      {open && hasBreakdown && (
        <ul
          className={`mt-2 max-h-36 overflow-y-auto rounded-lg text-left text-xs mx-auto w-full max-w-[14rem] ${panelClass}`}
          role="list"
        >
          {breakdown.map(({ country, count }) => {
            const flagSrc = countryFlagImageSrc(country)
            return (
            <li
              key={country}
              className={`flex justify-between gap-2 px-2 py-1.5 border-b last:border-b-0 ${
                isDark ? 'border-white/5' : 'border-gray-100'
              }`}
            >
              <span className="flex items-center gap-1.5 min-w-0" title={country}>
                {flagSrc ? (
                  <img
                    src={flagSrc}
                    alt=""
                    width={24}
                    height={18}
                    className="flex-shrink-0 rounded-sm object-cover shadow-sm border border-black/10 dark:border-white/10"
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    aria-hidden
                  />
                ) : (
                  <Globe
                    className={`flex-shrink-0 w-[18px] h-[18px] ${isDark ? 'text-gray-400' : 'text-gray-500'}`}
                    aria-hidden
                  />
                )}
                <span className="truncate">{country}</span>
              </span>
              <span className="font-semibold tabular-nums flex-shrink-0">{count.toLocaleString()}</span>
            </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
