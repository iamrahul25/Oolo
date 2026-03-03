import React, { useState } from 'react'
import { Sun, Moon, Bell, Volume2, Globe, Zap } from 'lucide-react'

export default function PreferencesSettings({ theme, onThemeChange }) {
  const isLight = theme === 'light'
  const [notifications, setNotifications] = useState(true)
  const [soundEffects, setSoundEffects] = useState(true)
  const [language, setLanguage] = useState('en')
  const [autoConnect, setAutoConnect] = useState(false)

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className={`text-2xl font-bold mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>
            Preferences & Theme
          </h1>
          <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-slate-400'}`}>
            Customize your AnyConnect experience.
          </p>
        </div>

        {/* Appearance */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Appearance
          </h2>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <button
                onClick={() => onThemeChange('light')}
                className={`p-4 rounded-xl border-2 transition-colors ${
                  theme === 'light'
                    ? 'border-[#1337ec] bg-blue-50'
                    : isLight
                      ? 'border-gray-200 bg-white hover:border-gray-300'
                      : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <Sun className={`w-6 h-6 ${theme === 'light' ? 'text-[#1337ec]' : isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                  <span className={`text-sm font-medium ${theme === 'light' ? 'text-[#1337ec]' : isLight ? 'text-gray-900' : 'text-white'}`}>
                    Light
                  </span>
                </div>
              </button>
              <button
                onClick={() => onThemeChange('dark')}
                className={`p-4 rounded-xl border-2 transition-colors ${
                  theme === 'dark'
                    ? 'border-[#1337ec] bg-blue-950/30'
                    : isLight
                      ? 'border-gray-200 bg-white hover:border-gray-300'
                      : 'border-slate-800 bg-slate-900 hover:border-slate-700'
                }`}
              >
                <div className="flex flex-col items-center gap-2">
                  <Moon className={`w-6 h-6 ${theme === 'dark' ? 'text-[#1337ec]' : isLight ? 'text-gray-600' : 'text-slate-400'}`} />
                  <span className={`text-sm font-medium ${theme === 'dark' ? 'text-[#1337ec]' : isLight ? 'text-gray-900' : 'text-white'}`}>
                    Dark
                  </span>
                </div>
              </button>
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Notifications
          </h2>
          <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
            <div className="flex items-start gap-3 flex-1">
              <Bell className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div>
                <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Push Notifications
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Get notified when someone is waiting to chat.
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={notifications}
                onChange={(e) => setNotifications(e.target.checked)}
                className="sr-only peer"
              />
              <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${notifications ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${notifications ? 'translate-x-5' : ''}`} />
              </div>
            </label>
          </div>
        </div>

        {/* Audio */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Audio
          </h2>
          <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
            <div className="flex items-start gap-3 flex-1">
              <Volume2 className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div>
                <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Sound Effects
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Play sounds for matches and messages.
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={soundEffects}
                onChange={(e) => setSoundEffects(e.target.checked)}
                className="sr-only peer"
              />
              <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${soundEffects ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${soundEffects ? 'translate-x-5' : ''}`} />
              </div>
            </label>
          </div>
        </div>

        {/* Language */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Language
          </h2>
          <div className={`p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
            <div className="flex items-start gap-3 mb-3">
              <Globe className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div className="flex-1">
                <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Interface Language
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Choose your preferred language.
                </p>
              </div>
            </div>
            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                isLight
                  ? 'bg-gray-100 hover:bg-gray-200 text-gray-900 border border-gray-200'
                  : 'bg-slate-800 hover:bg-slate-700 text-white border border-slate-700'
              }`}
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
              <option value="ja">日本語</option>
              <option value="zh">中文</option>
            </select>
          </div>
        </div>

        {/* Behavior */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Behavior
          </h2>
          <div className={`flex items-start justify-between p-4 rounded-xl ${isLight ? 'bg-white' : 'bg-slate-900'}`}>
            <div className="flex items-start gap-3 flex-1">
              <Zap className={`w-5 h-5 flex-shrink-0 mt-0.5 ${isLight ? 'text-gray-600' : 'text-slate-400'}`} />
              <div>
                <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                  Auto-Connect on Launch
                </p>
                <p className={`text-xs ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                  Start matching immediately when you open the app.
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={autoConnect}
                onChange={(e) => setAutoConnect(e.target.checked)}
                className="sr-only peer"
              />
              <div className={`w-11 h-6 rounded-full peer-focus:ring-2 peer-focus:ring-[#1337ec] transition-colors ${autoConnect ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300' : 'bg-slate-700'}`}>
                <div className={`absolute top-0.5 left-0.5 bg-white w-5 h-5 rounded-full transition-transform ${autoConnect ? 'translate-x-5' : ''}`} />
              </div>
            </label>
          </div>
        </div>
      </div>
    </div>
  )
}
