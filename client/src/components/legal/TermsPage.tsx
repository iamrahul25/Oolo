import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, ChevronDown, ChevronUp } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    content: `By using Oolo ("Service"), you agree to these Terms of Service ("Terms"). If you don't agree, please don't use the Service. Oolo has no sign-up and no accounts: you agree to these Terms each time you tick the 18+ box and press Start.`,
  },
  {
    title: '2. Eligibility (18+ only)',
    content: `You must be at least 18 years old to use Oolo. By using the Service you confirm that you are 18 or older and legally able to agree to these Terms. If you are under 18, you may not use Oolo.`,
  },
  {
    title: '3. No Accounts',
    content: `Oolo does not ask you to sign in or create an account, and does not ask for your gender, country, email or any other profile details. You may choose an optional nickname; it is shown only to the people you are connected with and is saved only in your own browser. Anyone using Oolo can be connected with anyone else who is waiting — there are no filters.`,
  },
  {
    title: '4. Acceptable Use',
    content: `Use Oolo only for lawful purposes and treat other people with respect. You may not: harass, threaten or bully anyone; impersonate another person; send spam, advertising or scams; record or share other people's video, audio or messages without their consent; try to identify, track or collect information about other users; upload malicious code; or interfere with the Service or its servers.`,
  },
  {
    title: '5. Prohibited Content',
    content: `The following is strictly prohibited: nudity or sexual content, any content involving minors, graphic violence, hate speech, harassment, threats, promotion of self-harm, illegal activity, and anything that violates other people's rights. We may cut off connections that break these rules and, where the law requires, report illegal content to the authorities.`,
  },
  {
    title: '6. Reporting',
    content: `You can report the person you're talking to at any time from the call screen. A report ends their current call with you and is saved for review without any account details attached. Please only report genuine problems — misusing reports is itself a breach of these Terms.`,
  },
  {
    title: '7. Privacy',
    content: `Our Privacy Policy explains what little data Oolo handles and is part of these Terms. In short: calls are peer-to-peer, we don't record video, audio or chat, and we don't keep user profiles.`,
  },
  {
    title: '8. In-Call Games & Features',
    content: `In-call games and features are for entertainment only; scores and results have no monetary value. We may change, pause or remove any game or feature at any time.`,
  },
  {
    title: '9. Other Users',
    content: `You are connected with strangers at random. We don't verify who other users are and we aren't responsible for what they say or do. End the call and report anyone who makes you uncomfortable, and never share personal, financial or location details.`,
  },
  {
    title: '10. Disclaimers',
    content: `The Service is provided "as is" and "as available", without warranties of any kind. We don't guarantee that the Service will be uninterrupted, secure or error-free, or that you'll always be matched with someone.`,
  },
  {
    title: '11. Limitation of Liability',
    content: `To the maximum extent permitted by law, Oolo and its team are not liable for any indirect, incidental, special or consequential damages arising from your use of, or inability to use, the Service, or from the conduct of other users.`,
  },
  {
    title: '12. Ending Access',
    content: `We may block or cut off access to the Service at any time, without notice, if we believe these Terms are being broken or to keep the Service safe. You can stop using Oolo at any time by closing the page.`,
  },
  {
    title: '13. Changes to These Terms',
    content: `We may update these Terms from time to time. When we do, we'll change the "Last updated" date at the top of this page. Continuing to use Oolo after a change means you accept the updated Terms.`,
  },
  {
    title: '14. Contact Us',
    content: `Questions about these Terms? Email legal@oolo.app. For general help, visit the Help Center.`,
  },
]

function AccordionSection({ title, content, isLight }: { title: string; content: string; isLight: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`border rounded-2xl overflow-hidden transition-all ${isLight ? 'border-gray-200 bg-white' : 'border-white/8'}`}>
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between px-6 py-5 text-left transition-colors cursor-pointer ${isLight ? 'hover:bg-gray-50' : 'hover:bg-white/4'}`}
      >
        <span className={`font-semibold text-sm md:text-base ${isLight ? 'text-gray-900' : 'text-white'}`}>{title}</span>
        {open ? (
          <ChevronUp size={18} className="text-indigo-500 flex-shrink-0 ml-4" />
        ) : (
          <ChevronDown size={18} className={isLight ? 'text-gray-400' : 'text-gray-500'} flex-shrink-0 ml-4 />
        )}
      </button>
      {open && (
        <div className={`px-6 pb-6 text-sm leading-relaxed border-t pt-4 ${isLight ? 'text-gray-600 border-gray-100' : 'text-gray-400 border-white/5'}`}>
          {content}
        </div>
      )}
    </div>
  )
}

export default function TermsPage() {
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

      {/* Hero */}
      <div className="max-w-4xl mx-auto px-6 pt-14 pb-10">
        <div className="flex items-center gap-4 mb-6">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 flex items-center justify-center shadow-lg shadow-indigo-500/20 text-white">
            <FileText size={26} />
          </div>
          <div>
            <h1 className={`text-3xl md:text-4xl font-black tracking-tight ${isLight ? 'text-gray-900' : ''}`}>Terms of Service</h1>
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Last updated: December 5, 2026</p>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 mb-10">
          <p className={`leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
            Welcome to Oolo. These Terms of Service govern your use of our platform and services. Please read them carefully before using Oolo. There are no accounts on Oolo — by using the platform, you agree to these terms.
          </p>
        </div>

        {/* Accordion Sections */}
        <div className="space-y-3 mb-14">
          {SECTIONS.map((s, i) => (
            <AccordionSection key={i} title={s.title} content={s.content} isLight={isLight} />
          ))}
        </div>

        {/* Footer nav */}
        <div className={`border-t pt-10 pb-6 ${isLight ? 'border-gray-200' : 'border-white/5'}`}>
          <p className={`text-xs mb-6 text-center ${isLight ? 'text-gray-500' : 'text-gray-600'}`}>Also read our other policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to={ROUTES.PRIVACY} className="text-sm text-gray-500 hover:text-indigo-500 transition-colors underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link to={ROUTES.SAFETY} className="text-sm text-gray-500 hover:text-indigo-500 transition-colors underline-offset-4 hover:underline">
              Safety & Guidelines
            </Link>
            <Link to={ROUTES.HELP} className="text-sm text-gray-500 hover:text-indigo-500 transition-colors underline-offset-4 hover:underline">
              Help Center
            </Link>
          </div>
          <p className={`text-xs text-center mt-8 ${isLight ? 'text-gray-500' : 'text-gray-700'}`}>© {new Date().getFullYear()} Oolo. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
