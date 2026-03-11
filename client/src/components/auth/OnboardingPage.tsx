import React, { useState } from 'react'
import { Video, Mic, Sparkles, Rocket } from 'lucide-react'
import type { LegalPage } from '../../types'

const INTERESTS = [
  'tech', 'art', 'travel', 'gaming', 'music', 'fitness',
  'coding', 'movies', 'nature', 'photography'
] as const

export interface OnboardingPageProps {
  onComplete: (data?: { interests?: string[] }) => void
  onlineCount: number
  onNavigateTo?: (page: LegalPage) => void
}

export default function OnboardingPage({ onComplete, onlineCount, onNavigateTo }: OnboardingPageProps) {
  const [step, setStep] = useState(1)
  const [selectedInterests, setSelectedInterests] = useState<string[]>([])
  const [cameraAllowed, setCameraAllowed] = useState(false)
  const [micAllowed, setMicAllowed] = useState(false)
  const [ageVerified, setAgeVerified] = useState(false)

  const toggleInterest = (interest: string) => {
    setSelectedInterests((prev) =>
      prev.includes(interest)
        ? prev.filter((i) => i !== interest)
        : [...prev, interest]
    )
  }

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

  const handleContinue = () => {
    if (step === 1) {
      setStep(2)
    } else if (step === 2) {
      if (!cameraAllowed || !micAllowed || !ageVerified) {
        alert('Please complete all requirements to continue.')
        return
      }
      onComplete({ interests: selectedInterests })
    }
  }

  const canContinue =
    step === 1
      ? selectedInterests.length > 0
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
            <div className="space-y-3">
              <div className="flex items-center gap-3 mb-4">
                <Sparkles className="w-6 h-6 text-[#1337ec]" />
                <h2 className="text-xl font-bold text-gray-900">What are you into?</h2>
              </div>

              <div className="flex flex-wrap gap-2.5 md:gap-3">
                {INTERESTS.map((interest) => (
                  <button
                    key={interest}
                    onClick={() => toggleInterest(interest)}
                    className={`px-3.5 py-1.75 md:px-5 md:py-2.5 rounded-full text-xs md:text-sm font-medium transition-all cursor-pointer ${
                      selectedInterests.includes(interest)
                        ? 'bg-[#1337ec] text-white shadow-lg'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    #{interest}
                  </button>
                ))}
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

          <div className="mt-5 flex gap-2.5">
            {step === 2 && (
              <button
                onClick={() => setStep(1)}
                className="flex-1 py-2.5 md:py-3 px-3 md:px-5 border-2 border-gray-300 text-sm md:text-base text-gray-700 font-semibold rounded-2xl hover:bg-gray-50 transition-all cursor-pointer"
              >
                Back
              </button>
            )}
            <button
              onClick={handleContinue}
              disabled={!canContinue}
              className={`flex-1 py-2.5 md:py-3 px-3 md:px-5 text-sm md:text-base font-semibold rounded-2xl transition-all flex items-center justify-center gap-2 ${
                canContinue
                  ? 'bg-[#1337ec] text-white hover:bg-[#0f2ba7] shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 cursor-pointer'
                  : 'bg-gray-300 text-gray-500 cursor-not-allowed'
              }`}
            >
              {step === 1 ? (
                'Continue'
              ) : (
                <>
                  <span className="md:hidden">Start</span>
                  <span className="hidden md:inline">Start Connecting</span>
                </>
              )}
              {step === 2 && <Rocket className="w-5 h-5" />}
            </button>
          </div>

          <p className="mt-4 text-xs text-center text-gray-500">
            By clicking &quot;Start Connecting&quot;, you agree to our{' '}
            <button type="button" onClick={() => onNavigateTo?.('terms')} className="text-[#1337ec] hover:underline cursor-pointer">Terms of Service</button> and{' '}
            <button type="button" onClick={() => onNavigateTo?.('safety')} className="text-[#1337ec] hover:underline cursor-pointer">Community Guidelines</button>.
          </p>
        </div>

        <div className="mt-6 flex justify-center gap-6 text-gray-600 text-xs md:text-sm">
          <div className="text-center">
            <div className="font-bold text-lg">{(onlineCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Online Now</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">--</div>
            <div className="opacity-80">Waiting in Lobby</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">--</div>
            <div className="opacity-80">Countries</div>
          </div>
        </div>
      </div>
    </div>
  )
}
