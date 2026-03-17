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

      {/* ── UI ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>UI</span>
        </div>
        <div className={`rounded-xl border p-3 space-y-3 ${cardBg}`}>
          <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
            <div className="min-w-0">
              <div className={`text-sm font-semibold ${labelText}`}>Hide navbar</div>
              <div className={`text-[11px] ${subText}`}>Hide the top navigation bar during the call.</div>
            </div>
            <input
              type="checkbox"
              checked={hideNavBar}
              onChange={(e) => setHideNavBar(e.target.checked)}
              className="h-5 w-5"
            />
          </label>

          <div className={`h-px ${divider}`} />

          <label className="flex items-center justify-between gap-3 cursor-pointer select-none">
            <div className="min-w-0">
              <div className={`text-sm font-semibold ${labelText}`}>Hide user info</div>
              <div className={`text-[11px] ${subText}`}>Hide user names and PiP/flip icons on the video.</div>
            </div>
            <input
              type="checkbox"
              checked={hideUserInfo}
              onChange={(e) => setHideUserInfo(e.target.checked)}
              className="h-5 w-5"
            />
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
        <div className="grid grid-cols-3 gap-2">
          {LAYOUT_OPTIONS.map((opt) => {
            const isActive = videoLayout === opt.id
            return (
              <button
                key={opt.id}
                onClick={() => setVideoLayout(opt.id)}
                className={`flex flex-col items-center gap-1.5 py-2.5 px-2 rounded-xl border text-center transition-all ${
                  isActive ? activeBg : inactiveBg
                }`}
              >
                {opt.icon}
                <span className="text-[11px] font-semibold leading-tight">{opt.label}</span>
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
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setMaintainAspectRatio(false)}
            className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-all ${
              !maintainAspectRatio ? activeBg : inactiveBg
            }`}
          >
            <Crop className="w-4 h-4" />
            <span className="text-[12px] font-semibold">Fill</span>
            <span className={`text-[10px] ${!maintainAspectRatio ? (isLight ? 'text-blue-400' : 'text-blue-500') : subText}`}>
              Crop to fit frame
            </span>
          </button>
          <button
            onClick={() => setMaintainAspectRatio(true)}
            className={`flex flex-col items-center gap-1.5 py-3 px-2 rounded-xl border transition-all ${
              maintainAspectRatio ? activeBg : inactiveBg
            }`}
          >
            <ScanLine className="w-4 h-4" />
            <span className="text-[12px] font-semibold">Fit</span>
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
        <div className="grid grid-cols-4 gap-1.5">
          {QUALITY_OPTIONS.map((q) => {
            const isActive = videoQuality === q
            return (
              <button
                key={q}
                onClick={() => changeVideoQuality(q)}
                className={`py-2 rounded-xl border text-[12px] font-bold transition-all ${
                  isActive ? activeBg : inactiveBg
                }`}
              >
                {q}
              </button>
            )
          })}
        </div>
        <p className={`mt-1.5 text-[10px] ${subText}`}>
          Requests peer to send video at selected quality.
        </p>
      </section>

      <div className={`border-t ${divider}`} />

      {/* ── Network Speed ── */}
      <section>
        <div className={`flex items-center gap-2 mb-2.5`}>
          <Wifi className={`w-3.5 h-3.5 ${sectionTitle}`} />
          <span className={`text-xs font-semibold uppercase tracking-wider ${sectionTitle}`}>Network Speed</span>
        </div>
        <div className={`rounded-xl border p-3 flex flex-col gap-2 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isLight ? 'bg-green-100' : 'bg-green-900/40'}`}>
                <ArrowDown className="w-3.5 h-3.5 text-green-500" />
              </div>
              <span className={`text-sm font-medium ${labelText}`}>Download</span>
            </div>
            <span className={`text-sm font-bold tabular-nums ${
              downloadSpeed === null
                ? subText
                : downloadSpeed >= 1_000_000
                ? (isLight ? 'text-green-600' : 'text-green-400')
                : (isLight ? 'text-amber-600' : 'text-amber-400')
            }`}>
              {formatSpeed(downloadSpeed)}
            </span>
          </div>

          <div className={`h-px ${divider}`} />

          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-lg flex items-center justify-center ${isLight ? 'bg-blue-100' : 'bg-blue-900/40'}`}>
                <ArrowUp className="w-3.5 h-3.5 text-blue-500" />
              </div>
              <span className={`text-sm font-medium ${labelText}`}>Upload</span>
            </div>
            <span className={`text-sm font-bold tabular-nums ${
              uploadSpeed === null
                ? subText
                : uploadSpeed >= 1_000_000
                ? (isLight ? 'text-blue-600' : 'text-blue-400')
                : (isLight ? 'text-amber-600' : 'text-amber-400')
            }`}>
              {formatSpeed(uploadSpeed)}
            </span>
          </div>
        </div>
        <p className={`mt-1.5 text-[10px] ${subText}`}>
          Live stats from your WebRTC connection.
        </p>
      </section>

    </div>
  )
}
