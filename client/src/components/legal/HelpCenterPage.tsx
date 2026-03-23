import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowLeft, HelpCircle, Search, ChevronDown, ChevronUp,
  Video, Shield, CreditCard, Settings, Gamepad2, MessageCircle,
  Wifi, Smartphone, Globe, AlertTriangle, Mail, ExternalLink
} from 'lucide-react'
import { useTheme } from '../../context/ThemeContext'
import { ROUTES } from '../../routes'

const CATEGORIES = [
  { icon: Video, label: 'Video & Calling', color: 'from-blue-500 to-cyan-500', id: 'video' },
  { icon: Gamepad2, label: 'Games', color: 'from-orange-500 to-amber-500', id: 'games' },
  { icon: Shield, label: 'Safety', color: 'from-emerald-500 to-green-500', id: 'safety' },
  { icon: Settings, label: 'Account', color: 'from-violet-500 to-purple-500', id: 'account' },
  { icon: CreditCard, label: 'Billing', color: 'from-pink-500 to-rose-500', id: 'billing' },
  { icon: Wifi, label: 'Technical', color: 'from-cyan-500 to-blue-500', id: 'technical' },
]

const FAQS: Record<string, { q: string; a: string }[]> = {
  video: [
    {
      q: 'Why is my video call quality poor?',
      a: 'Poor video quality is usually caused by a slow internet connection. Try moving closer to your Wi-Fi router, closing other bandwidth-heavy apps, or switching from Wi-Fi to a mobile data connection. Oolo requires at least 1 Mbps upload/download for decent quality, and 5+ Mbps for HD.',
    },
    {
      q: 'My camera or microphone isn\'t working. What should I do?',
      a: 'First, make sure you\'ve granted camera and microphone permissions to Oolo in your browser settings. In Chrome, click the padlock icon in the address bar → Site settings → Allow camera and microphone. In Safari, go to Settings → Safari → Camera & Microphone. Then refresh the page and try again.',
    },
    {
      q: 'Can I use Oolo on mobile?',
      a: 'Yes! Oolo is a Progressive Web App (PWA) that works on mobile browsers. You can also install it on your home screen for a native-app experience. Open Oolo in Safari (iOS) or Chrome (Android), then tap the share icon and select "Add to Home Screen".',
    },
    {
      q: 'How does random matching work?',
      a: 'When you click "Start Calling", you\'re placed in a matchmaking queue. Oolo instantly matches you with another available user. If no one is available, you\'ll wait briefly until someone joins. You can see how many people are online and in queue on the sign-in screen.',
    },
    {
      q: 'Can I skip to a different person during a call?',
      a: 'Yes. You can end the current call at any time using the "End Call" button. This will immediately return you to the lobby and match you with a new person when you click "Start Calling" again.',
    },
  ],
  games: [
    {
      q: 'How do I start a game during a call?',
      a: 'During a call, click the "Games" tab in the panel. Browse the available games and click any game to send an invitation to your call partner. They\'ll receive a pop-up asking if they want to play. Both players must accept to start the game.',
    },
    {
      q: 'What games are available on Oolo?',
      a: 'Oolo currently offers 12+ in-call games: Tic Tac Toe, Scribble (drawing), Typing Race, Identify Picture, Whack-a-Mole, Guess Animal Sound, Chess, Tap Race, Rock Paper Scissors, Guess Country Flag, Battleship, and Carrom Board. More games are being added regularly.',
    },
    {
      q: 'What happens to a game if the call drops?',
      a: 'If a call is disconnected, any active game will end automatically. Game progress is not saved between sessions. Simply start a new call and invite your partner to play again.',
    },
    {
      q: 'My opponent disconnected during a game. Is that normal?',
      a: 'Unfortunately, yes — network issues or users intentionally leaving can cause disconnections. If your opponent leaves a game, the game will end and you\'ll return to the main call view. Use the report button if you believe the behavior was intentional harassment.',
    },
  ],
  safety: [
    {
      q: 'How do I report someone?',
      a: 'During a call, click the flag icon (⚑) in the call toolbar. A report form will appear. Select the reason for your report (harassment, inappropriate content, underage user, etc.), add any details, and submit. Our moderation team reviews every report, typically within 24 hours.',
    },
    {
      q: 'What happens after I report someone?',
      a: 'Our moderation team reviews the report and takes appropriate action, which may include a warning, temporary suspension, or permanent ban depending on severity. For serious violations like CSAM, we report to relevant law enforcement authorities. You won\'t be matched with a reported user while a review is in progress.',
    },
    {
      q: 'I encountered someone who seems underage. What should I do?',
      a: 'End the call immediately and report the user using the flag icon. Select "Underage User" as the reason. We take this extremely seriously and investigate all such reports immediately. You can also email us at safety@oolo.app for urgent matters.',
    },
    {
      q: 'Can I block someone?',
      a: 'Yes. After a call ends, you can block a user from the call summary screen. Blocked users will not be matched with you again. You can manage your block list in Account Settings → Privacy & Safety.',
    },
  ],
  account: [
    {
      q: 'How do I sign in to Oolo?',
      a: 'Oolo uses Google Sign-In. Click "Sign in with Google" and authorize Oolo to access your Google profile to get started.',
    },
    {
      q: 'How do I delete my account?',
      a: 'Go to Settings (gear icon) → Account → Danger Zone → Delete Account. You\'ll be asked to confirm. Account deletion is permanent and will remove all your data from our systems within 30 days. Some data may be retained for legal compliance purposes.',
    },
    {
      q: 'How do I change my display name?',
      a: 'Your display name is set during the onboarding process and can be changed in Account Settings. A random name is assigned by default. Note that Google Sign-In users\' profile names are pulled from their Google account.',
    },
    {
      q: 'Can I use Oolo without an account?',
      a: 'No. You need to sign in with Google to use Oolo. This helps us maintain a secure and trusted community.',
    },
  ],
  billing: [
    {
      q: 'Is Oolo free to use?',
      a: 'Yes, Oolo\'s core features — video calling, in-call chat, and games — are completely free. We offer optional premium subscriptions that unlock additional features like ad-free experience, advanced filters, and priority matching.',
    },
    {
      q: 'How do I manage my subscription?',
      a: 'Go to Settings → Subscription & Billing to view your current plan, update payment information, and manage your subscription. You can upgrade, downgrade, or cancel at any time.',
    },
    {
      q: 'How do I cancel my subscription?',
      a: 'You can cancel your subscription at any time in Settings → Subscription & Billing → Cancel Subscription. Your premium access continues until the end of the current billing period. We don\'t offer partial refunds for unused time.',
    },
    {
      q: 'I was charged but don\'t have premium access. What do I do?',
      a: 'First, try signing out and back in to refresh your account status. If the issue persists, contact our support team at billing@oolo.app with your account email and transaction ID. We typically resolve billing issues within 2 business days.',
    },
  ],
  technical: [
    {
      q: 'Oolo isn\'t working in my browser. What should I do?',
      a: 'Make sure you\'re using a modern browser: Chrome 90+, Firefox 88+, Safari 14+, or Edge 90+. Clear your browser cache and cookies, disable any VPNs temporarily, and check that your browser has camera/microphone permissions for Oolo. If issues persist, try in an incognito/private window.',
    },
    {
      q: 'Why do I keep getting disconnected from calls?',
      a: 'Frequent disconnections are usually caused by unstable internet connections. Try: (1) moving closer to your router, (2) disabling bandwidth-heavy applications, (3) using a wired connection if possible, (4) checking if your firewall is blocking WebRTC connections on ports 3478 and 5349.',
    },
    {
      q: 'Oolo isn\'t installing as a PWA on my phone. How do I fix this?',
      a: 'For iOS: Open Oolo in Safari (not Chrome) → tap the share icon → "Add to Home Screen". For Android: Open Oolo in Chrome → tap the three-dot menu → "Add to Home Screen" or "Install App". Make sure you\'re on a stable internet connection during installation.',
    },
    {
      q: 'I\'m not receiving push notifications. How do I enable them?',
      a: 'In your browser, click the padlock/info icon in the address bar → Notifications → Allow. On mobile, go to your device Settings → Notifications → find your browser → enable notifications for Oolo. You may also need to enable notifications in your Oolo account preferences.',
    },
  ],
}

function FAQItem({ q, a, isLight }: { q: string; a: string; isLight: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <div className={`border rounded-xl overflow-hidden ${isLight ? 'border-gray-200 bg-white' : 'border-white/8'}`}>
      <button
        onClick={() => setOpen(!open)}
        className={`w-full flex items-center justify-between px-5 py-4 text-left transition-colors cursor-pointer ${isLight ? 'hover:bg-gray-50' : 'hover:bg-white/4'}`}
      >
        <span className={`font-medium text-sm pr-4 ${isLight ? 'text-gray-900' : 'text-white'}`}>{q}</span>
        {open
          ? <ChevronUp size={16} className="text-blue-500 flex-shrink-0" />
          : <ChevronDown size={16} className={isLight ? 'text-gray-400' : 'text-gray-500'} flex-shrink-0 />}
      </button>
      {open && (
        <div className={`px-5 pb-5 text-sm leading-relaxed border-t pt-4 ${isLight ? 'text-gray-600 border-gray-100' : 'text-gray-400 border-white/5'}`}>
          {a}
        </div>
      )}
    </div>
  )
}

export default function HelpCenterPage() {
  const navigate = useNavigate()
  const { theme } = useTheme()
  const isLight = theme === 'light'
  const [activeCategory, setActiveCategory] = useState<string>('video')
  const [searchQuery, setSearchQuery] = useState('')

  const allFaqs = Object.entries(FAQS).flatMap(([cat, items]) =>
    items.map((item) => ({ ...item, cat }))
  )

  const filteredFaqs = searchQuery.length > 1
    ? allFaqs.filter(
        (f) =>
          f.q.toLowerCase().includes(searchQuery.toLowerCase()) ||
          f.a.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : null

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
        .cat-btn-active {
          background: rgba(59,130,246,0.15);
          border-color: rgba(59,130,246,0.4);
          color: #93c5fd;
        }
        .page-light .cat-btn-active {
          background: rgba(59,130,246,0.12);
          border-color: rgba(59,130,246,0.4);
          color: #2563eb;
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
        <div className="flex items-center gap-4 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <HelpCircle size={26} className="text-white" />
          </div>
          <div>
            <h1 className={`text-3xl md:text-4xl font-black tracking-tight ${isLight ? 'text-gray-900' : ''}`}>Help Center</h1>
            <p className={`text-sm mt-0.5 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>Find answers to common questions</p>
          </div>
        </div>

        {/* Search */}
        <div className="relative mb-10">
          <Search size={18} className={`absolute left-4 top-1/2 -translate-y-1/2 ${isLight ? 'text-gray-400' : 'text-gray-500'}`} />
          <input
            type="text"
            placeholder="Search for answers..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className={`w-full border rounded-2xl pl-12 pr-5 py-4 focus:outline-none focus:border-blue-500/50 transition-all text-sm ${
              isLight
                ? 'bg-white border-gray-200 text-gray-900 placeholder-gray-400 focus:bg-white'
                : 'bg-white/5 border-white/10 text-white placeholder-gray-600 focus:bg-white/7'
            }`}
          />
        </div>

        {/* Search results */}
        {filteredFaqs && (
          <div className="mb-10">
            <p className={`text-sm mb-4 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>{filteredFaqs.length} result{filteredFaqs.length !== 1 ? 's' : ''} for &ldquo;{searchQuery}&rdquo;</p>
            {filteredFaqs.length === 0 ? (
              <div className="glass-card rounded-2xl p-10 text-center">
                <MessageCircle size={36} className={isLight ? 'text-gray-400' : 'text-gray-700'} mx-auto mb-3 />
                <p className={`${isLight ? 'text-gray-600' : 'text-gray-500'} mb-2`}>No results found</p>
                <p className={`text-sm ${isLight ? 'text-gray-500' : 'text-gray-600'}`}>Try different keywords or browse categories below</p>
              </div>
            ) : (
              <div className="space-y-3">
                {filteredFaqs.map((f, i) => <FAQItem key={i} q={f.q} a={f.a} isLight={isLight} />)}
              </div>
            )}
          </div>
        )}

        {!filteredFaqs && (
          <>
            {/* Category tabs */}
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-8">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon
                const isActive = activeCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    onClick={() => setActiveCategory(cat.id)}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl border transition-all cursor-pointer ${
                      isActive
                        ? 'cat-btn-active'
                        : isLight
                          ? 'border-gray-200 text-gray-600 hover:border-gray-300 hover:text-gray-800 bg-white'
                          : 'border-white/8 text-gray-500 hover:border-white/15 hover:text-gray-300 bg-white/2'
                    }`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${isActive ? `bg-gradient-to-br ${cat.color} shadow-md text-white` : isLight ? 'bg-gray-100' : 'bg-white/5'}`}>
                      <Icon size={16} className={isActive ? 'text-white' : isLight ? 'text-gray-600' : ''} />
                    </div>
                    <span className="text-xs font-medium leading-tight text-center">{cat.label}</span>
                  </button>
                )
              })}
            </div>

            {/* FAQ list */}
            <div className="space-y-3 mb-12">
              {(FAQS[activeCategory] || []).map((faq, i) => (
                <FAQItem key={i} q={faq.q} a={faq.a} isLight={isLight} />
              ))}
            </div>
          </>
        )}

        {/* Contact support */}
        <section className="mb-12">
          <div className="glass-card rounded-2xl p-7">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center shadow-lg text-white">
                <Mail size={18} />
              </div>
              <h2 className={`text-xl font-black ${isLight ? 'text-gray-900' : ''}`}>Still need help?</h2>
            </div>
            <p className={`text-sm mb-6 leading-relaxed ${isLight ? 'text-gray-600' : 'text-gray-400'}`}>
              Can&apos;t find what you&apos;re looking for? Our support team is here to help. We typically respond within 24–48 hours.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              {[
                { icon: Mail, label: 'General Support', email: 'support@oolo.app', desc: 'For general questions and issues', color: 'from-blue-500 to-indigo-500' },
                { icon: Shield, label: 'Safety Reports', email: 'safety@oolo.app', desc: 'For urgent safety concerns', color: 'from-emerald-500 to-green-500' },
                { icon: CreditCard, label: 'Billing', email: 'billing@oolo.app', desc: 'For subscription and payment issues', color: 'from-pink-500 to-rose-500' },
              ].map((contact, i) => {
                const Icon = contact.icon
                return (
                  <div key={i} className={`rounded-xl border p-4 transition-colors ${isLight ? 'border-gray-200 hover:border-gray-300 bg-white' : 'border-white/8 hover:border-white/15'}`}>
                    <div className={`w-8 h-8 rounded-lg bg-gradient-to-br ${contact.color} flex items-center justify-center mb-3 shadow-md text-white`}>
                      <Icon size={14} />
                    </div>
                    <div className={`font-semibold text-sm mb-0.5 ${isLight ? 'text-gray-900' : 'text-white'}`}>{contact.label}</div>
                    <div className={`text-xs mb-2 ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>{contact.desc}</div>
                    <a
                      href={`mailto:${contact.email}`}
                      className="text-xs text-blue-500 hover:text-blue-600 flex items-center gap-1 transition-colors"
                    >
                      {contact.email}
                      <ExternalLink size={10} />
                    </a>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* Quick links */}
        <section className="mb-12">
          <div className="grid sm:grid-cols-2 gap-3">
            {[
              { icon: Globe, title: 'System Status', desc: 'Check if Oolo is experiencing any outages', href: '#' },
              { icon: Smartphone, title: 'Install Oolo as App', desc: 'Guide to installing Oolo PWA on your device', href: '#' },
              { icon: AlertTriangle, title: 'Report a Bug', desc: 'Found a technical issue? Let us know', href: 'mailto:support@oolo.app' },
              { icon: MessageCircle, title: 'Feature Request', desc: 'Suggest new features or improvements', href: 'mailto:feedback@oolo.app' },
            ].map((link, i) => {
              const Icon = link.icon
              return (
                <a
                  key={i}
                  href={link.href}
                  className={`glass-card rounded-xl p-4 flex items-center gap-4 transition-colors group ${isLight ? 'hover:border-gray-300' : 'hover:border-white/15'}`}
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors flex-shrink-0 ${isLight ? 'bg-gray-100 group-hover:bg-blue-100' : 'bg-white/5 group-hover:bg-blue-500/20'}`}>
                    <Icon size={16} className={isLight ? 'text-gray-500 group-hover:text-blue-500' : 'text-gray-400 group-hover:text-blue-400'} transition-colors />
                  </div>
                  <div>
                    <div className={`text-sm font-semibold ${isLight ? 'text-gray-900' : 'text-white'}`}>{link.title}</div>
                    <div className={`text-xs ${isLight ? 'text-gray-500' : 'text-gray-500'}`}>{link.desc}</div>
                  </div>
                  <ExternalLink size={14} className={isLight ? 'text-gray-400' : 'text-gray-700'} ml-auto flex-shrink-0 />
                </a>
              )
            })}
          </div>
        </section>

        {/* Footer nav */}
        <div className={`border-t pt-10 pb-6 ${isLight ? 'border-gray-200' : 'border-white/5'}`}>
          <p className={`text-xs mb-6 text-center ${isLight ? 'text-gray-500' : 'text-gray-600'}`}>Legal & Policies</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to={ROUTES.TERMS} className="text-sm text-gray-500 hover:text-blue-500 transition-colors underline-offset-4 hover:underline">
              Terms of Service
            </Link>
            <Link to={ROUTES.PRIVACY} className="text-sm text-gray-500 hover:text-blue-500 transition-colors underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link to={ROUTES.SAFETY} className="text-sm text-gray-500 hover:text-blue-500 transition-colors underline-offset-4 hover:underline">
              Safety & Guidelines
            </Link>
          </div>
          <p className={`text-xs text-center mt-8 ${isLight ? 'text-gray-500' : 'text-gray-700'}`}>© {new Date().getFullYear()} Oolo. All rights reserved.</p>
        </div>
      </div>
    </div>
  )
}
