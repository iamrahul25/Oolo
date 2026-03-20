import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import { Video, Mic, Rocket, Users, Globe, CheckCircle, XCircle, Loader2 } from 'lucide-react'
import { useApp } from '../../context/AppContext'
import { saveOnboardingData, updateStoredUser } from '../../lib/authApi'
import { ROUTES } from '../../routes'


const GENDERS = [
  { value: 'male', label: 'Male', emoji: '👨' },
  { value: 'female', label: 'Female', emoji: '👩' },
  { value: 'nonbinary', label: 'Non-binary', emoji: '🧑' },
  { value: 'prefer_not', label: 'Prefer not to say', emoji: '🤐' },
] as const

const COUNTRIES = [
  'Afghanistan', 'Albania', 'Algeria', 'Argentina', 'Australia', 'Austria',
  'Bangladesh', 'Belgium', 'Brazil', 'Canada', 'Chile', 'China', 'Colombia',
  'Croatia', 'Czech Republic', 'Denmark', 'Egypt', 'Ethiopia', 'Finland',
  'France', 'Germany', 'Ghana', 'Greece', 'Hungary', 'India', 'Indonesia',
  'Iran', 'Iraq', 'Ireland', 'Israel', 'Italy', 'Japan', 'Jordan', 'Kenya',
  'Malaysia', 'Mexico', 'Morocco', 'Netherlands', 'New Zealand', 'Nigeria',
  'Norway', 'Pakistan', 'Peru', 'Philippines', 'Poland', 'Portugal',
  'Romania', 'Russia', 'Saudi Arabia', 'South Africa', 'South Korea', 'Spain',
  'Sri Lanka', 'Sweden', 'Switzerland', 'Tanzania', 'Thailand', 'Turkey',
  'Uganda', 'Ukraine', 'United Arab Emirates', 'United Kingdom',
  'United States', 'Venezuela', 'Vietnam', 'Zimbabwe',
] as const

export default function OnboardingPage() {
  const { handleOnboardingComplete, onlineCount, queueCount, countryCount } = useApp()
  const [step, setStep] = useState(1)
  const [selectedGender, setSelectedGender] = useState<string>('')
  const [selectedCountry, setSelectedCountry] = useState<string>('')
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [micAllowed, setMicAllowed] = useState(false)
  const [ageVerified, setAgeVerified] = useState(false)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'success' | 'error'>('idle')
  const [saveError, setSaveError] = useState<string>('')

  const handleAllowCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true })
      stream.getTracks().forEach((track) => track.stop())
      setCameraAllowed(true)
    } catch (_err) {
      alert('Camera permission denied. Please enable camera access.')
    }
  }

  const handleAllowMic = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      stream.getTracks().forEach((track) => track.stop())
      setMicAllowed(true)
    } catch (_err) {
      alert('Microphone permission denied. Please enable microphone access.')
    }
  }

  const handleContinue = async () => {
    if (step === 1) {
      setStep(2)
      return
    }
    if (!cameraAllowed || !micAllowed || !ageVerified) {
      alert('Please complete all requirements to continue.')
      return
    }

    setSaveStatus('saving')
    setSaveError('')
    try {
      await saveOnboardingData(selectedGender, selectedCountry)
      updateStoredUser({ country: selectedCountry, gender: selectedGender })
      setSaveStatus('success')
      setTimeout(() => {
        handleOnboardingComplete({ gender: selectedGender, country: selectedCountry })
      }, 1500)
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed to save profile'
      setSaveError(msg)
      setSaveStatus('error')
      updateStoredUser({ country: selectedCountry, gender: selectedGender })
      // Still proceed after a short delay even if save failed
      setTimeout(() => {
        handleOnboardingComplete({ gender: selectedGender, country: selectedCountry })
      }, 3000)
    }
  }

  const canContinue =
    step === 1
      ? selectedGender !== '' && selectedCountry !== ''
      : cameraAllowed && micAllowed && ageVerified

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f4f4f8] p-4">
      <div className="w-full max-w-xl md:max-w-2xl">
        <div className="bg-white rounded-3xl p-6 md:p-8 shadow-2xl">
          <div className="text-center mb-5">
            <h1 className="text-xl md:text-3xl font-bold text-gray-900 mb-1.5 md:mb-2">
              Setup your profile
            </h1>
            <p className="text-gray-600 text-sm md:text-base">
              Complete these steps to join the community
            </p>
            <div className="mt-3 inline-block bg-gray-100 text-gray-700 px-3 py-1.5 rounded-full text-[11px] md:text-sm font-medium">
              Step {step}/2
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-6">
              {/* Gender */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Users className="w-6 h-6 text-[#1337ec]" />
                  <h2 className="text-xl font-bold text-gray-900">What&apos;s your gender?</h2>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  {GENDERS.map(({ value, label, emoji }) => (
                    <button
                      key={value}
                      onClick={() => setSelectedGender(value)}
                      className={`flex items-center gap-3 px-4 py-3 rounded-2xl border-2 text-left transition-all cursor-pointer ${
                        selectedGender === value
                          ? 'border-[#1337ec] bg-[#1337ec]/5 shadow-md'
                          : 'border-gray-200 bg-gray-50 hover:border-gray-300 hover:bg-gray-100'
                      }`}
                    >
                      <span className="text-xl">{emoji}</span>
                      <span className={`text-sm font-semibold ${selectedGender === value ? 'text-[#1337ec]' : 'text-gray-700'}`}>
                        {label}
                      </span>
                      {selectedGender === value && (
                        <span className="ml-auto text-[#1337ec] text-xs font-bold">✓</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Country */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <Globe className="w-6 h-6 text-[#1337ec]" />
                  <h2 className="text-xl font-bold text-gray-900">Where are you from?</h2>
                </div>
                <div className="relative">
                  <select
                    value={selectedCountry}
                    onChange={(e) => setSelectedCountry(e.target.value)}
                    className={`w-full px-4 py-3 pr-10 rounded-2xl border-2 text-sm md:text-base font-medium appearance-none bg-gray-50 transition-all focus:outline-none cursor-pointer ${
                      selectedCountry
                        ? 'border-[#1337ec] text-gray-900'
                        : 'border-gray-200 text-gray-400'
                    }`}
                  >
                    <option value="" disabled>Select your country...</option>
                    {COUNTRIES.map((country) => (
                      <option key={country} value={country}>{country}</option>
                    ))}
                  </select>
                  <div className="pointer-events-none absolute inset-y-0 right-3 flex items-center">
                    <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div
                className={`border rounded-2xl p-3 md:p-4 transition-all ${
                  cameraAllowed
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="w-9 h-9 md:w-11 md:h-11 bg-white rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Video className={`w-4 h-4 md:w-5 md:h-5 ${cameraAllowed ? 'text-green-600' : 'text-gray-600'}`} />
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base md:text-lg font-bold text-gray-900 mb-0.5">Camera</h3>
                      <p className="text-xs md:text-sm text-gray-600">Required for video chat</p>
                    </div>
                    <div className="ml-3 sm:ml-4 flex-shrink-0">
                      {!cameraAllowed && (
                        <button
                          onClick={handleAllowCamera}
                          className="bg-[#1337ec] text-white px-4 py-1.5 rounded-lg text-xs md:text-sm font-medium hover:bg-[#0f2ba7] transition-all cursor-pointer"
                        >
                          ALLOW
                        </button>
                      )}
                      {cameraAllowed && (
                        <div className="text-green-600 font-medium text-xs md:text-sm">✓ Allowed</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div
                className={`border rounded-2xl p-3 md:p-4 transition-all ${
                  micAllowed
                    ? 'border-green-500 bg-green-50'
                    : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-3 sm:gap-4">
                  <div className="w-9 h-9 md:w-11 md:h-11 bg-white rounded-xl flex items-center justify-center flex-shrink-0 shadow-sm">
                    <Mic className={`w-4 h-4 md:w-5 md:h-5 ${micAllowed ? 'text-green-600' : 'text-gray-600'}`} />
                  </div>
                  <div className="flex-1 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="text-base md:text-lg font-bold text-gray-900 mb-0.5">Microphone</h3>
                      <p className="text-xs md:text-sm text-gray-600">Required for audio</p>
                    </div>
                    <div className="ml-3 sm:ml-4 flex-shrink-0">
                      {!micAllowed && (
                        <button
                          onClick={handleAllowMic}
                          className="bg-[#1337ec] text-white px-4 py-1.5 rounded-lg text-xs md:text-sm font-medium hover:bg-[#0f2ba7] transition-all cursor-pointer"
                        >
                          ALLOW
                        </button>
                      )}
                      {micAllowed && (
                        <div className="text-green-600 font-medium text-xs md:text-sm">✓ Allowed</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ageVerified}
                  onChange={(e) => setAgeVerified(e.target.checked)}
                  className="w-5 h-5 mt-0.5 rounded border-gray-300 text-[#1337ec] focus:ring-[#1337ec]"
                />
                <div className="flex-1">
                  <span className="font-semibold text-sm md:text-base text-gray-900">
                    Age Verification
                  </span>
                  <p className="text-xs md:text-sm text-gray-600">
                    I confirm that I am 18 years of age or older.
                  </p>
                </div>
              </label>
            </div>
          )}

          {/* Save status toast */}
          {saveStatus === 'saving' && (
            <div className="mt-4 flex items-center gap-2.5 px-4 py-3 bg-blue-50 border border-blue-200 rounded-2xl text-blue-700 text-sm font-medium">
              <Loader2 className="w-4 h-4 animate-spin flex-shrink-0" />
              <span>Saving your profile…</span>
            </div>
          )}
          {saveStatus === 'success' && (
            <div className="mt-4 flex items-center gap-2.5 px-4 py-3 bg-green-50 border border-green-200 rounded-2xl text-green-700 text-sm font-medium">
              <CheckCircle className="w-4 h-4 flex-shrink-0" />
              <span>Profile saved successfully! Taking you in…</span>
            </div>
          )}
          {saveStatus === 'error' && (
            <div className="mt-4 flex items-center gap-2.5 px-4 py-3 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-sm font-medium">
              <XCircle className="w-4 h-4 flex-shrink-0" />
              <span>{saveError || 'Could not save profile — continuing anyway…'}</span>
            </div>
          )}

          <div className="mt-5 flex gap-2.5">
            {step === 2 && saveStatus === 'idle' && (
              <button
                onClick={() => setStep(1)}
                className="flex-1 py-2.5 md:py-3 px-3 md:px-5 border-2 border-gray-300 text-sm md:text-base text-gray-700 font-semibold rounded-2xl hover:bg-gray-50 transition-all cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              onClick={handleContinue}
              disabled={!canContinue || saveStatus === 'saving' || saveStatus === 'success'}
              className={`flex-1 py-2.5 md:py-3 px-3 md:px-5 text-sm md:text-base font-semibold rounded-2xl transition-all flex items-center justify-center gap-2 ${
                canContinue && saveStatus === 'idle'
                  ? 'bg-[#1337ec] text-white hover:bg-[#0f2ba7] shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 cursor-pointer'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              {step === 1 ? (
                'Continue'
              ) : saveStatus === 'saving' ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Saving…</span>
                </>
              ) : (
                <>
                  <span className="md:hidden">Start</span>
                  <span className="hidden md:inline">Start Connecting</span>
                </>
              )}
              {step === 2 && saveStatus === 'idle' && <Rocket className="w-5 h-5" />}
            </button>
          </div>

          <p className="mt-4 text-xs text-center text-gray-500">
            By clicking &quot;Start Connecting&quot;, you agree to our{' '}
            <Link to={ROUTES.TERMS} className="text-[#1337ec] hover:underline">Terms of Service</Link> and{' '}
            <Link to={ROUTES.SAFETY} className="text-[#1337ec] hover:underline">Community Guidelines</Link>.
          </p>
        </div>

        <div className="mt-6 flex justify-center gap-6 text-gray-600 text-xs md:text-sm">
          <div className="text-center">
            <div className="font-bold text-lg">{(onlineCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Online Now</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">{(queueCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Waiting in Lobby</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">{(countryCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Countries</div>
          </div>
        </div>
      </div>
    </div>
  )
}
