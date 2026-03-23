import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, Lock, ChevronDown, ChevronUp, Eye, Database, Share2, Shield, Bell, Globe, Trash2, Mail } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const HIGHLIGHTS = [
  { icon: Database, title: 'Minimal Data', desc: 'We collect only what\'s necessary to operate the service.', color: 'from-violet-500 to-purple-500' },
  { icon: Share2, title: 'No Data Selling', desc: 'We never sell your personal data to advertisers or third parties.', color: 'from-indigo-500 to-blue-500' },
  { icon: Shield, title: 'Encrypted', desc: 'All connections are end-to-end encrypted via WebRTC.', color: 'from-emerald-500 to-green-500' },
  { icon: Trash2, title: 'Right to Delete', desc: 'You can request full deletion of your data at any time.', color: 'from-orange-500 to-amber-500' },
]

const SECTIONS = [
  {
    icon: Eye,
    title: 'Information We Collect',
    color: 'text-violet-400',
    items: [
      { label: 'Account Information', text: 'When you sign in with Google, we receive your name, email address, and profile picture from your Google account. This information is used to create and maintain your Oolo account.' },
      { label: 'Usage Data', text: 'We collect information about how you interact with the Service, including session duration, features used, games played, and connection quality metrics. This data helps us improve the platform.' },
      { label: 'Technical Data', text: 'We automatically collect certain technical information, including your IP address, browser type, device type, operating system, and approximate geographic location (country/region level). This is used for security, analytics, and service optimization.' },
      { label: 'Communications', text: 'Chat messages and in-call interactions are transmitted in real-time via WebRTC and are not stored on our servers after a session ends. We do not record video or audio calls.' },
      { label: 'Push Notification Tokens', text: 'If you opt in to push notifications, we store a device push subscription token to deliver notifications. You can revoke this at any time in your browser or OS settings.' },
    ],
  },
  {
    icon: Database,
    title: 'How We Use Your Information',
    color: 'text-indigo-400',
    items: [
      { label: 'Service Delivery', text: 'To provide, maintain, and improve the Oolo platform, including user matching, in-call features, and games.' },
      { label: 'Safety & Moderation', text: 'To detect and prevent fraud, abuse, harassment, and violations of our Terms of Service. This includes automated systems and, where necessary, human review of reported content.' },
      { label: 'Communication', text: 'To send important service updates, security alerts, and, where you have opted in, marketing communications. You may unsubscribe from marketing emails at any time.' },
      { label: 'Analytics & Research', text: 'To understand how users interact with the Service and to conduct research that helps us build better products. We use aggregated and anonymized data where possible.' },
      { label: 'Legal Compliance', text: 'To comply with applicable laws, respond to legal process, and enforce our terms and policies.' },
    ],
  },
  {
    icon: Share2,
    title: 'Information Sharing',
    color: 'text-blue-400',
    items: [
      { label: 'Service Providers', text: 'We share data with trusted third-party providers who help us operate the Service, such as cloud hosting (e.g., AWS, Google Cloud), analytics providers, and payment processors. These providers are contractually obligated to protect your data.' },
      { label: 'Legal Requirements', text: 'We may disclose your information if required to do so by law or in response to valid requests by public authorities (e.g., a court or government agency), particularly for child safety matters.' },
      { label: 'Business Transfers', text: 'If Oolo is involved in a merger, acquisition, or asset sale, your personal data may be transferred. We will provide notice before your data is subject to a different privacy policy.' },
      { label: 'No Advertising Sales', text: 'We do not sell, rent, or trade your personal information to third parties for their advertising or marketing purposes.' },
    ],
  },
  {
    icon: Shield,
    title: 'Data Security',
    color: 'text-emerald-400',
    items: [
      { label: 'Encryption in Transit', text: 'All data transmitted between your device and our servers is encrypted using TLS 1.3. Video and audio are transmitted peer-to-peer via WebRTC with DTLS/SRTP encryption.' },
      { label: 'Access Controls', text: 'Access to user data is restricted to authorized personnel on a need-to-know basis. We conduct regular access reviews and implement least-privilege principles.' },
      { label: 'Security Monitoring', text: 'We employ continuous security monitoring, vulnerability scanning, and penetration testing to identify and remediate potential threats.' },
      { label: 'Breach Notification', text: 'In the event of a data breach that may affect your rights and freedoms, we will notify affected users and relevant authorities within the timeframes required by applicable law.' },
    ],
  },
  {
    icon: Globe,
    title: 'Cookies & Tracking',
    color: 'text-cyan-400',
    items: [
      { label: 'Essential Cookies', text: 'We use essential cookies to maintain your session, remember authentication state, and ensure the Service functions correctly. These cannot be disabled without breaking core functionality.' },
      { label: 'Analytics Cookies', text: 'With your consent, we use analytics cookies to understand how users navigate the platform. You can opt out of analytics tracking in your browser settings.' },
      { label: 'No Third-Party Ad Tracking', text: 'We do not use third-party advertising cookies or cross-site tracking technologies. Your browsing behavior on Oolo is not shared with ad networks.' },
    ],
  },
  {
    icon: Bell,
    title: 'Your Rights & Choices',
    color: 'text-pink-400',
    items: [
      { label: 'Access & Portability', text: 'You have the right to request a copy of the personal data we hold about you in a portable format. Contact us at privacy@oolo.app to make such a request.' },
      { label: 'Correction', text: 'You may update your account information directly in the app settings. If you cannot update certain data yourself, contact us and we will assist.' },
      { label: 'Deletion', text: 'You may request deletion of your account and all associated personal data. We will process deletion requests within 30 days. Note that some data may be retained for legal or safety purposes.' },
      { label: 'Objection & Restriction', text: 'Where we process your data based on legitimate interests, you may object to such processing. You may also request that we restrict processing while a dispute is resolved.' },
      { label: 'Withdraw Consent', text: 'Where processing is based on your consent (e.g., marketing emails, push notifications), you may withdraw consent at any time without affecting the lawfulness of prior processing.' },
    ],
  },
  {
    icon: Trash2,
    title: "Children's Privacy",
    color: 'text-red-400',
    items: [
      { label: 'Age Restriction', text: 'Oolo is intended exclusively for users aged 18 and older. We do not knowingly collect personal data from individuals under 18. If you believe we have inadvertently collected data from a minor, please contact us immediately at privacy@oolo.app and we will take prompt action to delete such data.' },
    ],
  },
  {
    icon: Mail,
    title: 'Contact & Changes',
    color: 'text-gray-400',
    items: [
      { label: 'Privacy Questions', text: 'For questions, concerns, or requests related to this Privacy Policy or your personal data, contact our Data Protection team at privacy@oolo.app. EU residents may also contact our designated EU representative.' },
      { label: 'Policy Updates', text: 'We may update this Privacy Policy periodically. We will notify you of material changes by updating the "Last Updated" date and, for significant changes, via email or in-app notification. Continued use after changes constitutes acceptance.' },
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
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Last updated: March 12, 2026</p>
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
