import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Shield, AlertTriangle, Flag, Heart, Users, Lock,
  Eye, PhoneOff, MessageSquareOff, CheckCircle2, XCircle, Baby, Brain
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const SAFETY_TIPS = [
  {
    icon: Lock,
    title: 'Protect Your Personal Info',
    desc: 'There are no profiles on Oolo, so the only things a stranger learns about you are what you show and say. Never share passwords, money details, your address, phone number or ID.',
    color: 'from-indigo-500 to-blue-500',
  },
  {
    icon: PhoneOff,
    title: 'End Uncomfortable Calls',
    desc: 'If a conversation makes you feel unsafe, uncomfortable, or uneasy — end it immediately. You are never obligated to stay.',
    color: 'from-red-500 to-rose-500',
  },
  {
    icon: Flag,
    title: 'Always Report Violations',
    desc: 'Use the report button whenever you encounter inappropriate behavior. Every report helps protect the entire community.',
    color: 'from-orange-500 to-amber-500',
  },
  {
    icon: Brain,
    title: 'Trust Your Instincts',
    desc: 'If something feels off, it probably is. Your gut feeling is a valid reason to disconnect from any call at any time.',
    color: 'from-violet-500 to-purple-500',
  },
  {
    icon: Eye,
    title: 'Be Aware of Your Surroundings',
    desc: 'Be mindful of what is visible in your background during video calls. Avoid displaying personal identifiers or sensitive information.',
    color: 'from-cyan-500 to-teal-500',
  },
  {
    icon: MessageSquareOff,
    title: 'Don\'t Follow Off-Platform',
    desc: 'Be cautious of users who immediately push to move conversations to other platforms. Take time to gauge trustworthiness.',
    color: 'from-emerald-500 to-green-500',
  },
]

const ALLOWED = [
  'Friendly conversations with whoever you are matched with',
  'Playing in-call games with your match',
  'Sharing interests, hobbies, and experiences',
  'Using the chat feature to communicate',
  'Skipping to the next person whenever you like',
  'Reporting inappropriate behavior through our tools',
]

const PROHIBITED = [
  'Nudity, sexual acts, or sexually explicit content',
  'Harassment, bullying, threats, or hate speech',
  'Sharing or requesting personal contact information aggressively',
  'Impersonating another person or pretending to be someone you are not',
  'Any content involving minors in a sexual context (zero tolerance)',
  'Promoting violence, self-harm, or dangerous activities',
  'Spam, scamming, or commercial solicitation',
  'Recording or screenshotting calls without consent',
]

const HOW_TO_REPORT = [
  { step: '01', title: 'During a Call', desc: 'Open the Peer tab in the side panel and tap the red shield (Report user) button.' },
  { step: '02', title: 'Select a Reason', desc: 'Choose the closest reason — harassment, nudity or sexual content, hate or threats, spam or scam, underage user, or other — and how serious it is.' },
  { step: '03', title: 'Submit Report', desc: "Optionally add details, then submit. The other person's call with you ends straight away." },
  { step: '04', title: 'We Review It', desc: 'Reports are saved for our team to review. No account or profile details are attached — just what you tell us.' },
]

export default function SafetyPage() {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isLight = theme === 'light'
  return (
    <div className={`fixed inset-0 z-[200] overflow-y-auto font-['Inter',sans-serif] ${isLight ? 'bg-gray-50 text-gray-900 page-light' : 'bg-[#09090f] text-white'}`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 999px; }
        .page-light ::-webkit-scrollbar-track { background: #e5e7eb; }
        .page-light ::-webkit-scrollbar-thumb { background: #9ca3af; }
        .glass-card {
          background: rgba(255,255,255,0.03);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255,255,255,0.07);
        }
        .page-light .glass-card {
          background: rgba(255,255,255,0.9);
          border: 1px solid rgba(0,0,0,0.08);
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .anim-up { animation: slide-up 0.5s ease both; }
      `}</style>

      {/* Header */}
      <div className={`sticky top-0 z-10 backdrop-blur-xl border-b ${isLight ? 'bg-gray-50/95 border-gray-200' : 'bg-[#09090f]/90 border-white/5'}`}>
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className={`flex items-center gap-2 transition-colors cursor-pointer group ${isLight ? 'text-gray-500 hover:text-gray-900' : 'text-gray-400 hover:text-white'}`}
          >
            <ArrowLeft size={20} className="group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <div className={`h-5 w-px ${isLight ? 'bg-gray-300' : 'bg-white/10'}`} />
          <div className="flex items-center gap-2.5">
            <img src="/images/logo-icon-removed-bg.webp" alt="Oolo" className="w-7 h-7 rounded-lg object-contain" />
            <span className={`font-bold ${isLight ? 'text-gray-900' : 'text-white'}`}>Oolo</span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 pt-14 pb-10">
        {/* Hero */}
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg shadow-emerald-500/20 text-white">
            <Shield size={26} />
          </div>
          <div>
            <h1 className={`text-3xl md:text-4xl font-black tracking-tight ${isLight ? 'text-gray-900' : ''}`}>Safety & Community Guidelines</h1>
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Last updated: December 5, 2026</p>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 mb-10">
          <p className={`leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
            Oolo is built on the idea that connecting with strangers can be fun, safe, and positive. There are no accounts and no filters — anyone can be matched with anyone — so these guidelines matter for every single call. Everyone is responsible for keeping Oolo respectful and welcoming.
          </p>
        </div>

        {/* Age notice */}
        <div className="flex items-start gap-4 p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-10">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
            <Baby size={20} className="text-amber-500" />
          </div>
          <div>
            <h3 className={`font-bold mb-1 ${isLight ? 'text-amber-700' : 'text-amber-300'}`}>Age Requirement: 18+</h3>
            <p className={`text-sm leading-relaxed ${isLight ? 'text-amber-800/90' : 'text-amber-200/70'}`}>
              Oolo is strictly for adults aged 18 and older. If you encounter anyone who appears to be under 18, please end the call and report them immediately (choose &quot;Underage user&quot;). We have zero tolerance for the exploitation of minors.
            </p>
          </div>
        </div>

        {/* Safety Tips */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-2">
            <Heart size={16} className="text-emerald-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-600">Safety Tips</span>
          </div>
          <h2 className={`text-2xl font-black mb-6 ${isLight ? 'text-gray-900' : ''}`}>Stay Safe While Connecting</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SAFETY_TIPS.map((tip, i) => {
              const Icon = tip.icon
              return (
                <div key={i} className={`glass-card rounded-2xl p-6 transition-colors ${isLight ? 'hover:border-gray-300' : 'hover:border-white/15'}`}>
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tip.color} flex items-center justify-center mb-4 shadow-lg text-white`}>
                    <Icon size={20} />
                  </div>
                  <h3 className={`font-bold text-sm mb-2 ${isLight ? 'text-gray-900' : 'text-white'}`}>{tip.title}</h3>
                  <p className={`text-xs leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>{tip.desc}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Community Rules */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-2">
            <Users size={16} className="text-indigo-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-600">Community Rules</span>
          </div>
          <h2 className={`text-2xl font-black mb-6 ${isLight ? 'text-gray-900' : ''}`}>What&apos;s Allowed vs. Prohibited</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {/* Allowed */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 size={18} className="text-emerald-500" />
                <h3 className={`font-bold ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>Allowed</h3>
              </div>
              <ul className="space-y-3">
                {ALLOWED.map((item, i) => (
                  <li key={i} className={`flex items-start gap-2.5 text-sm ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 mt-1.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Prohibited */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <XCircle size={18} className="text-red-500" />
                <h3 className={`font-bold ${isLight ? 'text-red-600' : 'text-red-300'}`}>Prohibited</h3>
              </div>
              <ul className="space-y-3">
                {PROHIBITED.map((item, i) => (
                  <li key={i} className={`flex items-start gap-2.5 text-sm ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        {/* How to Report */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle size={16} className="text-orange-500" />
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-600">Reporting</span>
          </div>
          <h2 className={`text-2xl font-black mb-6 ${isLight ? 'text-gray-900' : ''}`}>How to Report a Violation</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_TO_REPORT.map((step, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 relative">
                <span className={`text-5xl font-black absolute top-4 right-4 select-none ${isLight ? 'text-gray-200' : 'text-white/[0.03]'}`}>{step.step}</span>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mb-4 text-sm font-bold shadow-lg shadow-orange-500/20 text-white">
                  {step.step}
                </div>
                <h3 className={`font-bold text-sm mb-1.5 ${isLight ? 'text-gray-900' : 'text-white'}`}>{step.title}</h3>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Enforcement */}
        <section className="mb-12">
          <div className="glass-card rounded-2xl p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg text-white">
                <AlertTriangle size={18} />
              </div>
              <h2 className={`text-xl font-black ${isLight ? 'text-gray-900' : ''}`}>Enforcement & Consequences</h2>
            </div>
            <div className={`space-y-3 text-sm ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>
              <p className="leading-relaxed">
                We take violations of these guidelines seriously. Depending on how serious they are, the following can happen:
              </p>
              <div className="grid sm:grid-cols-3 gap-3 mt-4">
                {[
                  { level: 'Call Ended', desc: 'Reporting someone ends their call with you immediately, and anyone can skip to the next person at any time.', color: 'border-yellow-500/30 bg-yellow-500/5' },
                  { level: 'Access Blocked', desc: 'We may block access to Oolo for anyone who repeatedly or seriously breaks these guidelines.', color: 'border-orange-500/30 bg-orange-500/5' },
                  { level: 'Law Enforcement', desc: 'Illegal content — especially anything involving minors — may be reported to the authorities.', color: 'border-red-500/30 bg-red-500/5' },
                ].map((e, i) => (
                  <div key={i} className={`rounded-xl p-4 border ${e.color}`}>
                    <div className={`font-bold text-sm mb-1.5 ${isLight ? 'text-gray-900' : 'text-white'}`}>{e.level}</div>
                    <p className={`text-xs leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>{e.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Footer nav */}
        <div className={`border-t pt-10 pb-6 ${isLight ? 'border-gray-200' : 'border-white/5'}`}>
          <p className={`text-xs mb-6 text-center ${isLight ? 'text-gray-500' : 'text-gray-600'}`}>Also read our other policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to={ROUTES.TERMS} className="text-sm text-gray-500 hover:text-emerald-500 transition-colors underline-offset-4 hover:underline">
              Terms of Service
            </Link>
            <Link to={ROUTES.PRIVACY} className="text-sm text-gray-500 hover:text-emerald-500 transition-colors underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link to={ROUTES.HELP} className="text-sm text-gray-500 hover:text-emerald-500 transition-colors underline-offset-4 hover:underline">
              Help Center
            </Link>
          </div>
          <p className={`text-xs text-center mt-8 ${isLight ? 'text-gray-500' : 'text-gray-700'}`}>© {new Date().getFullYear()} Oolo. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
