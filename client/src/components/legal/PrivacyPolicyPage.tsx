import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Lock, ChevronDown, ChevronUp, Eye, Database, Share2, Shield, Bell, Globe, Trash2, Mail } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const HIGHLIGHTS = [
  { icon: Database, title: 'No Accounts', desc: 'No sign-in, no email, no profile. We don\'t ask for your gender or country.', color: 'from-violet-500 to-purple-500' },
  { icon: Share2, title: 'No Data Selling', desc: 'We never sell your data to advertisers or third parties.', color: 'from-indigo-500 to-blue-500' },
  { icon: Shield, title: 'Peer-to-Peer', desc: 'Video, audio and chat go directly between you and your match, encrypted by WebRTC.', color: 'from-emerald-500 to-green-500' },
  { icon: Trash2, title: 'Nothing Recorded', desc: 'We don\'t record or store your calls or chat messages.', color: 'from-orange-500 to-amber-500' },
]

const SECTIONS = [
  {
    icon: Eye,
    title: 'Information We Handle',
    color: 'text-violet-400',
    items: [
      { label: 'No Account Data', text: 'Oolo has no sign-in and no user accounts. We don\'t collect your name, email address, profile picture, gender or country, and we don\'t keep a user profile about you.' },
      { label: 'Nickname', text: 'You can choose an optional nickname. It is sent to the person you are connected with so they can see it, and it is saved only in your own browser so it\'s filled in next time. We don\'t store it on our servers.' },
      { label: 'Connection Data', text: 'To connect you with someone, our server gives your browser a random session id that lasts only while the page is open. Like any website, our servers also see technical details such as your IP address and browser type; these may appear briefly in server logs used to keep the service running and secure.' },
      { label: 'Calls & Chat', text: 'Video, audio, chat messages and games are sent directly between you and the other person (peer-to-peer) using WebRTC. We do not record or store them.' },
      { label: 'Reports', text: 'If you report someone, we store the reason, the severity you chose and any details you typed, with the time of the report. No account or profile information is attached.' },
      { label: 'Push Notifications', text: 'If you turn on notifications, your browser gives us a push subscription so we can notify you when someone is waiting. It is kept only while you are connected, and you can turn it off at any time.' },
    ],
  },
  {
    icon: Database,
    title: 'How We Use It',
    color: 'text-indigo-400',
    items: [
      { label: 'Connecting People', text: 'To match you with the next person who is waiting and pass connection details between your two browsers.' },
      { label: 'Safety', text: 'To review reports and keep Oolo safe, and to stop abuse of the service.' },
      { label: 'Improving Oolo', text: 'To understand, in aggregate, how the site is used (for example which pages are visited) so we can make it better.' },
      { label: 'Legal Compliance', text: 'To comply with the law and respond to valid legal requests.' },
    ],
  },
  {
    icon: Share2,
    title: 'Who Can See What',
    color: 'text-blue-400',
    items: [
      { label: 'The Person You Talk To', text: 'Your match sees your video, hears your audio and reads your messages and nickname. Because calls are peer-to-peer, their browser also connects directly to yours, which can reveal your IP address to them. Never share personal details you wouldn\'t want a stranger to have.' },
      { label: 'Service Providers', text: 'We use hosting providers to run our servers, and analytics providers to measure site usage. They only process data to provide those services to us.' },
      { label: 'Legal Requirements', text: 'We may disclose information if the law requires it, particularly in matters involving child safety.' },
      { label: 'No Advertising Sales', text: 'We do not sell, rent or trade your information to anyone for advertising or marketing.' },
    ],
  },
  {
    icon: Shield,
    title: 'Security',
    color: 'text-emerald-400',
    items: [
      { label: 'Encryption', text: 'Traffic to our servers uses HTTPS/WSS. Video, audio and chat between you and your match are encrypted by WebRTC (DTLS/SRTP).' },
      { label: 'Less Data, Less Risk', text: 'Because there are no accounts, we hold very little about anyone — the best protection is not having the data in the first place.' },
    ],
  },
  {
    icon: Globe,
    title: 'Cookies & Local Storage',
    color: 'text-cyan-400',
    items: [
      { label: 'Your Browser', text: 'We use your browser\'s local storage to remember things like your theme, call settings and optional nickname. This stays on your device; clearing your browser data removes it.' },
      { label: 'Analytics', text: 'On the live site we use analytics tools that may set cookies to count visits and page views. You can block these with your browser\'s privacy settings or an ad/tracker blocker.' },
      { label: 'No Ad Tracking', text: 'We don\'t use advertising cookies or share your browsing on Oolo with ad networks.' },
    ],
  },
  {
    icon: Bell,
    title: 'Your Choices',
    color: 'text-pink-400',
    items: [
      { label: 'Stay Anonymous', text: 'You don\'t have to give a nickname — leave it empty and you\'ll show up as "Guest".' },
      { label: 'Leave Any Time', text: 'Close the page and your session ends. There is no account to delete.' },
      { label: 'Notifications', text: 'You can turn notifications on or off from the call screen or in your browser settings at any time.' },
      { label: 'Questions or Requests', text: 'If you have a question about your data, email privacy@oolo.app.' },
    ],
  },
  {
    icon: Trash2,
    title: "Children's Privacy",
    color: 'text-red-400',
    items: [
      { label: 'Age Restriction', text: 'Oolo is only for people aged 18 and older. We do not knowingly allow anyone under 18 to use it. If you believe a minor is using Oolo, contact privacy@oolo.app.' },
    ],
  },
  {
    icon: Mail,
    title: 'Contact & Changes',
    color: 'text-gray-400',
    items: [
      { label: 'Privacy Questions', text: 'For questions about this Privacy Policy, email privacy@oolo.app.' },
      { label: 'Policy Updates', text: 'We may update this Privacy Policy from time to time. When we do, we\'ll change the "Last updated" date on this page. Continuing to use Oolo after a change means you accept the updated policy.' },
    ],
  },
]

const SECTION_COLORS_LIGHT: Record<string, string> = {
  'text-violet-400': 'text-violet-600',
  'text-indigo-400': 'text-indigo-600',
  'text-blue-400': 'text-blue-600',
  'text-emerald-400': 'text-emerald-600',
  'text-cyan-400': 'text-cyan-600',
  'text-pink-400': 'text-pink-600',
  'text-red-400': 'text-red-600',
  'text-gray-400': 'text-gray-600',
}

function SectionCard({ section, isLight }: { section: typeof SECTIONS[0]; isLight: boolean }) {
  const [open, setOpen] = useState(true)
  const Icon = section.icon
  const iconColor = isLight ? (SECTION_COLORS_LIGHT[section.color] ?? section.color) : section.color
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between px-6 py-5 text-left transition-colors cursor-pointer ${isLight ? 'hover:bg-gray-50' : 'hover:bg-white/3'}`}
      >
        <div className="flex items-center gap-3">
          <Icon size={18} className={iconColor} />
          <h2 className={`font-bold ${isLight ? 'text-gray-900' : 'text-white'}`}>{section.title}</h2>
        </div>
        {open ? <ChevronUp size={16} className={isLight ? 'text-gray-400' : 'text-gray-500'} /> : <ChevronDown size={16} className={isLight ? 'text-gray-400' : 'text-gray-500'} />}
      </button>

      {open && (
        <div className={`px-6 pb-6 space-y-4 border-t pt-4 ${isLight ? 'border-gray-100' : 'border-white/5'}`}>
          {section.items.map((item, i) => (
            <div key={i} className="pt-4">
              <h3 className={`text-sm font-semibold mb-1.5 ${isLight ? 'text-gray-800' : 'text-gray-200'}`}>{item.label}</h3>
              <p className={`text-sm leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PrivacyPolicyPage() {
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
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20 text-white">
            <Lock size={26} />
          </div>
          <div>
            <h1 className={`text-3xl md:text-4xl font-black tracking-tight ${isLight ? 'text-gray-900' : ''}`}>Privacy Policy</h1>
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Last updated: December 5, 2026</p>
          </div>
        </div>

        {/* Intro */}
        <div className="glass-card rounded-2xl p-6 mb-8">
          <p className={`leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
            At Oolo, your privacy is a core principle — not an afterthought. This policy explains what data we collect, how we use it, and the choices you have. We&apos;ve written it in plain language so it&apos;s actually useful to you.
          </p>
        </div>

        {/* Highlights grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {HIGHLIGHTS.map((h, i) => {
            const Icon = h.icon
            return (
              <div key={i} className="glass-card rounded-2xl p-5">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${h.color} flex items-center justify-center mb-3 shadow-lg text-white`}>
                  <Icon size={18} />
                </div>
                <h3 className={`font-bold text-sm mb-1 ${isLight ? 'text-gray-900' : 'text-white'}`}>{h.title}</h3>
                <p className={`text-xs leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-500'}`}>{h.desc}</p>
              </div>
            )
          })}
        </div>

        {/* Sections */}
        <div className="space-y-4 mb-14">
          {SECTIONS.map((s, i) => (
            <SectionCard key={i} section={s} isLight={isLight} />
          ))}
        </div>

        {/* Footer nav */}
        <div className={`border-t pt-10 pb-6 ${isLight ? 'border-gray-200' : 'border-white/5'}`}>
          <p className={`text-xs mb-6 text-center ${isLight ? 'text-gray-500' : 'text-gray-600'}`}>Also read our other policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to={ROUTES.TERMS} className="text-sm text-gray-500 hover:text-violet-500 transition-colors underline-offset-4 hover:underline">
              Terms of Service
            </Link>
            <Link to={ROUTES.SAFETY} className="text-sm text-gray-500 hover:text-violet-500 transition-colors underline-offset-4 hover:underline">
              Safety & Guidelines
            </Link>
            <Link to={ROUTES.HELP} className="text-sm text-gray-500 hover:text-violet-500 transition-colors underline-offset-4 hover:underline">
              Help Center
            </Link>
          </div>
          <p className={`text-xs text-center mt-8 ${isLight ? 'text-gray-500' : 'text-gray-700'}`}>© {new Date().getFullYear()} Oolo. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
