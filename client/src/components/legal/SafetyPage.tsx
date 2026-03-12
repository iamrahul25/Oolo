import React from 'react'
import {
  ArrowLeft, Shield, AlertTriangle, Flag, Heart, Users, Lock,
  Eye, PhoneOff, MessageSquareOff, CheckCircle2, XCircle, Baby, Brain
} from 'lucide-react'
import type { LegalPage } from '../../types'

interface SafetyPageProps {
  onBack: () => void
  onNavigateTo: (page: LegalPage) => void
}

const SAFETY_TIPS = [
  {
    icon: Lock,
    title: 'Protect Your Personal Info',
    desc: 'Never share passwords, financial information, home addresses, phone numbers, or government IDs with anyone you meet on Oolo.',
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
  'Friendly conversations and making new connections',
  'Playing in-call games with your match',
  'Sharing interests, hobbies, and experiences',
  'Using the chat feature to communicate',
  'Reporting inappropriate behavior through our tools',
  'Providing feedback to help improve the platform',
]

const PROHIBITED = [
  'Nudity, sexual acts, or sexually explicit content',
  'Harassment, bullying, threats, or hate speech',
  'Sharing or requesting personal contact information aggressively',
  'Impersonating another person or creating fake profiles',
  'Any content involving minors in a sexual context (zero tolerance)',
  'Promoting violence, self-harm, or dangerous activities',
  'Spam, scamming, or commercial solicitation',
  'Recording or screenshotting calls without consent',
]

const HOW_TO_REPORT = [
  { step: '01', title: 'During a Call', desc: 'Tap the flag icon in the call toolbar. A report form will appear with categories to choose from.' },
  { step: '02', title: 'Select a Reason', desc: 'Choose the most relevant reason: harassment, inappropriate content, spam, underage user, or other.' },
  { step: '03', title: 'Submit Report', desc: 'Optionally add a description, then submit. The report is sent to our moderation team immediately.' },
  { step: '04', title: 'We Take Action', desc: 'Our team reviews every report. Violations result in warnings, temporary bans, or permanent removal.' },
]

export default function SafetyPage({ onBack, onNavigateTo }: SafetyPageProps) {
  return (
    <div className="fixed inset-0 bg-[#09090f] text-white z-[200] overflow-y-auto font-['Inter',sans-serif]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 999px; }
        .glass-card {
          background: rgba(255,255,255,0.03);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255,255,255,0.07);
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(20px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .anim-up { animation: slide-up 0.5s ease both; }
      `}</style>

      {/* Header */}
      <div className="sticky top-0 z-10 bg-[#09090f]/90 backdrop-blur-xl border-b border-white/5">
        <div className="max-w-4xl mx-auto px-6 py-4 flex items-center gap-4">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors cursor-pointer group"
          >
            <ArrowLeft size={20} className="group-hover:-translate-x-0.5 transition-transform" />
            <span className="text-sm font-medium">Back</span>
          </button>
          <div className="h-5 w-px bg-white/10" />
          <div className="flex items-center gap-2.5">
            <img src="/images/image3.png" alt="Oolo" className="w-7 h-7 rounded-lg" />
            <span className="font-bold text-white">Oolo</span>
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-6 pt-14 pb-10">
        {/* Hero */}
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Shield size={26} />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">Safety & Community Guidelines</h1>
            <p className="text-gray-500 text-sm mt-0.5">Last updated: March 12, 2026</p>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 mb-10">
          <p className="text-gray-300 leading-relaxed">
            Oolo is built on the idea that connecting with strangers can be fun, safe, and positive. These guidelines exist to make that real. Every member of our community is responsible for maintaining a respectful and welcoming environment.
          </p>
        </div>

        {/* Age notice */}
        <div className="flex items-start gap-4 p-5 rounded-2xl bg-amber-500/10 border border-amber-500/20 mb-10">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center flex-shrink-0">
            <Baby size={20} className="text-amber-400" />
          </div>
          <div>
            <h3 className="font-bold text-amber-300 mb-1">Age Requirement: 18+</h3>
            <p className="text-sm text-amber-200/70 leading-relaxed">
              Oolo is strictly for adults aged 18 and older. If you encounter anyone who appears to be under 18, please report them immediately using the flag icon. We have zero tolerance for the exploitation of minors.
            </p>
          </div>
        </div>

        {/* Safety Tips */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-2">
            <Heart size={16} className="text-emerald-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-emerald-400">Safety Tips</span>
          </div>
          <h2 className="text-2xl font-black mb-6">Stay Safe While Connecting</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {SAFETY_TIPS.map((tip, i) => {
              const Icon = tip.icon
              return (
                <div key={i} className="glass-card rounded-2xl p-6 hover:border-white/15 transition-colors">
                  <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${tip.color} flex items-center justify-center mb-4 shadow-lg`}>
                    <Icon size={20} />
                  </div>
                  <h3 className="font-bold text-sm text-white mb-2">{tip.title}</h3>
                  <p className="text-xs text-gray-400 leading-relaxed">{tip.desc}</p>
                </div>
              )
            })}
          </div>
        </section>

        {/* Community Rules */}
        <section className="mb-12">
          <div className="flex items-center gap-2 mb-2">
            <Users size={16} className="text-indigo-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-indigo-400">Community Rules</span>
          </div>
          <h2 className="text-2xl font-black mb-6">What&apos;s Allowed vs. Prohibited</h2>
          <div className="grid md:grid-cols-2 gap-4">
            {/* Allowed */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <CheckCircle2 size={18} className="text-emerald-400" />
                <h3 className="font-bold text-emerald-300">Allowed</h3>
              </div>
              <ul className="space-y-3">
                {ALLOWED.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-gray-300">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 mt-1.5 flex-shrink-0" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            {/* Prohibited */}
            <div className="glass-card rounded-2xl p-6">
              <div className="flex items-center gap-2 mb-4">
                <XCircle size={18} className="text-red-400" />
                <h3 className="font-bold text-red-300">Prohibited</h3>
              </div>
              <ul className="space-y-3">
                {PROHIBITED.map((item, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-gray-300">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-400 mt-1.5 flex-shrink-0" />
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
            <AlertTriangle size={16} className="text-orange-400" />
            <span className="text-xs font-semibold uppercase tracking-wider text-orange-400">Reporting</span>
          </div>
          <h2 className="text-2xl font-black mb-6">How to Report a Violation</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {HOW_TO_REPORT.map((step, i) => (
              <div key={i} className="glass-card rounded-2xl p-6 relative">
                <span className="text-5xl font-black text-white/[0.03] absolute top-4 right-4 select-none">{step.step}</span>
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center mb-4 text-sm font-bold shadow-lg shadow-orange-500/20">
                  {step.step}
                </div>
                <h3 className="font-bold text-sm text-white mb-1.5">{step.title}</h3>
                <p className="text-xs text-gray-400 leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Enforcement */}
        <section className="mb-12">
          <div className="glass-card rounded-2xl p-7">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-red-500 to-rose-600 flex items-center justify-center shadow-lg">
                <AlertTriangle size={18} />
              </div>
              <h2 className="text-xl font-black">Enforcement & Consequences</h2>
            </div>
            <div className="space-y-3 text-sm text-gray-400">
              <p className="leading-relaxed">
                We take violations of our community guidelines seriously. Depending on the severity and frequency of violations, we may take the following actions:
              </p>
              <div className="grid sm:grid-cols-3 gap-3 mt-4">
                {[
                  { level: 'Warning', desc: 'First-time or minor violations may receive a formal warning and educational notice.', color: 'border-yellow-500/30 bg-yellow-500/5' },
                  { level: 'Temporary Ban', desc: 'Repeated or moderate violations result in a temporary suspension from the platform.', color: 'border-orange-500/30 bg-orange-500/5' },
                  { level: 'Permanent Ban', desc: 'Severe violations — especially CSAM — result in immediate and permanent removal plus law enforcement referral.', color: 'border-red-500/30 bg-red-500/5' },
                ].map((e, i) => (
                  <div key={i} className={`rounded-xl p-4 border ${e.color}`}>
                    <div className="font-bold text-white text-sm mb-1.5">{e.level}</div>
                    <p className="text-xs text-gray-400 leading-relaxed">{e.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Footer nav */}
        <div className="border-t border-white/5 pt-10 pb-6">
          <p className="text-xs text-gray-600 mb-6 text-center">Also read our other policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            {[
              { label: 'Terms of Service', page: 'terms' as LegalPage },
              { label: 'Privacy Policy', page: 'privacy' as LegalPage },
              { label: 'Help Center', page: 'help' as LegalPage },
            ].map((link) => (
              <button
                key={link.page}
                onClick={() => onNavigateTo(link.page)}
                className="text-sm text-gray-500 hover:text-emerald-400 transition-colors cursor-pointer underline-offset-4 hover:underline"
              >
                {link.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-gray-700 text-center mt-8">© {new Date().getFullYear()} Oolo. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
