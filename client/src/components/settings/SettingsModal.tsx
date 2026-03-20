import React, { useEffect, useState } from 'react'
import { X, User, Menu } from 'lucide-react'
import AccountSettings from './AccountSettings'
// Disabled for now (not required yet):
// import BillingSettings from './BillingSettings'
// import PrivacySettings from './PrivacySettings'
// import PreferencesSettings from './PreferencesSettings'

export default function SettingsModal({ isOpen, onClose, theme, onThemeChange: _onThemeChange, userName, initialTab = 'account' }) {
  // Only "Account" is supported right now; clamp any other tab requests to avoid blank modals.
  const [activeTab, setActiveTab] = useState(() => (initialTab === 'account' ? 'account' : 'account'))
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const isLight = theme === 'light'

  // When user changes tabs (or closes modal), collapse the mobile drawer.
  useEffect(() => {
    if (!isOpen) return
    setIsSidebarOpen(false)
  }, [activeTab, isOpen])

  const tabs = [
    { id: 'account', label: 'Account', icon: User },
    // Disabled for now:
    // { id: 'billing', label: 'Subscription', icon: CreditCard },
    // { id: 'privacy', label: 'Privacy & Safety', icon: Shield },
    // { id: 'preferences', label: 'Preferences', icon: Palette },
  ]

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className={`absolute inset-0 ${isLight ? 'bg-black/40' : 'bg-black/60'} backdrop-blur-sm`}
        onClick={onClose}
      />

      {/* Modal */}
      <div
        className={`relative w-full max-w-4xl h-[85vh] rounded-2xl shadow-2xl flex flex-col overflow-hidden ${
          isLight ? 'bg-white' : 'bg-[#020617] border border-slate-800'
        }`}
      >
        {/* Header */}
        <div
          className={`flex items-center justify-between px-6 py-4 border-b ${
            isLight ? 'border-gray-200' : 'border-slate-800'
          }`}
        >
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setIsSidebarOpen((v) => !v)}
              className={`md:hidden w-10 h-10 rounded-xl flex items-center justify-center transition-colors ${
                isLight
                  ? 'hover:bg-gray-200 text-gray-600'
                  : 'hover:bg-slate-800 text-slate-300'
              }`}
              aria-label="Open settings navigation"
              aria-expanded={isSidebarOpen}
            >
              <Menu className="w-5 h-5" />
            </button>

            <h2 className={`text-lg font-bold ${isLight ? 'text-gray-900' : 'text-white'}`}>
              Settings
            </h2>
          </div>
          <button
            onClick={onClose}
            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors ${
              isLight ? 'hover:bg-gray-200 text-gray-600' : 'hover:bg-slate-800 text-slate-400'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body: sidebar + content */}
        <div className="flex flex-1 min-h-0 relative">
          {/* Desktop Sidebar */}
          <div
            className={`hidden md:block w-64 flex-shrink-0 border-r ${
              isLight ? 'bg-gray-50 border-gray-200' : 'bg-[#050816] border-slate-800'
            }`}
          >
            <nav className="p-3 space-y-1">
              {tabs.map((tab) => {
                const Icon = tab.icon
                const isActive = activeTab === tab.id
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive
                        ? isLight
                          ? 'bg-[#1337ec] text-white'
                          : 'bg-[#1337ec] text-white'
                        : isLight
                          ? 'text-gray-700 hover:bg-gray-200'
                          : 'text-slate-400 hover:bg-slate-800'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {tab.label}
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Mobile Drawer Backdrop */}
          {isSidebarOpen && (
            <div
              className={`md:hidden absolute inset-0 z-10`}
              onClick={() => setIsSidebarOpen(false)}
              role="presentation"
            >
              <div className={`absolute inset-0 ${isLight ? 'bg-black/20' : 'bg-black/50'}`} />
            </div>
          )}

          {/* Mobile Drawer */}
          {isSidebarOpen && (
            <div
              className={`md:hidden absolute left-0 top-0 z-20 h-full w-64 flex-shrink-0 border-r ${
                isLight ? 'bg-gray-50 border-gray-200' : 'bg-[#050816] border-slate-800'
              }`}
            >
              <nav className="p-3 space-y-1">
                {tabs.map((tab) => {
                  const Icon = tab.icon
                  const isActive = activeTab === tab.id
                  return (
                    <button
                      key={tab.id}
                      onClick={() => setActiveTab(tab.id)}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                        isActive
                          ? isLight
                            ? 'bg-[#1337ec] text-white'
                            : 'bg-[#1337ec] text-white'
                          : isLight
                            ? 'text-gray-700 hover:bg-gray-200'
                            : 'text-slate-400 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {tab.label}
                    </button>
                  )
                })}
              </nav>
            </div>
          )}

          {/* Content Area */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'account' && <AccountSettings theme={theme} userName={userName} />}
            {/* Disabled for now:
            {activeTab === 'billing' && <BillingSettings theme={theme} />}
            {activeTab === 'privacy' && <PrivacySettings theme={theme} />}
            {activeTab === 'preferences' && (
              <PreferencesSettings theme={theme} onThemeChange={onThemeChange} />
            )}
            */}
          </div>
        </div>
      </div>
    </div>
  )
}
