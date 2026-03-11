import React, { useState } from 'react'
import { ArrowLeft, Lock, ChevronDown, ChevronUp, Eye, Database, Share2, Shield, Bell, Globe, Trash2, Mail } from 'lucide-react'
import type { LegalPage } from '../../types'

interface PrivacyPolicyPageProps {
  onBack: () => void
  onNavigateTo: (page: LegalPage) => void
}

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

function SectionCard({ section }: { section: typeof SECTIONS[0] }) {
  const [open, setOpen] = useState(true)
  const Icon = section.icon
  return (
    <div className="glass-card rounded-2xl overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between px-6 py-5 text-left hover:bg-white/3 transition-colors cursor-pointer"
      >
        <div className="flex items-center gap-3">
          <Icon size={18} className={section.color} />
          <h2 className="font-bold text-white">{section.title}</h2>
        </div>
        {open ? <ChevronUp size={16} className="text-gray-500" /> : <ChevronDown size={16} className="text-gray-500" />}
      </button>

      {open && (
        <div className="px-6 pb-6 space-y-4 border-t border-white/5">
          {section.items.map((item, i) => (
            <div key={i} className="pt-4">
              <h3 className="text-sm font-semibold text-gray-200 mb-1.5">{item.label}</h3>
              <p className="text-sm text-gray-400 leading-relaxed">{item.text}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

export default function PrivacyPolicyPage({ onBack, onNavigateTo }: PrivacyPolicyPageProps) {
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
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 flex items-center justify-center shadow-lg shadow-violet-500/20">
            <Lock size={26} />
          </div>
          <div>
            <h1 className="text-3xl md:text-4xl font-black tracking-tight">Privacy Policy</h1>
            <p className="text-gray-500 text-sm mt-0.5">Last updated: March 12, 2026</p>
          </div>
        </div>

        {/* Intro */}
        <div className="glass-card rounded-2xl p-6 mb-8">
          <p className="text-gray-300 leading-relaxed">
            At Oolo, your privacy is a core principle — not an afterthought. This policy explains what data we collect, how we use it, and the choices you have. We&apos;ve written it in plain language so it&apos;s actually useful to you.
          </p>
        </div>

        {/* Highlights grid */}
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-10">
          {HIGHLIGHTS.map((h, i) => {
            const Icon = h.icon
            return (
              <div key={i} className="glass-card rounded-2xl p-5">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${h.color} flex items-center justify-center mb-3 shadow-lg`}>
                  <Icon size={18} />
                </div>
                <h3 className="font-bold text-sm text-white mb-1">{h.title}</h3>
                <p className="text-xs text-gray-500 leading-relaxed">{h.desc}</p>
              </div>
            )
          })}
        </div>

        {/* Sections */}
        <div className="space-y-4 mb-14">
          {SECTIONS.map((s, i) => (
            <SectionCard key={i} section={s} />
          ))}
        </div>

        {/* Footer nav */}
        <div className="border-t border-white/5 pt-10 pb-6">
          <p className="text-xs text-gray-600 mb-6 text-center">Also read our other policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            {[
              { label: 'Terms of Service', page: 'terms' as LegalPage },
              { label: 'Safety & Guidelines', page: 'safety' as LegalPage },
              { label: 'Help Center', page: 'help' as LegalPage },
            ].map((link) => (
              <button
                key={link.page}
                onClick={() => onNavigateTo(link.page)}
                className="text-sm text-gray-500 hover:text-violet-400 transition-colors cursor-pointer underline-offset-4 hover:underline"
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
