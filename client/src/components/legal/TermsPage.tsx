import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ArrowLeft, FileText, ChevronDown, ChevronUp } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const SECTIONS = [
  {
    title: '1. Acceptance of Terms',
    content: `By accessing or using Oolo ("Service", "Platform"), you agree to be bound by these Terms of Service ("Terms"). If you disagree with any part of these terms, you may not access the Service. These Terms apply to all visitors, users, and others who access or use the Service. Your continued use of the platform constitutes ongoing acceptance of these Terms.`,
  },
  {
    title: '2. Eligibility',
    content: `You must be at least 18 years of age to use Oolo. By using this Service, you represent and warrant that you are 18 years of age or older, and that you have the legal capacity to enter into a binding agreement. If you are under 18, you are strictly prohibited from accessing or using this Service. We reserve the right to verify age and terminate accounts that do not meet this requirement.`,
  },
  {
    title: '3. User Accounts',
    content: `When you create an account using Google Sign-In, you must provide accurate and complete information. You are responsible for maintaining the confidentiality and security of your account credentials. You agree to notify us immediately of any unauthorized access or use of your account. We cannot be liable for any loss or damage arising from your failure to comply with this security obligation. You may not transfer your account to another person.`,
  },
  {
    title: '4. Acceptable Use',
    content: `You agree to use Oolo only for lawful purposes and in a way that does not infringe the rights of others. You may not use the Service to: transmit unsolicited advertising or promotional material; impersonate any person or entity; engage in conduct that restricts or inhibits anyone's use of the Service; upload or transmit malicious code; collect or harvest user data without consent; engage in data scraping; or take part in any activity that violates applicable local, national, or international law or regulation.`,
  },
  {
    title: '5. Prohibited Content',
    content: `The following content is strictly prohibited on Oolo: nudity, sexually explicit material, child sexual abuse material (CSAM), graphic violence, hate speech based on race, gender, religion, or sexual orientation, harassment, bullying, threats, self-harm promotion, illegal activities, spam, and any content that violates the rights of third parties. Violations will result in immediate account termination and may be reported to the appropriate law enforcement authorities.`,
  },
  {
    title: '6. Privacy & Data',
    content: `Your use of the Service is also governed by our Privacy Policy, which is incorporated into these Terms by reference. By using Oolo, you consent to the collection and use of information as described in our Privacy Policy. We implement industry-standard security measures to protect your data. We do not sell your personal data to third parties for advertising purposes.`,
  },
  {
    title: '7. Intellectual Property',
    content: `The Service and its original content, features, and functionality are and will remain the exclusive property of Oolo and its licensors. Our trademarks and trade dress may not be used in connection with any product or service without prior written consent. User-generated content — including video streams, messages, and in-call interactions — remains the property of the respective users. By using the Service, you grant Oolo a limited, non-exclusive license to operate and display your content as necessary to provide the Service.`,
  },
  {
    title: '8. In-Call Games & Features',
    content: `Oolo provides in-call multiplayer games and features for entertainment purposes. Game outcomes, scores, and results are for entertainment only and carry no monetary value. We reserve the right to modify, suspend, or remove any game or feature at any time without notice. Premium features may be subject to additional terms and billing conditions as described in our Billing and Subscription policies.`,
  },
  {
    title: '9. Disclaimers',
    content: `The Service is provided on an "AS IS" and "AS AVAILABLE" basis without any warranties of any kind, express or implied, including but not limited to warranties of merchantability, fitness for a particular purpose, or non-infringement. Oolo does not warrant that the Service will be uninterrupted, timely, secure, or error-free. We do not endorse any user-generated content and are not responsible for the actions of other users on the platform. Random matching is provided without guarantees of connection quality or outcome.`,
  },
  {
    title: '10. Limitation of Liability',
    content: `To the maximum extent permitted by applicable law, Oolo and its officers, directors, employees, and agents shall not be liable for any indirect, incidental, special, consequential, or punitive damages, including but not limited to loss of profits, data, or goodwill, resulting from your use of or inability to use the Service. Our total cumulative liability to you for any claims arising from these Terms shall not exceed the greater of $100 USD or the amounts paid by you to us in the twelve months prior to the claim.`,
  },
  {
    title: '11. Termination',
    content: `We may terminate or suspend your account and access to the Service immediately, without prior notice or liability, for any reason, including if you breach these Terms. Upon termination, your right to use the Service will immediately cease. You may also terminate your account at any time by contacting us. All provisions of these Terms which by their nature should survive termination shall survive, including intellectual property provisions, warranty disclaimers, indemnity, and limitations of liability.`,
  },
  {
    title: '12. Governing Law',
    content: `These Terms shall be governed and construed in accordance with applicable laws, without regard to conflict of law provisions. Any disputes arising from these Terms or your use of the Service shall be resolved through binding arbitration, except where prohibited by law. You waive any right to a jury trial or to participate in a class action lawsuit against Oolo.`,
  },
  {
    title: '13. Changes to Terms',
    content: `We reserve the right to modify or replace these Terms at any time. We will provide notice of material changes by updating the "Last Updated" date at the top of this page and, where appropriate, by sending an email notification. Your continued use of the Service after any such changes constitutes your acceptance of the new Terms. If you do not agree to the modified terms, please discontinue use of the Service.`,
  },
  {
    title: '14. Contact Us',
    content: `If you have any questions, concerns, or requests regarding these Terms of Service, please contact our legal team at legal@oolo.app. For general support inquiries, please visit our Help Center. We aim to respond to all formal legal inquiries within 5 business days.`,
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
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Last updated: March 12, 2026</p>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 mb-10">
          <p className={`leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-300'}`}>
            Welcome to Oolo. These Terms of Service govern your use of our platform and services. Please read them carefully before using Oolo. By creating an account or accessing our platform, you agree to be legally bound by these terms.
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
