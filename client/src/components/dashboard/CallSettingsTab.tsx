import React from 'react'
import {
  LayoutTemplate,
  Columns2,
  Rows2,
  Layers2,
  Crop,
  ScanLine,
  Wifi,
  ArrowDown,
  ArrowUp,
  MonitorPlay,
} from 'lucide-react'

export type VideoLayout = 'overlap' | 'side-by-side' | 'top-bottom'
export type VideoQuality = '240p' | '480p' | '720p' | '1080p'

interface CallSettingsTabProps {
  theme: 'light' | 'dark'
  videoLayout: VideoLayout
  setVideoLayout: (layout: VideoLayout) => void
  maintainAspectRatio: boolean
  setMaintainAspectRatio: (value: boolean) => void
  videoQuality: VideoQuality
  changeVideoQuality: (quality: VideoQuality) => void
  uploadSpeed: number | null
  downloadSpeed: number | null
  hideNavBar: boolean
  setHideNavBar: React.Dispatch<React.SetStateAction<boolean>>
  hideUserInfo: boolean
  setHideUserInfo: React.Dispatch<React.SetStateAction<boolean>>
  /** Document / browser fullscreen (F11-style), same on mobile and desktop */
  isFullscreen: boolean
  onToggleBrowserFullscreen: () => void
  onResetCallSettings?: () => void
}

function formatSpeed(bps: number | null): string {
  if (bps === null) return '—'
  if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mbps`
  if (bps >= 1_000) return `${Math.round(bps / 1_000)} Kbps`
  return `${Math.round(bps)} bps`
}

const LAYOUT_OPTIONS: { id: VideoLayout; label: string; icon: React.ReactNode; desc: string }[] = [
  {
    id: 'overlap',
    label: 'Overlap',
    icon: <Layers2 className="w-4 h-4" />,
    desc: 'Picture-in-picture',
  },
  {
    id: 'side-by-side',
    label: 'Side by Side',
    icon: <Columns2 className="w-4 h-4" />,
    desc: 'Split horizontally',
  },
  {
    id: 'top-bottom',
    label: 'Top / Bottom',
    icon: <Rows2 className="w-4 h-4" />,
    desc: 'Split vertically',
  },
]

const QUALITY_OPTIONS: VideoQuality[] = ['240p', '480p', '720p', '1080p']

export default function CallSettingsTab({
  theme,
  videoLayout,
  setVideoLayout,
  maintainAspectRatio,
  setMaintainAspectRatio,
  videoQuality,
  changeVideoQuality,
  uploadSpeed,
  downloadSpeed,
  hideNavBar,
  setHideNavBar,
  hideUserInfo,
  setHideUserInfo,
  isFullscreen,
  onToggleBrowserFullscreen,
  onResetCallSettings,
}: CallSettingsTabProps) {
  const isLight = theme === 'light'

  const sectionTitle = isLight ? 'text-gray-500' : 'text-gray-400'
  const cardBg = isLight ? 'bg-gray-50 border-gray-200' : 'bg-slate-800/60 border-slate-700'
  const activeBg = isLight
    ? 'bg-white border-blue-500 text-blue-600 shadow-sm'
    : 'bg-slate-700 border-blue-500 text-blue-400'
  const inactiveBg = isLight
    ? 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
    : 'bg-slate-800 border-slate-700 text-gray-400 hover:border-slate-600 hover:bg-slate-700/50'
  const labelText = isLight ? 'text-gray-800' : 'text-gray-100'
  const subText = isLight ? 'text-gray-400' : 'text-gray-500'
  const divider = isLight ? 'border-gray-100' : 'border-slate-800'

  return (
    <div className="flex-1 overflow-y-auto min-h-0 px-4 py-4 space-y-5" style={{ overscrollBehavior: 'contain' }}>

      {/* ── Header / actions ── */}
      <div className="flex items-center justify-between mb-2">
        <div className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>
          Call Settings
        </div>
        {onResetCallSettings && (
          <button
            type="button"
            onClick={onResetCallSettings}
            className={`px-2 py-1 rounded-md text-[11px] font-semibold border transition-colors ${
              isLight
                ? 'border-red-200 text-red-500 bg-red-50 hover:bg-red-100'
                : 'border-red-500/40 text-red-300 bg-slate-800 hover:bg-red-900/40'
            }`}
          >
            Reset to defaults
          </button>
        )}
      </div>

      {/* ── UI ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>UI</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1.5 min-w-[120px] cursor-pointer select-none ${cardBg}`}>
            <button
              type="button"
              onClick={() => setHideNavBar(!hideNavBar)}
              className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors flex-shrink-0 ${
                hideNavBar
                  ? 'bg-blue-500'
                  : isLight
                    ? 'bg-gray-300'
                    : 'bg-slate-600'
              }`}
              aria-pressed={hideNavBar}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-white transform transition-transform ${
                  hideNavBar ? 'translate-x-[18px]' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className={`text-[11px] font-semibold leading-tight ${labelText}`}>Hide navbar</span>
          </label>

          <label className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1.5 min-w-[120px] cursor-pointer select-none ${cardBg}`}>
            <button
              type="button"
              onClick={() => setHideUserInfo(!hideUserInfo)}
              className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors flex-shrink-0 ${
                hideUserInfo
                  ? 'bg-blue-500'
                  : isLight
                    ? 'bg-gray-300'
                    : 'bg-slate-600'
              }`}
              aria-pressed={hideUserInfo}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-white transform transition-transform ${
                  hideUserInfo ? 'translate-x-[18px]' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className={`text-[11px] font-semibold leading-tight ${labelText}`}>Hide user info</span>
          </label>

          <label className={`inline-flex items-center gap-2 rounded-lg border px-2 py-1.5 min-w-[120px] cursor-pointer select-none ${cardBg}`}>
            <button
              type="button"
              onClick={() => onToggleBrowserFullscreen()}
              className={`relative inline-flex h-4 w-8 items-center rounded-full transition-colors flex-shrink-0 ${
                isFullscreen
                  ? 'bg-blue-500'
                  : isLight
                    ? 'bg-gray-300'
                    : 'bg-slate-600'
              }`}
              aria-pressed={isFullscreen}
            >
              <span
                className={`inline-block h-3 w-3 rounded-full bg-white transform transition-transform ${
                  isFullscreen ? 'translate-x-[18px]' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className={`text-[11px] font-semibold leading-tight ${labelText}`}>Full screen mode</span>
          </label>
        </div>
      </section>

      <div className={`border-t ${divider}`} />

      {/* ── Layout ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <LayoutTemplate className={`w-3.5 h-3.5 ${sectionTitle}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>Layout</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {LAYOUT_OPTIONS.map((opt) => {
            const isActive = videoLayout === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => setVideoLayout(opt.id)}
                className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-xl border text-center transition-all min-w-[120px] ${
                  isActive ? activeBg : inactiveBg
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {opt.icon}
                  <span className="text-[11px] font-semibold leading-tight">{opt.label}</span>
                </div>
                <span className={`text-[10px] leading-tight ${isActive ? (isLight ? 'text-blue-400' : 'text-blue-500') : subText}`}>
                  {opt.desc}
                </span>
              </button>
            )
          })}
        </div>
      </section>

      <div className={`border-t ${divider}`} />

      {/* ── Fill ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <Crop className={`w-3.5 h-3.5 ${sectionTitle}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>Fill</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setMaintainAspectRatio(false)}
            className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-all min-w-[140px] ${
              !maintainAspectRatio ? activeBg : inactiveBg
            }`}
          >
            <div className="flex items-center gap-1.5">
              <Crop className="w-4 h-4" />
              <span className="text-[12px] font-semibold">Fill</span>
            </div>
            <span className={`text-[10px] ${!maintainAspectRatio ? (isLight ? 'text-blue-400' : 'text-blue-500') : subText}`}>
              Crop to fit frame
            </span>
          </button>
          <button
            onClick={() => setMaintainAspectRatio(true)}
            className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-all min-w-[140px] ${
              maintainAspectRatio ? activeBg : inactiveBg
            }`}
          >
            <div className="flex items-center gap-1.5">
              <ScanLine className="w-4 h-4" />
              <span className="text-[12px] font-semibold">Fit</span>
            </div>
            <span className={`text-[10px] ${maintainAspectRatio ? (isLight ? 'text-blue-400' : 'text-blue-500') : subText}`}>
              Maintain aspect ratio
            </span>
          </button>
        </div>
      </section>

      <div className={`border-t ${divider}`} />

      {/* ── Resolution ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <MonitorPlay className={`w-3.5 h-3.5 ${sectionTitle}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>Resolution</span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {QUALITY_OPTIONS.map((q) => {
            const isActive = videoQuality === q
            return (
              <button
                key={q}
                onClick={() => changeVideoQuality(q)}
                className={`py-2 rounded-xl border text-[12px] font-bold transition-all min-w-[90px] ${
                  isActive ? activeBg : inactiveBg
                }`}
              >
                {q}
              </button>
            )
          })}
        </div>
      </section>

      <div className={`border-t ${divider}`} />

      {/* ── Network Speed ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <Wifi className={`w-3.5 h-3.5 ${sectionTitle}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>Network</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${isLight ? 'bg-green-50 text-green-700' : 'bg-green-900/40 text-green-300'}`}>
            <ArrowDown className="w-3 h-3" />
            <span>Down</span>
            <span className="font-semibold tabular-nums">
              {formatSpeed(downloadSpeed)}
            </span>
          </div>
          <div className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${isLight ? 'bg-blue-50 text-blue-700' : 'bg-blue-900/40 text-blue-300'}`}>
            <ArrowUp className="w-3 h-3" />
            <span>Up</span>
            <span className="font-semibold tabular-nums">
              {formatSpeed(uploadSpeed)}
            </span>
          </div>
        </div>
      </section>

    </div>
  )
}
