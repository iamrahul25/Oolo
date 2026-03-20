import React, { useState, useEffect } from 'react'
import { Mail, MapPin, UserRound, VenusAndMars } from 'lucide-react'
import { getStoredUser, fetchMe, updateStoredUser } from '../../lib/authApi'

export default function AccountSettings({ theme, userName }) {
  const isLight = theme === 'light'
  const storedUser = getStoredUser()
  const [formData, setFormData] = useState({
    displayName: storedUser?.name || userName || 'Wolf',
    email: storedUser?.email || '',
    country: storedUser?.country ?? '',
    gender: storedUser?.gender ?? '',
    picture: storedUser?.picture ?? '',
  })

  // Load full profile from DB (country, gender, picture) and keep localStorage in sync
  useEffect(() => {
    let cancelled = false
    fetchMe().then((user) => {
      if (cancelled || !user) return
      updateStoredUser(user)
      setFormData((prev) => ({
        ...prev,
        country: user.country ?? prev.country,
        gender: user.gender ?? prev.gender,
        picture: user.picture ?? prev.picture,
      }))
    })
    return () => { cancelled = true }
  }, [])

  return (
    <div className="p-6 md:p-8">
      <div className="max-w-3xl">
        {/* Header */}
        <div className="mb-8">
          <h1 className={`text-2xl font-bold mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>
            Account Settings
          </h1>
          <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-slate-400'}`}>
            Manage your personal information and account preferences.
          </p>
        </div>

        {/* Profile Picture */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Profile Picture
          </h2>
          <div className="flex items-center gap-6">
            <div className="relative">
              {formData.picture ? (
                <img
                  src={formData.picture}
                  alt="Profile"
                  className="w-24 h-24 rounded-full object-cover bg-gray-200"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-24 h-24 bg-gradient-to-br from-violet-500 to-blue-500 rounded-full flex items-center justify-center text-white text-3xl font-bold">
                  {formData.displayName[0]}
                </div>
              )}
            </div>
            <div>
              {/* Upload text removed for now */}
              {/* Disabled for now (read-only UI): no upload/remove actions */}
            </div>
          </div>
        </div>

        {/* Personal Information */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Personal Information
          </h2>
          <div className="space-y-4">
            {/* Display Name */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <UserRound className="w-4 h-4" />
                  Display Name
                </div>
              </label>
              <div
                className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                  isLight ? 'bg-white border border-gray-200 text-gray-900' : 'bg-slate-900 border border-slate-800 text-white'
                }`}
              >
                {formData.displayName}
              </div>
            </div>

            {/* Email */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email Address
                </div>
              </label>
              <div
                className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                  isLight ? 'bg-white border border-gray-200 text-gray-900' : 'bg-slate-900 border border-slate-800 text-white'
                }`}
              >
                {formData.email || '—'}
              </div>
            </div>

            {/* Country */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Country
                </div>
              </label>
              <div
                className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                  isLight ? 'bg-white border border-gray-200 text-gray-900' : 'bg-slate-900 border border-slate-800 text-white'
                }`}
              >
                {formData.country || '—'}
              </div>
            </div>

            {/* Gender */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <VenusAndMars className="w-4 h-4" />
                  Gender
                </div>
              </label>
              <div
                className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                  isLight ? 'bg-white border border-gray-200 text-gray-900' : 'bg-slate-900 border border-slate-800 text-white'
                }`}
              >
                {formData.gender || '—'}
              </div>
            </div>
          </div>
        </div>

        {/* Account Security (disabled for now) */}
        {/* <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-gray-600' : 'text-slate-400'}`}>
            Account Security
          </h2>
          <div className="space-y-3">
            <button
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                isLight ? 'bg-white hover:bg-gray-100 text-gray-700' : 'bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4" />
                Change Password
              </div>
              <span className={isLight ? 'text-gray-400' : 'text-slate-500'}>›</span>
            </button>
            <button
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                isLight ? 'bg-white hover:bg-gray-100 text-gray-700' : 'bg-slate-900 hover:bg-slate-800 text-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <Shield className="w-4 h-4" />
                Two-Factor Authentication
              </div>
              <span className="text-xs text-green-500 font-semibold">Active</span>
            </button>
          </div>
        </div> */}

        {/* Danger Zone (disabled for now) */}
        {/* <div className={`p-6 rounded-2xl mb-6 border ${isLight ? 'bg-red-50 border-red-200' : 'bg-red-950/20 border-red-900'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-red-700' : 'text-red-400'}`}>
            Danger Zone
          </h2>
          <p className={`text-xs ${isLight ? 'text-red-600' : 'text-red-400'}`}>
            Once you delete your account, there is no going back. Please be certain.
          </p>
        </div> */}

        {/* Save button removed for now (read-only UI) */}
      </div>
    </div>
  )
}
