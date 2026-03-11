import React from 'react'
import { Shield } from 'lucide-react'
import GlobalHeader from '../GlobalHeader'
import type { LegalPage } from '../../types'

export interface SignInPageProps {
  onSignIn: () => void
  onContinueAsGuest: () => void
  onlineCount: number
  queueCount: number
  onNavigateTo?: (page: LegalPage) => void
}

export default function SignInPage({ onSignIn, onContinueAsGuest, onlineCount, queueCount, onNavigateTo }: SignInPageProps) {
  const handleGoogleSignIn = () => {
    onSignIn()
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#f4f4f8]">
      <GlobalHeader onNavigateTo={onNavigateTo} />
      <div className="flex-1 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex justify-center mb-8">
          <div className="w-[4.75rem] h-[4.75rem] bg-white rounded-2xl flex items-center justify-center p-2 shadow-2xl overflow-hidden">
            <img src="/images/image3.png" alt="Oolo" className="w-full h-full object-contain" />
          </div>
        </div>

        <div className="bg-white rounded-3xl p-10 shadow-2xl text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-3">
            Welcome to Oolo
          </h1>
          <p className="text-gray-600 mb-8 leading-relaxed">
            Join the world&apos;s most secure and premium community for spontaneous human connections.
          </p>

          <button
            onClick={handleGoogleSignIn}
            className="w-full bg-[#1337ec] text-white font-semibold py-4 px-6 rounded-2xl hover:bg-[#0f2ba7] transition-all shadow-lg hover:shadow-xl hover:-translate-y-0.5 active:translate-y-0 mb-3 flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg className="w-6 h-6" viewBox="0 0 24 24">
              <path
                fill="currentColor"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="currentColor"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="currentColor"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="currentColor"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Sign in with Google
          </button>

          <button
            type="button"
            onClick={onContinueAsGuest}
            className="w-full border border-gray-200 text-gray-800 font-semibold py-3 px-6 rounded-2xl hover:bg-gray-50 transition-all mb-5 cursor-pointer"
          >
            Continue as guest
          </button>

          <div className="flex items-center justify-center gap-2 text-sm text-gray-500">
            <Shield className="w-4 h-4 text-green-600" />
            <span>High-trust, encrypted connections</span>
          </div>

          <p className="mt-6 text-xs text-gray-400 leading-relaxed">
            By continuing, you agree to our{' '}
            <button
              type="button"
              onClick={() => onNavigateTo?.('terms')}
              className="text-[#1337ec] hover:underline font-medium cursor-pointer"
            >
              Terms of Service
            </button>
            {' '}and{' '}
            <button
              type="button"
              onClick={() => onNavigateTo?.('privacy')}
              className="text-[#1337ec] hover:underline font-medium cursor-pointer"
            >
              Privacy Policy.
            </button>
          </p>
        </div>

        <div className="mt-8 flex justify-center gap-6 text-gray-600 text-sm">
          <div className="text-center">
            <div className="font-bold text-lg">{(onlineCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Online Now</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">{(queueCount || 0).toLocaleString()}</div>
            <div className="opacity-80">Waiting in Lobby</div>
          </div>
          <div className="text-center">
            <div className="font-bold text-lg">--</div>
            <div className="opacity-80">Countries</div>
          </div>
        </div>
      </div>
      </div>
    </div>
  )
}
