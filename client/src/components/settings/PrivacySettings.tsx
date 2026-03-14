import React, { useState } from 'react'
import { EyeOff, MapPinOff, ShieldCheck, ShieldAlert, Download, ChevronDown } from 'lucide-react'
import type { Theme } from '../../context/ThemeContext'

export default function PrivacySettings({ theme }: { theme: Theme }) {
  const isLight = theme === 'light'
  const [anonymousMode, setAnonymousMode] = useState(false)
  const [locationMasking, setLocationMasking] = useState(true)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [autoBlockLevel, setAutoBlockLevel] = useState('high')
  const [chatHistory, setChatHistory] = useState(true)

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className={`text-2xl font-bold mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>
            Privacy & Safety Settings
          </h1>
          <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-slate-400'}`}>
            Control your visibility, data, and who you connect with.
          </p>
        </div>

        {/* Visibility */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Visibility
          </h2>
          <div className="space-y-4">
            {/* Anonymous Mode */}
            <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
              <div className="flex items-start gap-3 flex-1">
                <EyeOff className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                <div>
                  <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Anonymous Mode
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    Hide your profile details during random matching.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={anonymousMode}
                  onChange={(e) => setAnonymousMode(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${anonymousMode ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                  <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${anonymousMode ? 'translate-x-5' : ''}`} />
                </div>
              </label>
            </div>

            {/* Location Masking */}
            <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
              <div className="flex items-start gap-3 flex-1">
                <MapPinOff className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                <div>
                  <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Location Masking
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    Approximate your location instead of precise GPS.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={locationMasking}
                  onChange={(e) => setLocationMasking(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${locationMasking ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                  <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${locationMasking ? 'translate-x-5' : ''}`} />
                </div>
              </label>
            </div>
          </div>
        </div>

        {/* Connection Safety */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Connection Safety
          </h2>
          <div className="space-y-4">
            {/* Verified Users Only */}
            <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
              <div className="flex items-start gap-3 flex-1">
                <ShieldCheck className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                <div>
                  <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Verified Users Only
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    Only match with users who have verified identity.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={verifiedOnly}
                  onChange={(e) => setVerifiedOnly(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${verifiedOnly ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                  <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${verifiedOnly ? 'translate-x-5' : ''}`} />
                </div>
              </label>
            </div>

            {/* Auto-Block Sensitivity */}
            <div className={`p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
              <div className="flex items-start gap-3 mb-3">
                <ShieldAlert className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                <div className="flex-1">
                  <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Auto-Block Sensitivity
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    AI moderation for inappropriate content.
                  </p>
                </div>
              </div>
              <div className="relative">
                <select
                  value={autoBlockLevel}
                  onChange={(e) => setAutoBlockLevel(e.target.value)}
                  className={`w-full px-4 py-2.5 rounded-xl text-sm appearance-none outline-none cursor-pointer transition-colors ${
                    isLight
                      ? 'bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200'
                      : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
                  }`}
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High (Recommended)</option>
                </select>
                <ChevronDown className={`absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 pointer-events-none ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              </div>
            </div>
          </div>
        </div>

        {/* Data & History */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Data & History
          </h2>
          <div className="space-y-4">
            {/* Chat History */}
            <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
              <div className="flex items-start gap-3 flex-1">
                <div className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
                  <svg fill="none" viewBox="0 0 24 24" stroke="currentColor" className="w-5 h-5">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Chat History
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    Save text logs from your video sessions locally.
                  </p>
                </div>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={chatHistory}
                  onChange={(e) => setChatHistory(e.target.checked)}
                  className="sr-only peer"
                />
                <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${chatHistory ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                  <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${chatHistory ? 'translate-x-5' : ''}`} />
                </div>
              </label>
            </div>

            {/* Download My Data */}
            <button
              className={`w-full flex items-center justify-between p-4 rounded-xl text-left transition-colors ${
                isLight ? 'bg-white hover:bg-gray-100' : 'bg-slate-900 hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <Download className={`w-5 h-5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                <div>
                  <p className={`text-sm font-medium ${isLight ? 'text-gray-900' : 'text-white'}`}>
                    Download My Data
                  </p>
                  <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                    Request a copy of your personal data.
                  </p>
                </div>
              </div>
              <span className={`text-xl ${isLight ? 'text-gray-400' : 'text-slate-600'}`}>›</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
