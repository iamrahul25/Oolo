import React, { useState } from 'react'
import { Camera, Mail, Phone, MapPin, Shield, Trash2, Save } from 'lucide-react'

export default function AccountSettings({ theme, userName }) {
  const isLight = theme === 'light'
  const [formData, setFormData] = useState({
    displayName: userName || 'Wolf',
    email: 'wolf@anyconnect.app',
    phone: '+1 (555) 123-4567',
    location: 'San Francisco, CA',
    bio: 'Love connecting with people from around the world! Always up for interesting conversations.',
  })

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
              <div className="w-24 h-24 bg-gradient-to-br from-violet-500 to-blue-500 rounded-full flex items-center justify-center text-white text-3xl font-bold">
                {formData.displayName[0]}
              </div>
              <button
                className="absolute bottom-0 right-0 w-8 h-8 bg-[#1337ec] hover:bg-[#0f2bb5] rounded-full flex items-center justify-center text-white shadow-lg transition-colors"
              >
                <Camera className="w-4 h-4" />
              </button>
            </div>
            <div>
              <p className={`text-sm font-medium mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>
                Upload a new photo
              </p>
              <p className={`text-xs mb-3 ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                JPG, PNG or GIF. Max size 5MB.
              </p>
              <div className="flex gap-2">
                <button
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isLight ? 'bg-gray-200 hover:bg-gray-300 text-gray-700' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  Upload Photo
                </button>
                <button
                  className={`px-4 py-2 rounded-xl text-sm font-medium transition-colors ${
                    isLight ? 'text-red-600 hover:bg-red-50' : 'text-red-400 hover:bg-red-950'
                  }`}
                >
                  Remove
                </button>
              </div>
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
                Display Name
              </label>
              <input
                type="text"
                value={formData.displayName}
                onChange={(e) => setFormData({ ...formData, displayName: e.target.value })}
                className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                  isLight
                    ? 'bg-white border border-gray-200 focus:border-[#1337ec] text-gray-900'
                    : 'bg-slate-900 border border-slate-800 focus:border-[#1337ec] text-white'
                }`}
              />
            </div>

            {/* Email */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4" />
                  Email Address
                </div>
              </label>
              <input
                type="email"
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                  isLight
                    ? 'bg-white border border-gray-200 focus:border-[#1337ec] text-gray-900'
                    : 'bg-slate-900 border border-slate-800 focus:border-[#1337ec] text-white'
                }`}
              />
            </div>

            {/* Phone */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <Phone className="w-4 h-4" />
                  Phone Number
                </div>
              </label>
              <input
                type="tel"
                value={formData.phone}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                  isLight
                    ? 'bg-white border border-gray-200 focus:border-[#1337ec] text-gray-900'
                    : 'bg-slate-900 border border-slate-800 focus:border-[#1337ec] text-white'
                }`}
              />
            </div>

            {/* Location */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4" />
                  Location
                </div>
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors ${
                  isLight
                    ? 'bg-white border border-gray-200 focus:border-[#1337ec] text-gray-900'
                    : 'bg-slate-900 border border-slate-800 focus:border-[#1337ec] text-white'
                }`}
              />
            </div>

            {/* Bio */}
            <div>
              <label className={`block text-sm font-medium mb-2 ${isLight ? 'text-gray-700' : 'text-slate-300'}`}>
                Bio
              </label>
              <textarea
                value={formData.bio}
                onChange={(e) => setFormData({ ...formData, bio: e.target.value })}
                rows={3}
                className={`w-full px-4 py-2.5 rounded-xl text-sm outline-none transition-colors resize-none ${
                  isLight
                    ? 'bg-white border border-gray-200 focus:border-[#1337ec] text-gray-900'
                    : 'bg-slate-900 border border-slate-800 focus:border-[#1337ec] text-white'
                }`}
              />
              <p className={`text-xs mt-1 ${isLight ? 'text-gray-500' : 'text-slate-500'}`}>
                {formData.bio.length}/200 characters
              </p>
            </div>
          </div>
        </div>

        {/* Account Security */}
        <div className={`p-6 rounded-2xl mb-6 ${isLight ? 'bg-gray-50' : 'bg-[#050816]'}`}>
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
        </div>

        {/* Danger Zone */}
        <div className={`p-6 rounded-2xl mb-6 border ${isLight ? 'bg-red-50 border-red-200' : 'bg-red-950/20 border-red-900'}`}>
          <h2 className={`text-sm font-semibold uppercase tracking-wide mb-4 ${isLight ? 'text-red-700' : 'text-red-400'}`}>
            Danger Zone
          </h2>
          <div className="space-y-3">
            <button
              className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${
                isLight ? 'bg-white hover:bg-red-100 text-red-600 border border-red-200' : 'bg-red-950 hover:bg-red-900 text-red-400 border border-red-900'
              }`}
            >
              <Trash2 className="w-4 h-4" />
              Delete Account
            </button>
            <p className={`text-xs ${isLight ? 'text-red-600' : 'text-red-400'}`}>
              Once you delete your account, there is no going back. Please be certain.
            </p>
          </div>
        </div>

        {/* Save Button */}
        <div className="flex justify-end">
          <button
            className="flex items-center gap-2 px-6 py-3 bg-[#1337ec] hover:bg-[#0f2bb5] text-white rounded-xl font-semibold text-sm transition-colors"
          >
            <Save className="w-4 h-4" />
            Save Changes
          </button>
        </div>
      </div>
    </div>
  )
}
