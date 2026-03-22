import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useApp } from '../context/AppContext'
import { ROUTES } from '../routes'
import {
    Video,
    MessageCircle,
    Gamepad2,
    Shield,
    Moon,
    Sun,
    Smartphone,
    Globe,
    ChevronRight,
    Play,
    Zap,
    Lock,
    Palette,
    ArrowRight,
    Sparkles,
    Trophy,
    MousePointerClick,
    Flag,
    Volume2,
    Pencil,
    Keyboard,
    Image as ImageIcon,
    Swords,
    Hand,
    ChevronDown,
    X,
    Menu,
    ShieldAlert,
    Users,
    Globe2,
    BarChart3,
    Crown
} from 'lucide-react'
/* ------------------------------------------------------------------ */
/*  Types                                                              */
/* ------------------------------------------------------------------ */
type BeforeInstallPromptLike = Event & {
    prompt: () => Promise<void>
    userChoice: Promise<{ outcome: string }>
}

/* ------------------------------------------------------------------ */
/*  Intersection‑Observer hook for scroll‑triggered animations         */
/* ------------------------------------------------------------------ */
function useOnScreen(options?: IntersectionObserverInit) {
    const ref = useRef<HTMLDivElement>(null)
    const [visible, setVisible] = useState(false)
    useEffect(() => {
        const el = ref.current
        if (!el) return
        const obs = new IntersectionObserver(([entry]) => {
            if (entry.isIntersecting) {
                setVisible(true)
                obs.disconnect()
            }
        }, { threshold: 0.15, ...options })
        obs.observe(el)
        return () => obs.disconnect()
    }, [])
    return { ref, visible }
}

/* ------------------------------------------------------------------ */
/*  Animated counter                                                   */
/* ------------------------------------------------------------------ */
function AnimatedCounter({ end, duration = 2000, suffix = '' }: { end: number; duration?: number; suffix?: string }) {
    const [count, setCount] = useState(0)
    const { ref, visible } = useOnScreen()
    useEffect(() => {
        if (!visible) return
        let start = 0
        const step = Math.ceil(end / (duration / 16))
        const id = setInterval(() => {
            start += step
            if (start >= end) { setCount(end); clearInterval(id) }
            else setCount(start)
        }, 16)
        return () => clearInterval(id)
    }, [visible, end, duration])
    return <span ref={ref}>{count.toLocaleString()}{suffix}</span>
}

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */
const FEATURES = [
    {
        icon: Video,
        title: 'Video & Audio Calling',
        desc: 'Crystal-clear peer-to-peer video with camera/mic toggle, PiP self-view, and immersive fullscreen.',
        gradient: 'from-blue-500 to-cyan-400',
    },
    {
        icon: MessageCircle,
        title: 'Real-Time Chat',
        desc: 'Send text & emojis alongside your video call — chat history stays throughout the session.',
        gradient: 'from-violet-500 to-purple-400',
    },
    {
        icon: Gamepad2,
        title: 'In-Call Games',
        desc: '10+ built-in multiplayer games you can launch right inside your call — no installs needed.',
        gradient: 'from-orange-500 to-amber-400',
    },
    {
        icon: Shield,
        title: 'Safety & Security',
        desc: 'Google SSO, one-click reporting, built-in safety tips, and encrypted connections.',
        gradient: 'from-emerald-500 to-green-400',
    },
    {
        icon: Palette,
        title: 'Personalization',
        desc: 'Dark / light theme, push notifications, sound effects, multi-language UI, and auto-connect.',
        gradient: 'from-pink-500 to-rose-400',
    },
    {
        icon: Smartphone,
        title: 'Progressive Web App',
        desc: 'Install on mobile & desktop like a native app — with push notifications even when closed.',
        gradient: 'from-indigo-500 to-blue-400',
    },
]

const GAMES = [
    { icon: X, name: 'Tic Tac Toe', emoji: '❌⭕' },
    { icon: Pencil, name: 'Scribble', emoji: '🎨' },
    { icon: Keyboard, name: 'Typing Race', emoji: '⌨️' },
    { icon: ImageIcon, name: 'Identify Picture', emoji: '🖼️' },
    { icon: MousePointerClick, name: 'Whack‑a‑Mole', emoji: '🔨' },
    { icon: Volume2, name: 'Guess Animal Sound', emoji: '🐾' },
    { icon: Zap, name: 'Tap Race', emoji: '⚡' },
    { icon: Hand, name: 'Rock Paper Scissors', emoji: '✊' },
    { icon: Flag, name: 'Guess Country Flag', emoji: '🌍' },
    { icon: Swords, name: 'Chess', emoji: '♟️' },
]

const STEPS = [
    { num: '01', title: 'Sign In', desc: 'Sign in with Google — it takes 2 seconds.' },
    { num: '02', title: 'Set Up', desc: 'Allow camera & mic access and confirm you\'re 18+.' },
    { num: '03', title: 'Start Calling', desc: 'Hit "Start Calling" and we\'ll match you with someone instantly.' },
    { num: '04', title: 'Chat, Play & Enjoy', desc: 'Video chat, send messages, or challenge them to a game!' },
]

const UPCOMING = [
    {
        icon: ShieldAlert,
        title: 'AI Nudity Detection',
        desc: 'Automatic content moderation powered by AI.',
        gradient: 'from-rose-500 to-orange-500',
    },
    {
        icon: Users,
        title: 'Gender Filter',
        desc: 'Choose who you want to be matched with.',
        gradient: 'from-sky-500 to-blue-500',
    },
    {
        icon: Globe2,
        title: 'Country Selection',
        desc: 'Connect with people from specific regions.',
        gradient: 'from-teal-500 to-emerald-500',
    },
    {
        icon: BarChart3,
        title: 'User Reputation',
        desc: 'Community-driven trust and safety scores.',
        gradient: 'from-violet-500 to-fuchsia-500',
    },
    {
        icon: Crown,
        title: 'Premium Features',
        desc: 'Ad-free experience with advanced filters.',
        gradient: 'from-amber-500 to-yellow-400',
    },
]

/* ------------------------------------------------------------------ */
/*  Component                                                          */
/* ------------------------------------------------------------------ */
export default function LandingPage() {
    const navigate = useNavigate()
    const { onlineCount = 0 } = useApp()
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
    const [scrolled, setScrolled] = useState(false)
    const [pwaDeferredPrompt, setPwaDeferredPrompt] = useState<BeforeInstallPromptLike | null>(null)
    const [pwaInstallable, setPwaInstallable] = useState(false)
    const [pwaAlreadyInstalled, setPwaAlreadyInstalled] = useState(false)
    const { isDark, toggleTheme } = useTheme()

    useEffect(() => {
        const onScroll = () => setScrolled(window.scrollY > 40)
        window.addEventListener('scroll', onScroll, { passive: true })
        return () => window.removeEventListener('scroll', onScroll)
    }, [])

    useEffect(() => {
        const standalone =
            window.matchMedia('(display-mode: standalone)').matches ||
            (window.navigator as Navigator & { standalone?: boolean }).standalone === true ||
            document.referrer.includes('android-app://')
        setPwaAlreadyInstalled(standalone)
        if (standalone) return
        const handler = (e: Event) => {
            e.preventDefault()
            setPwaDeferredPrompt(e as BeforeInstallPromptLike)
            setPwaInstallable(true)
        }
        window.addEventListener('beforeinstallprompt', handler)
        return () => window.removeEventListener('beforeinstallprompt', handler)
    }, [])

    const handlePwaInstall = async () => {
        if (!pwaDeferredPrompt) return
        await pwaDeferredPrompt.prompt()
        const { outcome } = await pwaDeferredPrompt.userChoice
        if (outcome === 'accepted') {
            setPwaInstallable(false)
            setPwaDeferredPrompt(null)
        }
    }

    const shareInstallUrl = async () => {
        if (typeof navigator.share !== 'function') return
        try {
            await navigator.share({ title: 'Oolo', url: window.location.href })
        } catch {
            /* user dismissed or share failed */
        }
    }

    /** Chromium-style install when available; otherwise open the system share sheet (e.g. Android). */
    const handleInstallOrShare = async () => {
        if (pwaDeferredPrompt) {
            await handlePwaInstall()
            return
        }
        await shareInstallUrl()
    }

    /* ---------- theme helpers ---------- */
    const th = {
        root:        isDark ? 'bg-[#09090f] text-white'     : 'bg-[#f4f6ff] text-gray-900',
        navBase:     isDark ? 'bg-[#09090f]'                 : 'bg-[#f4f6ff]',
        navScrolled: isDark
            ? 'bg-[#09090f]/80 backdrop-blur-xl border-b border-white/5 shadow-lg shadow-black/20'
            : 'bg-white/90 backdrop-blur-xl border-b border-gray-200 shadow-lg shadow-gray-200/40',
        navLink:     isDark ? 'text-gray-400 hover:text-white transition-colors'       : 'text-gray-500 hover:text-gray-900 transition-colors',
        mobileMenu:  isDark ? 'bg-[#111118]/95 backdrop-blur-xl border-t border-white/5' : 'bg-white/95 backdrop-blur-xl border-t border-gray-200',
        mobileLink:  isDark ? 'text-gray-300 hover:text-white'  : 'text-gray-600 hover:text-gray-900',
        glass:       isDark ? 'glass'                            : 'glass-light',
        textSec:     isDark ? 'text-gray-400'   : 'text-gray-600',
        textMut:     isDark ? 'text-gray-500'   : 'text-gray-500',
        textDim:     isDark ? 'text-gray-600'   : 'text-gray-400',
        textGhost:   isDark ? 'text-white/[0.04]' : 'text-black/[0.04]',
        border:       isDark ? 'border-white/5'  : 'border-gray-200',
        footerBorder: isDark ? 'border-white/5'  : 'border-gray-200',
        cardText:    isDark ? 'text-gray-300'   : 'text-gray-700',
        cardHover:   isDark ? 'group-hover:text-white' : 'group-hover:text-gray-900',
        shimmer:     isDark ? 'shimmer-text'    : 'shimmer-text-light',
        heroStrong:  isDark ? 'text-gray-200'   : 'text-gray-800',
        overlayGrad: isDark ? 'from-[#09090f]/70' : 'from-[#f4f6ff]/70',
        toggleBg:    isDark ? 'bg-white/10 hover:bg-white/15 text-gray-300' : 'bg-black/5 hover:bg-black/10 text-gray-700',
        safetyDot:   isDark ? 'text-gray-300'   : 'text-gray-700',
    }

    /* ---------- reusable section observer ---------- */
    const featRef     = useOnScreen()
    const gamesRef    = useOnScreen()
    const stepsRef    = useOnScreen()
    const pwaRef      = useOnScreen()
    const upcomingRef = useOnScreen()
    const safetyRef   = useOnScreen()
    const statsRef    = useOnScreen()

    return (
        <div className={`fixed inset-0 w-full overflow-x-hidden overflow-y-auto font-['Inter',sans-serif] z-[100] transition-colors duration-300 ${th.root}`}>
            {/* ============== INLINE STYLES (keyframes + custom utilities) ============== */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');

        /* ---- scrollbar ---- */
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: ${isDark ? '#111' : '#e5e7eb'}; }
        ::-webkit-scrollbar-thumb { background: ${isDark ? '#333' : '#9ca3af'}; border-radius: 999px; }

        /* ---- keyframes ---- */
        @keyframes float {
          0%,100% { transform: translateY(0); }
          50%     { transform: translateY(-14px); }
        }
        @keyframes pulse-glow {
          0%,100% { box-shadow: 0 0 20px 2px rgba(99,102,241,.3); }
          50%     { box-shadow: 0 0 40px 8px rgba(99,102,241,.5); }
        }
        @keyframes gradient-shift {
          0%   { background-position: 0% 50%; }
          50%  { background-position: 100% 50%; }
          100% { background-position: 0% 50%; }
        }
        @keyframes slide-up {
          from { opacity: 0; transform: translateY(40px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes slide-in-left {
          from { opacity: 0; transform: translateX(-60px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes slide-in-right {
          from { opacity: 0; transform: translateX(60px); }
          to   { opacity: 1; transform: translateX(0); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }
        @keyframes spin-slow {
          from { transform: rotate(0deg); }
          to   { transform: rotate(360deg); }
        }
        @keyframes bounce-light {
          0%,100% { transform: translateY(0); }
          50%     { transform: translateY(-6px); }
        }
        @keyframes shimmer {
          0%   { background-position: -200% 0; }
          100% { background-position: 200% 0; }
        }

        .anim-float    { animation: float 5s ease-in-out infinite; }
        .anim-glow     { animation: pulse-glow 3s ease-in-out infinite; }
        .anim-gradient { background-size: 200% 200%; animation: gradient-shift 6s ease infinite; }
        .anim-slide-up { animation: slide-up .7s ease both; }
        .anim-slide-left  { animation: slide-in-left .7s ease both; }
        .anim-slide-right { animation: slide-in-right .7s ease both; }
        .anim-fade     { animation: fade-in .8s ease both; }
        .anim-spin-slow{ animation: spin-slow 20s linear infinite; }
        .anim-bounce   { animation: bounce-light 2s ease-in-out infinite; }

        .delay-1 { animation-delay: .1s; }
        .delay-2 { animation-delay: .2s; }
        .delay-3 { animation-delay: .3s; }
        .delay-4 { animation-delay: .4s; }
        .delay-5 { animation-delay: .5s; }
        .delay-6 { animation-delay: .6s; }

        .shimmer-text {
          background: linear-gradient(90deg, #fff 0%, #a5b4fc 50%, #fff 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .shimmer-text-light {
          background: linear-gradient(90deg, #1e1b4b 0%, #6366f1 50%, #1e1b4b 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }

        .glass {
          background: rgba(255,255,255,0.04);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(255,255,255,0.08);
        }
        .glass-light {
          background: rgba(255,255,255,0.75);
          backdrop-filter: blur(16px);
          -webkit-backdrop-filter: blur(16px);
          border: 1px solid rgba(0,0,0,0.07);
          box-shadow: 0 2px 16px rgba(0,0,0,0.06);
        }

        .card-hover {
          transition: transform .35s cubic-bezier(.25,.46,.45,.94), box-shadow .35s ease;
        }
        .card-hover:hover {
          transform: translateY(-6px);
          box-shadow: 0 20px 40px -12px rgba(0,0,0,.5);
        }
      `}</style>

            {/* ============== NAVBAR ============== */}
            <nav
                className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? th.navScrolled : th.navBase}`}
            >
                <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
                    {/* Logo */}
                    <Link to={ROUTES.HOME} className="flex items-center gap-3 cursor-pointer">
                        <div className="p-0.5 bg-white rounded-xl">
                            <picture>
                                <source srcSet="/images/image3.webp" type="image/webp" />
                                <img
                                    src="/images/image3.png"
                                    alt="Oolo"
                                    className="w-10 h-10 rounded-xl"
                                    loading="eager"
                                    decoding="async"
                                />
                            </picture>
                        </div>
                        <span className="text-xl font-extrabold tracking-tight">Oolo</span>
                    </Link>

                    {/* Desktop links */}
                    <div className={`hidden md:flex items-center gap-8 text-sm ${th.textSec}`}>
                        <a href="#features" className={th.navLink}>Features</a>
                        <a href="#games"    className={th.navLink}>Games</a>
                        <a href="#how"      className={th.navLink}>How It Works</a>
                        <a href="#install"  className={th.navLink}>Install</a>
                        <a href="#upcoming" className={th.navLink}>Upcoming</a>
                    </div>

                    {/* Desktop CTA */}
                    <div className="hidden md:flex items-center gap-3">
                        {onlineCount > 0 && (
                            <div className={`flex items-center gap-2 text-sm mr-2 ${th.textSec}`}>
                                <span className="relative flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                                </span>
                                {onlineCount.toLocaleString()} online
                            </div>
                        )}

                        {/* Theme toggle */}
                        <button
                            onClick={toggleTheme}
                            className={`p-2 rounded-xl transition-all cursor-pointer ${th.toggleBg}`}
                            aria-label="Toggle theme"
                        >
                            {isDark ? <Sun size={18} /> : <Moon size={18} />}
                        </button>

                        <button
                            onClick={() => navigate(ROUTES.SIGN_IN)}
                            className="bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-semibold text-sm px-6 py-2.5 rounded-xl transition-all hover:shadow-lg hover:shadow-indigo-500/25 cursor-pointer"
                        >
                            Get Started
                        </button>
                    </div>

                    {/* Mobile: theme toggle + hamburger */}
                    <div className="md:hidden flex items-center gap-2">
                        <button
                            onClick={toggleTheme}
                            className={`p-2 rounded-xl transition-all cursor-pointer ${th.toggleBg}`}
                            aria-label="Toggle theme"
                        >
                            {isDark ? <Sun size={18} /> : <Moon size={18} />}
                        </button>
                        <button
                            type="button"
                            className={`cursor-pointer ${isDark ? 'text-gray-300' : 'text-gray-700'}`}
                            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                            aria-expanded={mobileMenuOpen}
                            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
                        >
                            {mobileMenuOpen ? <X size={24} aria-hidden /> : <Menu size={24} aria-hidden />}
                        </button>
                    </div>
                </div>

                {/* Mobile menu */}
                {mobileMenuOpen && (
                    <div className={`md:hidden px-6 pb-6 pt-2 space-y-4 ${th.mobileMenu}`}>
                        <a href="#features" className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Features</a>
                        <a href="#games"    className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Games</a>
                        <a href="#how"      className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>How It Works</a>
                        <a href="#install"  className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Install</a>
                        <a href="#upcoming" className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Upcoming</a>
                        <button
                            onClick={() => { setMobileMenuOpen(false); navigate(ROUTES.SIGN_IN) }}
                            className="w-full bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold py-3 rounded-xl cursor-pointer"
                        >
                            Get Started
                        </button>
                    </div>
                )}
            </nav>

            {/* ============== HERO ============== */}
            <section className="relative pt-32 pb-20 md:pt-44 md:pb-32 overflow-hidden">
                {/* Ambient background blobs */}
                <div className="absolute inset-0 -z-10 overflow-hidden">
                    <div className={`absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full blur-[120px] anim-float ${isDark ? 'bg-indigo-700/20' : 'bg-indigo-400/15'}`} />
                    <div className={`absolute top-20 right-0 w-[400px] h-[400px] rounded-full blur-[100px] anim-float delay-2 ${isDark ? 'bg-violet-600/15' : 'bg-violet-400/10'}`} />
                    <div className={`absolute bottom-0 left-1/3 w-[350px] h-[350px] rounded-full blur-[100px] anim-float delay-4 ${isDark ? 'bg-cyan-600/10' : 'bg-cyan-400/10'}`} />
                </div>

                <div className="max-w-7xl mx-auto px-6 flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
                    {/* Left — Text */}
                    <div className="flex-1 text-center lg:text-left space-y-8">
                        <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm text-indigo-400 anim-fade ${th.glass}`}>
                            <Sparkles size={14} />
                            <span>Now with 10+ in-call games</span>
                        </div>

                        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-[1.08] tracking-tight">
                            <span className={th.shimmer}>Chat. Video.</span>
                            <br />
                            <span className="bg-gradient-to-r from-indigo-400 via-violet-400 to-cyan-400 bg-clip-text text-transparent anim-gradient">
                                Play.
                            </span>
                        </h1>

                        <p className={`text-lg sm:text-xl max-w-xl mx-auto lg:mx-0 leading-relaxed ${th.textSec}`}>
                            Oolo connects you with random people worldwide via crystal-clear video, real-time chat, and{' '}
                            <strong className={th.heroStrong}>10+ multiplayer games</strong> you can play right inside the call.
                        </p>

                        <div className="flex flex-col sm:flex-row items-center gap-4 justify-center lg:justify-start">
                            <button
                                onClick={() => navigate(ROUTES.SIGN_IN)}
                                className="group relative inline-flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-lg px-8 py-4 rounded-2xl transition-all hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 active:translate-y-0 cursor-pointer anim-glow"
                            >
                                <Play size={20} className="fill-white" />
                                Start Connecting
                                <ArrowRight size={18} className="transition-transform group-hover:translate-x-1" />
                            </button>
                            <a
                                href="#features"
                                className={`inline-flex items-center gap-2 transition-colors text-sm font-medium ${th.textSec} ${isDark ? 'hover:text-white' : 'hover:text-gray-900'}`}
                            >
                                Learn more
                                <ChevronDown size={16} className="anim-bounce" />
                            </a>
                        </div>

                        {/* Mini stats */}
                        <div className={`flex items-center gap-8 justify-center lg:justify-start pt-4 text-sm ${th.textMut}`}>
                            <div className="flex items-center gap-2">
                                <Globe size={16} className="text-indigo-400" />
                                <span>50+ countries</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Lock size={16} className="text-emerald-400" />
                                <span>End-to-end encrypted</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Zap size={16} className="text-amber-400" />
                                <span>Instant match</span>
                            </div>
                        </div>
                    </div>

                    {/* Right — Visual */}
                    <div className="flex-1 relative flex items-center justify-center">
                        {/* Decorative ring */}
                        <div className="absolute w-[340px] h-[340px] md:w-[420px] md:h-[420px] rounded-full border border-indigo-500/10 anim-spin-slow" />
                        <div className="absolute w-[380px] h-[380px] md:w-[470px] md:h-[470px] rounded-full border border-violet-500/5 anim-spin-slow" style={{ animationDirection: 'reverse', animationDuration: '30s' }} />

                        {/* Main hero: video loop + poster (WebP) for fast LCP; GIF replaced for perf */}
                        <div className="relative z-10 w-[280px] h-[280px] md:w-[360px] md:h-[360px] rounded-3xl overflow-hidden shadow-2xl shadow-indigo-900/40 anim-float">
                            <video
                                className="w-full h-full object-cover"
                                poster="/images/animated.webp"
                                width={720}
                                height={402}
                                autoPlay
                                muted
                                loop
                                playsInline
                                preload="auto"
                                aria-label="Oolo in action"
                            >
                                <source src="/images/hero-loop.webm" type="video/webm" />
                                <source src="/images/hero-loop.mp4" type="video/mp4" />
                            </video>
                            <div className={`absolute inset-0 bg-gradient-to-t ${th.overlayGrad} via-transparent to-transparent pointer-events-none`} />
                        </div>

                        {/* Floating cards */}
                        <div className={`absolute -top-8 -right-4 md:-top-9 md:-right-8 z-20 rounded-2xl px-4 py-3 flex items-center gap-3 anim-float delay-1 shadow-lg ${th.glass}`}>
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-emerald-500 to-green-500 flex items-center justify-center">
                                <Shield size={18} className="text-white" />
                            </div>
                            <div>
                                <div className="text-xs font-bold">Secure</div>
                                <div className={`text-[10px] ${th.textSec}`}>Google SSO</div>
                            </div>
                        </div>

                        <div className={`absolute -bottom-4 -left-4 md:-bottom-6 md:-left-8 z-20 rounded-2xl px-4 py-3 flex items-center gap-3 anim-float delay-3 shadow-lg ${th.glass}`}>
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
                                <Gamepad2 size={18} className="text-white" />
                            </div>
                            <div>
                                <div className="text-xs font-bold">10+ Games</div>
                                <div className={`text-[10px] ${th.textSec}`}>In-call fun</div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ============== STATS BAR ============== */}
            <section ref={statsRef.ref}>
                <div className="max-w-5xl mx-auto px-6">
                    <div className={`${th.glass} rounded-3xl p-8 md:p-12 grid grid-cols-2 md:grid-cols-4 gap-8 text-center transition-all duration-700 ${statsRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        {[
                            { value: onlineCount || 150, label: 'Online Now', color: 'text-green-400' },
                            { value: 50,  label: 'Countries', suffix: '+', color: 'text-indigo-400' },
                            { value: 10,  label: 'Games',     suffix: '+', color: 'text-orange-400' },
                            { value: 99,  label: 'Uptime',    suffix: '%', color: 'text-cyan-400' },
                        ].map((s, i) => (
                            <div key={i}>
                                <div className={`text-3xl md:text-4xl font-black ${s.color}`}>
                                    <AnimatedCounter end={s.value} suffix={s.suffix} />
                                </div>
                                <div className={`text-sm mt-1 ${th.textMut}`}>{s.label}</div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ============== FEATURES ============== */}
            <section id="features" className="py-24 md:py-36" ref={featRef.ref}>
                <div className="max-w-7xl mx-auto px-6">
                    <div className={`text-center mb-16 transition-all duration-700 ${featRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-block px-4 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-4">Features</span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Everything you need,{' '}
                            <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">built in</span>
                        </h2>
                        <p className={`mt-4 max-w-2xl mx-auto text-lg ${th.textMut}`}>
                            No downloads, no plugins — just open Oolo and start connecting with the world.
                        </p>
                    </div>

                    <div className={`mb-16 flex justify-center transition-all duration-700 ${featRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`} style={{ animationDelay: '0.1s' }}>
                        <div className={`w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl shadow-indigo-900/20 border ${th.border}`}>
                            <picture>
                                <source srcSet="/images/website-demo-image.webp" type="image/webp" />
                                <img
                                    src="/images/website-demo-image.png"
                                    alt="Oolo — video call and in-call games"
                                    className="w-full h-auto object-contain"
                                    loading="lazy"
                                    decoding="async"
                                />
                            </picture>
                        </div>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {FEATURES.map((f, i) => (
                            <div
                                key={i}
                                className={`${th.glass} rounded-2xl p-7 card-hover group transition-all duration-700 ${featRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
                                style={{ animationDelay: `${i * 0.1}s` }}
                            >
                                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${f.gradient} flex items-center justify-center mb-5 shadow-lg group-hover:scale-110 transition-transform`}>
                                    <f.icon size={22} className="text-white" />
                                </div>
                                <h3 className="text-lg font-bold mb-2">{f.title}</h3>
                                <p className={`text-sm leading-relaxed ${th.textSec}`}>{f.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ============== GAMES SHOWCASE ============== */}
            <section id="games" className="py-24 md:py-32 relative overflow-hidden" ref={gamesRef.ref}>
                {/* subtle divider line between Features and Games */}
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-indigo-500/40 to-transparent -z-10" />
                {/* bg accent */}
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />
                    <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-indigo-700/5 blur-[120px]" />
                </div>

                <div className="max-w-7xl mx-auto px-6">
                    <div className={`flex flex-col lg:flex-row items-center gap-16 transition-all duration-700 ${gamesRef.visible ? '' : 'opacity-0'}`}>
                        {/* Left — Big visual */}
                        <div className={`flex-1 flex justify-center transition-all duration-700 ${gamesRef.visible ? 'anim-slide-left' : 'opacity-0 -translate-x-16'}`}>
                            <div className="relative">
                                <div className={`w-[300px] h-[300px] md:w-[400px] md:h-[400px] rounded-3xl overflow-hidden shadow-2xl shadow-indigo-900/30 border ${th.border}`}>
                                    <picture>
                                        <source srcSet="/images/chess-game.webp" type="image/webp" />
                                        <img
                                            src="/images/chess-game.png"
                                            alt="Oolo Games"
                                            className="w-full h-full object-contain"
                                            loading="lazy"
                                            decoding="async"
                                        />
                                    </picture>
                                </div>
                                {/* Floating badge */}
                                <div className="absolute -bottom-5 -right-5 bg-gradient-to-br from-orange-500 to-amber-500 rounded-2xl px-5 py-3 shadow-xl shadow-orange-500/20 flex items-center gap-2 text-white">
                                    <Trophy size={20} />
                                    <span className="font-bold text-sm">10+ Games</span>
                                </div>
                            </div>
                        </div>

                        {/* Right — Games list */}
                        <div className={`flex-1 transition-all duration-700 ${gamesRef.visible ? 'anim-slide-right' : 'opacity-0 translate-x-16'}`}>
                            <span className="inline-block px-4 py-1 rounded-full bg-orange-500/10 text-orange-400 text-xs font-semibold uppercase tracking-wider mb-4">In-Call Games</span>
                            <h2 className="text-4xl md:text-5xl font-black mb-4">
                                Play while you{' '}
                                <span className="bg-gradient-to-r from-orange-400 to-amber-400 bg-clip-text text-transparent">chat</span>
                            </h2>
                            <p className={`mb-8 max-w-md text-lg leading-relaxed ${th.textSec}`}>
                                Challenge your call partner to any of our built-in games — no setup required. Just pick one and play!
                            </p>

                            <div className="grid grid-cols-2 gap-3">
                                {GAMES.map((g, i) => (
                                    <div
                                        key={i}
                                        className={`${th.glass} rounded-xl px-4 py-3 flex items-center gap-3 card-hover group cursor-default`}
                                        style={{ animationDelay: `${i * 0.05}s` }}
                                    >
                                        <span className="text-xl">{g.emoji}</span>
                                        <span className={`text-sm font-medium transition-colors ${th.cardText} ${th.cardHover}`}>{g.name}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ============== HOW IT WORKS ============== */}
            <section id="how" className="py-24 md:py-36 relative overflow-hidden" ref={stepsRef.ref}>
                {/* subtle divider lines between sections */}
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-cyan-500/30 to-transparent" />
                    <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-cyan-600/5 blur-[120px]" />
                </div>
                <div className="max-w-5xl mx-auto px-6">
                    <div className={`text-center mb-16 transition-all duration-700 ${stepsRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-block px-4 py-1 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-4">How It Works</span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Ready in{' '}
                            <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">seconds</span>
                        </h2>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
                        {STEPS.map((s, i) => (
                            <div
                                key={i}
                                className={`relative ${th.glass} rounded-2xl p-7 card-hover transition-all duration-700 ${stepsRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
                                style={{ animationDelay: `${i * 0.15}s` }}
                            >
                                <span className={`text-5xl font-black absolute top-4 right-5 select-none ${th.textGhost}`}>{s.num}</span>
                                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500 to-blue-500 flex items-center justify-center mb-5 text-sm font-bold text-white">
                                    {s.num}
                                </div>
                                <h3 className="text-lg font-bold mb-2">{s.title}</h3>
                                <p className={`text-sm leading-relaxed ${th.textSec}`}>{s.desc}</p>
                                {i < STEPS.length - 1 && (
                                    <ChevronRight className={`hidden lg:block absolute -right-4 top-1/2 -translate-y-1/2 ${th.textDim}`} size={20} />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ============== INSTALL PWA ============== */}
            <section id="install" className="py-24 md:py-36 relative overflow-hidden" ref={pwaRef.ref}>
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />
                    <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-indigo-600/5 blur-[120px]" />
                </div>
                <div className="max-w-7xl mx-auto px-6">
                    <div className={`flex flex-col lg:flex-row items-center gap-14 lg:gap-20 ${pwaRef.visible ? '' : 'opacity-0'}`}>
                        <div className={`flex-1 w-full max-w-xl transition-all duration-700 ${pwaRef.visible ? 'anim-slide-left' : 'opacity-0 -translate-x-16'}`}>
                            <span className="inline-block px-4 py-1 rounded-full bg-indigo-500/10 text-indigo-400 text-xs font-semibold uppercase tracking-wider mb-4">
                                Progressive Web App
                            </span>
                            <h2 className="text-4xl md:text-5xl font-black mb-4">
                                Install Oolo{' '}
                                <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">
                                    as an App
                                </span>
                            </h2>
                            <p className={`mb-8 text-lg leading-relaxed ${th.textSec}`}>
                                Enjoy a seamless, fullscreen experience across all your devices. Install it on <strong>iOS</strong> and <strong>Android</strong>, or pin it to your desktop (Mac/Windows) for one-click access.
                            </p>
                            {pwaAlreadyInstalled ? (
                                <p
                                    className={`mb-8 rounded-2xl border px-5 py-4 text-base font-semibold leading-relaxed ${isDark ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200' : 'border-emerald-200 bg-emerald-50 text-emerald-900'}`}
                                    role="status"
                                >
                                    You have already installed Oolo as an App
                                </p>
                            ) : (
                                <button
                                    type="button"
                                    onClick={() => void handleInstallOrShare()}
                                    className={`mb-8 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-8 py-3.5 text-base font-bold text-white shadow-lg shadow-indigo-500/25 transition-all hover:from-indigo-500 hover:to-violet-500 hover:shadow-indigo-500/35 ${pwaInstallable ? `ring-2 ring-indigo-400/60 ring-offset-2 ${isDark ? 'ring-offset-[#09090f]' : 'ring-offset-[#f4f6ff]'}` : ''}`}
                                    aria-label="Install Oolo as an app"
                                >
                                    <Smartphone size={20} aria-hidden />
                                    Install
                                </button>
                            )}
                        </div>
                        <div className={`flex-1 flex w-full justify-center transition-all duration-700 ${pwaRef.visible ? 'anim-slide-right' : 'opacity-0 translate-x-16'}`}>
                            <div className="relative w-full max-w-[340px] md:max-w-[400px]">
                                <div className={`overflow-hidden rounded-3xl border ${th.border}`}>
                                    <img
                                        src="/images/pwa-phone-demo-img.webp"
                                        alt="Installing Oolo as a PWA on a phone — add to home screen"
                                        className="h-auto w-full object-cover"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-gradient-to-br from-indigo-600/15 to-violet-600/15 blur-2xl" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ============== UPCOMING ============== */}
            <section id="upcoming" className="py-24 md:py-32 relative overflow-hidden" ref={upcomingRef.ref}>
                {/* subtle divider line above Upcoming */}
                <div className="absolute inset-0 -z-10 pointer-events-none">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                    <div
                        className={`absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent to-transparent ${isDark ? 'via-white/20' : 'via-gray-400/45'}`}
                    />
                </div>
                <div className="max-w-5xl mx-auto px-6">
                    <div className={`text-center mb-16 transition-all duration-700 ${upcomingRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-block px-4 py-1 rounded-full bg-violet-500/10 text-violet-400 text-xs font-semibold uppercase tracking-wider mb-4">Coming Soon</span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            What&apos;s{' '}
                            <span className="bg-gradient-to-r from-violet-400 to-pink-400 bg-clip-text text-transparent">next</span>
                        </h2>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {UPCOMING.map((u, i) => (
                            <div
                                key={i}
                                className={`${th.glass} rounded-2xl p-7 card-hover group transition-all duration-700 ${upcomingRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
                                style={{ animationDelay: `${i * 0.1}s` }}
                            >
                                <div className={`w-12 h-12 rounded-xl bg-gradient-to-br ${u.gradient} flex items-center justify-center mb-5 shadow-lg group-hover:scale-110 transition-transform`}>
                                    <u.icon size={22} className="text-white" strokeWidth={2} />
                                </div>
                                <h3 className="text-lg font-bold mb-2">{u.title}</h3>
                                <p className={`text-sm leading-relaxed ${th.textSec}`}>{u.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ============== SAFETY ============== */}
            <section className="py-24 md:py-32 relative overflow-hidden" ref={safetyRef.ref}>
                <div className="max-w-4xl mx-auto px-6">
                    <div className={`text-center mb-12 transition-all duration-700 ${safetyRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-block px-4 py-1 rounded-full bg-emerald-500/10 text-emerald-400 text-xs font-semibold uppercase tracking-wider mb-4">
                            Trust & safety
                        </span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Safety{' '}
                            <span className="bg-gradient-to-r from-emerald-400 to-green-400 bg-clip-text text-transparent">first</span>
                        </h2>
                    </div>
                    <div
                        className={`${th.glass} rounded-3xl p-10 md:p-14 transition-all duration-700 ${safetyRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
                        style={{ animationDelay: '0.1s' }}
                    >
                        <div className="flex items-center gap-3 mb-6">
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-500 to-green-500 flex items-center justify-center">
                                <Shield size={22} className="text-white" />
                            </div>
                            <h3 className="text-xl md:text-2xl font-bold">Before you connect</h3>
                        </div>
                        <div className="grid sm:grid-cols-2 gap-6">
                            {[
                                'Never share passwords, financial info, or private addresses.',
                                'End the call immediately if someone makes you uncomfortable.',
                                'Use the report button whenever something feels unsafe.',
                                'You must be 18+ to use this platform.',
                            ].map((tip, i) => (
                                <div key={i} className="flex items-start gap-3">
                                    <div className="mt-1 w-5 h-5 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                                        <div className="w-2 h-2 rounded-full bg-emerald-400" />
                                    </div>
                                    <p className={`text-sm leading-relaxed ${th.safetyDot}`}>{tip}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* ============== APP PREVIEW / CTA ============== */}
            <section className="py-24 md:py-32 relative overflow-hidden">
                <div className="absolute inset-0 -z-10 pointer-events-none">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-indigo-500/30 to-transparent" />
                </div>
                <div className="max-w-6xl mx-auto px-6 flex flex-col items-center text-center gap-10">
                    <div className="relative">
                        <div className={`w-[260px] h-[260px] md:w-[340px] md:h-[340px] rounded-[2rem] overflow-hidden shadow-2xl shadow-indigo-800/30 border ${th.border} anim-float`}>
                            <picture>
                                <source srcSet="/images/image.webp" type="image/webp" />
                                <img
                                    src="/images/image.png"
                                    alt="Oolo Preview"
                                    className="w-full h-full object-cover"
                                    loading="lazy"
                                    decoding="async"
                                />
                            </picture>
                        </div>
                        <div className="absolute -inset-8 rounded-[3rem] bg-gradient-to-br from-indigo-600/20 to-violet-600/20 blur-2xl -z-10" />
                    </div>
                    <h2 className="text-4xl md:text-5xl font-black max-w-2xl">
                        Your next conversation is{' '}
                        <span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">one click away</span>
                    </h2>
                    <p className={`max-w-xl text-lg ${th.textSec}`}>
                        Join thousands of people already connecting, chatting, and playing on Oolo. Safe, fun, and completely free.
                    </p>
                    <button
                        onClick={() => navigate(ROUTES.SIGN_IN)}
                        className="group inline-flex items-center gap-3 bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white font-bold text-lg px-10 py-5 rounded-2xl transition-all hover:shadow-xl hover:shadow-indigo-500/30 hover:-translate-y-0.5 cursor-pointer"
                    >
                        <Play size={22} className="fill-white" />
                        Start Now — It&apos;s Free
                        <ArrowRight size={20} className="transition-transform group-hover:translate-x-1" />
                    </button>
                </div>
            </section>

            {/* ============== FOOTER ============== */}
            <footer className={`border-t pt-8 pb-6 ${th.footerBorder}`}>
                <div className="max-w-7xl mx-auto px-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                        <div className="flex items-center gap-3">
                            <picture>
                                <source srcSet="/images/image3.webp" type="image/webp" />
                                <img
                                    src="/images/image3.png"
                                    alt="Oolo"
                                    className="w-8 h-8 rounded-lg"
                                    loading="eager"
                                    decoding="async"
                                />
                            </picture>
                            <span className="text-lg font-bold">Oolo</span>
                            <span className={`text-sm ${th.textDim}`}>— Chat · Video · Play</span>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 w-full md:w-auto">
                            <div className={`flex flex-wrap items-center justify-center gap-5 text-xs ${th.textDim}`}>
                                <Link to={ROUTES.TERMS} className={`transition-colors cursor-pointer ${isDark ? 'hover:text-gray-300' : 'hover:text-gray-600'}`}>Terms of Service</Link>
                                <Link to={ROUTES.PRIVACY} className={`transition-colors cursor-pointer ${isDark ? 'hover:text-gray-300' : 'hover:text-gray-600'}`}>Privacy Policy</Link>
                                <Link to={ROUTES.SAFETY} className={`transition-colors cursor-pointer ${isDark ? 'hover:text-gray-300' : 'hover:text-gray-600'}`}>Safety & Guidelines</Link>
                                <Link to={ROUTES.HELP} className={`transition-colors cursor-pointer ${isDark ? 'hover:text-gray-300' : 'hover:text-gray-600'}`}>Help Center</Link>
                                <Link to={ROUTES.SUGGESTIONS} className={`transition-colors cursor-pointer ${isDark ? 'hover:text-gray-300' : 'hover:text-gray-600'}`}>Suggestions</Link>
                            </div>
                            <p className={`text-xs ${th.textDim} flex-shrink-0`}>© {new Date().getFullYear()} Oolo. All rights reserved.</p>
                        </div>
                    </div>
                </div>
            </footer>
        </div>
    )
}
