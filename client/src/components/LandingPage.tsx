import React, { useEffect, useRef, useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useTheme } from '../context/ThemeContext'
import { useFullscreen } from '../context/FullscreenContext'
import { useApp } from '../context/AppContext'
import { ROUTES } from '../routes'
import {
    Video,
    MessageCircle,
    Gamepad2,
    Shield,
    Moon,
    Sun,
    Maximize2,
    Minimize2,
    Smartphone,
    Globe,
    ChevronRight,
    Play,
    Zap,
    Lock,
    Palette,
    ArrowRight,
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
    Sparkles,
    ShieldAlert,
    Users,
    Globe2,
    BarChart3,
    Crown,
} from 'lucide-react'

/** Replace handles with your public profiles when ready */
const FOOTER_SOCIAL_URLS = {
    instagram: 'https://www.instagram.com/oolo',
    x: 'https://x.com/oolo',
    reddit: 'https://www.reddit.com/r/oolo',
    youtube: 'https://www.youtube.com/@oolo',
    facebook: 'https://www.facebook.com/oolo',
} as const

const footerSocialIconClass = 'h-[22px] w-[22px] shrink-0'

function FooterInstagramIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <path
                d="M17.8298 5.07031C17.1698 5.07031 16.5098 5.62031 16.5098 6.39031C16.5098 7.16031 17.0598 7.71031 17.8298 7.71031C18.5998 7.71031 19.1498 7.16031 19.1498 6.39031C19.0398 5.62031 18.4898 5.07031 17.8298 5.07031Z"
                fill="currentColor"
            />
            <path
                d="M11.9999 6.71875C9.02986 6.71875 6.60986 9.13875 6.60986 12.1088C6.60986 15.0787 9.02986 17.4987 11.9999 17.4987C14.9699 17.4987 17.3899 15.0787 17.3899 12.1088C17.4999 9.13875 15.0799 6.71875 11.9999 6.71875ZM11.9999 15.6287C10.1299 15.6287 8.47986 14.0887 8.47986 12.1088C8.47986 10.2388 10.0199 8.58875 11.9999 8.58875C13.8699 8.58875 15.5199 10.1288 15.5199 12.1088C15.5199 14.0887 13.9799 15.6287 11.9999 15.6287Z"
                fill="currentColor"
            />
            <path
                d="M16.4 1H7.6C3.97 1 1 3.97 1 7.6V16.4C1 20.03 3.97 23 7.6 23H16.4C20.03 23 23 20.03 23 16.4V7.6C23 3.97 20.03 1 16.4 1ZM20.91 16.4C20.91 18.93 18.82 20.91 16.4 20.91H7.6C5.07 20.91 3.09 18.82 3.09 16.4V7.6C3.09 5.07 5.18 3.09 7.6 3.09H16.4C18.93 3.09 20.91 5.18 20.91 7.6V16.4Z"
                fill="currentColor"
            />
        </svg>
    )
}

function FooterXIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <path
                d="M18.5372 2.30762H21.7588L14.7223 10.5181L23 21.6922H16.5202L11.4413 14.9169L5.6369 21.6922H2.41069L9.93546 12.9086L2 2.30762H8.64407L13.2301 8.50044L18.5372 2.30762ZM17.4055 19.7258H19.1897L7.6721 4.17152H5.75554L17.4055 19.7258Z"
                fill="currentColor"
            />
        </svg>
    )
}

function FooterRedditIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <path
                d="M9.33871 14.4194C8.66129 14.4194 8.12903 13.8871 8.12903 13.2097C8.12903 12.5806 8.66129 12 9.33871 12C10.0161 12 10.5484 12.5806 10.5484 13.2097C10.5484 13.8871 10.0161 14.4194 9.33871 14.4194ZM24 12C24 18.629 18.629 24 12 24C5.37097 24 0 18.629 0 12C0 5.37097 5.37097 0 12 0C18.629 0 24 5.37097 24 12ZM17.5645 10.0161C17.129 10.0161 16.7419 10.2097 16.4032 10.5C15.3387 9.77419 13.8871 9.29032 12.2419 9.24194L13.1129 5.41935L15.7742 6.04839C15.7742 6.67742 16.3065 7.20968 16.9839 7.20968C17.6613 7.20968 18.1935 6.67742 18.1935 6.04839C18.1935 5.37097 17.6613 4.83871 16.9839 4.83871C16.5 4.83871 16.1129 5.08065 15.9194 5.46774L12.9194 4.83871C12.7742 4.79032 12.629 4.8871 12.629 5.03226L11.6613 9.24194C10.0645 9.29032 8.6129 9.77419 7.54839 10.5C7.25806 10.2097 6.82258 10.0161 6.3871 10.0161C4.69355 10.0161 4.16129 12.2903 5.66129 13.0645C5.6129 13.3065 5.6129 13.5484 5.6129 13.8387C5.6129 16.3548 8.46774 18.4355 12 18.4355C15.5323 18.4355 18.3871 16.3548 18.3871 13.8387C18.3871 13.5484 18.3387 13.3065 18.2903 13.0645C19.7903 12.2903 19.2581 10.0161 17.5645 10.0161ZM14.2258 15.629C13.3548 16.5484 10.5484 16.5 9.72581 15.629C9.62903 15.5323 9.43548 15.5323 9.29032 15.629C9.19355 15.7742 9.19355 15.9677 9.29032 16.0645C10.4032 17.1774 13.5484 17.1774 14.6613 16.0645C14.7581 15.9677 14.7581 15.7742 14.6613 15.629C14.5161 15.5323 14.371 15.5323 14.2258 15.629ZM14.6129 12C13.9355 12 13.4032 12.5806 13.4032 13.2097C13.4032 13.8871 13.9839 14.4194 14.6129 14.4194C15.2903 14.4194 15.8226 13.8871 15.8226 13.2097C15.8226 12.5806 15.2903 12 14.6129 12Z"
                fill="currentColor"
            />
        </svg>
    )
}

function FooterYoutubeIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <path
                fill="currentColor"
                d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"
            />
        </svg>
    )
}

function FooterFacebookIcon({ className }: { className?: string }) {
    return (
        <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
            <path
                fill="currentColor"
                d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
            />
        </svg>
    )
}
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
        gradient: 'from-blue-500 to-blue-400',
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
        gradient: 'from-blue-600 to-blue-400',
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

/** Matching, moderation, and premium tools (same cards as former “Upcoming”; section heading reframed). */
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
        gradient: 'from-blue-600 to-blue-500',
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
    const { isFullscreen, toggleBrowserFullscreen } = useFullscreen()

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
        navLink: isDark
            ? `relative inline-block rounded-sm pb-0.5 text-gray-400 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090f] after:pointer-events-none after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-gradient-to-r after:from-blue-500 after:to-cyan-400 after:transition-transform after:duration-300 after:ease-out after:content-[''] hover:after:scale-x-100 focus-visible:after:scale-x-100 active:scale-[0.97] motion-reduce:after:transition-none`
            : `relative inline-block rounded-sm pb-0.5 text-gray-500 transition-colors duration-200 hover:text-gray-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/45 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f6ff] after:pointer-events-none after:absolute after:left-0 after:bottom-0 after:h-[2px] after:w-full after:origin-left after:scale-x-0 after:rounded-full after:bg-gradient-to-r after:from-blue-600 after:to-cyan-500 after:transition-transform after:duration-300 after:ease-out after:content-[''] hover:after:scale-x-100 focus-visible:after:scale-x-100 active:scale-[0.97] motion-reduce:after:transition-none`,
        mobileMenu:  isDark ? 'bg-[#111118]/95 backdrop-blur-xl border-t border-white/5' : 'bg-white/95 backdrop-blur-xl border-t border-gray-200',
        mobileLink:  isDark ? 'text-gray-300 hover:text-white'  : 'text-gray-600 hover:text-gray-900',
        glass:       isDark ? 'glass'                            : 'glass-light',
        textSec:     isDark ? 'text-gray-400'   : 'text-gray-600',
        textMut:     isDark ? 'text-gray-500'   : 'text-gray-500',
        textDim:     isDark ? 'text-gray-600'   : 'text-gray-400',
        textGhost:   isDark ? 'text-white/[0.04]' : 'text-black/[0.04]',
        /** How-it-works step index — tinted watermark (cyan / sky, not neutral grey) */
        howStepNum:  isDark ? 'text-cyan-400/[0.45]' : 'text-cyan-600/[0.38]',
        border:       isDark ? 'border-white/5'  : 'border-gray-200',
        /** Footer strip — slightly darker than page bg */
        footerShell:  isDark
            ? 'bg-[#0a0a10] border-t border-white/[0.06]'
            : 'bg-[#e9edf8] border-t border-slate-300/25',
        footerHeading: isDark
            ? 'text-xs font-extrabold uppercase tracking-wider mb-4 text-gray-100'
            : 'text-xs font-extrabold uppercase tracking-wider mb-4 text-gray-900',
        footerCaption: isDark ? 'text-gray-400' : 'text-gray-600',
        footerTagline: isDark ? 'text-gray-500' : 'text-gray-600',
        cardText:    isDark ? 'text-gray-300'   : 'text-gray-700',
        cardHover:   isDark ? 'group-hover:text-white' : 'group-hover:text-gray-900',
        shimmer:     isDark ? 'shimmer-text'    : 'shimmer-text-light',
        /** CTA headline phrase — same shimmer motion as hero, different gradient */
        shimmerCta:  isDark ? 'shimmer-text-cta' : 'shimmer-text-cta-light',
        heroStrong:  isDark ? 'text-gray-200'   : 'text-gray-800',
        overlayGrad: isDark ? 'from-[#09090f]/70' : 'from-[#f4f6ff]/70',
        toggleBg: isDark
            ? 'border border-gray-600/45 hover:border-gray-500/55 bg-white/10 hover:bg-white/15 text-gray-300 shadow-sm'
            : 'border border-gray-400/65 hover:border-gray-500 bg-black/5 hover:bg-black/10 text-gray-700 shadow-sm',
        /** Theme switch — warm sun / cool moon glow (fullscreen uses toggleBg) */
        themeToggleBtn: isDark
            ? 'group relative cursor-pointer overflow-hidden p-2 rounded-xl border border-amber-400/30 bg-gradient-to-br from-amber-500/[0.14] via-orange-500/[0.09] to-amber-600/[0.07] text-amber-100 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.07)] transition-all duration-300 hover:border-amber-400/55 hover:from-amber-500/[0.22] hover:via-orange-500/[0.14] hover:to-amber-600/[0.12] hover:text-amber-50 hover:shadow-[0_0_28px_-8px_rgba(251,191,36,0.55)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/50 focus-visible:ring-offset-2 focus-visible:ring-offset-[#09090f]'
            : 'group relative cursor-pointer overflow-hidden p-2 rounded-xl border border-indigo-200/90 bg-gradient-to-br from-indigo-50 via-violet-50/90 to-indigo-100/80 text-indigo-700 shadow-sm transition-all duration-300 hover:border-indigo-300 hover:from-indigo-100 hover:via-violet-100 hover:to-indigo-50 hover:text-indigo-900 hover:shadow-[0_0_28px_-8px_rgba(99,102,241,0.4)] active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/55 focus-visible:ring-offset-2 focus-visible:ring-offset-[#f4f6ff]',
        safetyDot:   isDark ? 'text-gray-300'   : 'text-gray-700',
        /** Emphasis for critical words in safety tips */
        safetyKey:   isDark ? 'font-semibold text-emerald-300' : 'font-semibold text-emerald-800',
    }

    const safetyTipBodies: React.ReactNode[] = [
        <>
            Never share <strong className={th.safetyKey}>passwords</strong>,{' '}
            <strong className={th.safetyKey}>financial info</strong>, or private addresses.
        </>,
        <>
            End the call immediately if someone makes you <strong className={th.safetyKey}>uncomfortable</strong>.
        </>,
        <>
            Use the <strong className={th.safetyKey}>report button</strong> whenever something feels{' '}
            <strong className={th.safetyKey}>unsafe</strong>.
        </>,
        <>
            You must be <strong className={th.safetyKey}>18+</strong> to use this platform.
        </>,
    ]

    /* ---------- reusable section observer ---------- */
    const featRef     = useOnScreen()
    const gamesRef    = useOnScreen()
    const stepsRef    = useOnScreen()
    const pwaRef      = useOnScreen()
    const whatsNewRef = useOnScreen()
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
          0%,100% { box-shadow: 0 0 20px 2px rgba(37,99,235,.3); }
          50%     { box-shadow: 0 0 40px 8px rgba(37,99,235,.5); }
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

        @keyframes how-chevron-drift {
          0%, 100% { transform: translateX(0); opacity: .85; }
          50% { transform: translateX(5px); opacity: 1; }
        }
        .how-chevron-drift {
          animation: how-chevron-drift 2.2s ease-in-out infinite;
        }
        .how-chev-wrap:hover .how-chevron-drift {
          animation-duration: 0.75s;
        }
        @media (prefers-reduced-motion: reduce) {
          .how-chevron-drift { animation: none; }
          .how-chev-wrap:hover .how-chevron-drift { animation: none; }
          .shimmer-text-cta,
          .shimmer-text-cta-light {
            animation: none;
            background-position: 50% 50%;
          }
        }

        .delay-1 { animation-delay: .1s; }
        .delay-2 { animation-delay: .2s; }
        .delay-3 { animation-delay: .3s; }
        .delay-4 { animation-delay: .4s; }
        .delay-5 { animation-delay: .5s; }
        .delay-6 { animation-delay: .6s; }

        .shimmer-text {
          background: linear-gradient(90deg, #fff 0%, #93c5fd 50%, #fff 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .shimmer-text-light {
          background: linear-gradient(90deg, #172554 0%, #2563eb 50%, #172554 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .shimmer-text-cta {
          background: linear-gradient(90deg, #c7d2fe 0%, #f472b6 50%, #c7d2fe 100%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          animation: shimmer 3s linear infinite;
        }
        .shimmer-text-cta-light {
          background: linear-gradient(90deg, #3730a3 0%, #db2777 50%, #3730a3 100%);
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

        .footer-nav-link {
          position: relative;
          display: inline-block;
          padding-bottom: 0.125rem;
        }
        .footer-nav-link::before {
          content: "";
          position: absolute;
          bottom: 0;
          left: 0;
          width: 100%;
          height: 1px;
          background-color: ${isDark ? '#e5e7eb' : '#131313'};
          transition: transform 0.735s cubic-bezier(0.625, 0.05, 0, 1);
          transform-origin: right;
          transform: scaleX(0) rotate(0.001deg);
        }
        .footer-nav-link:hover::before {
          transform-origin: left;
          transform: scaleX(1) rotate(0.001deg);
        }
      `}</style>

            {/* ============== NAVBAR ============== */}
            <nav
                className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${scrolled ? th.navScrolled : th.navBase}`}
            >
                <div className="max-w-7xl mx-auto flex items-center justify-between px-6 py-4">
                    {/* Logo */}
                    <Link to={ROUTES.HOME} className="flex items-center gap-3 cursor-pointer">
                        <img
                            src="/images/logo-icon-removed-bg.webp"
                            alt="Oolo"
                            className="h-10 w-10 flex-shrink-0 rounded-xl object-contain"
                            loading="eager"
                            decoding="async"
                        />
                        <span className="text-xl font-extrabold tracking-tight">Oolo</span>
                    </Link>

                    {/* Desktop links */}
                    <div className={`hidden min-[850px]:flex items-center gap-8 text-sm ${th.textSec}`}>
                        <a href="#features" className={th.navLink}>Features</a>
                        <a href="#games"    className={th.navLink}>Games</a>
                        <a href="#how"      className={th.navLink}>How It Works</a>
                        <a href="#install"   className={th.navLink}>Install</a>
                        <a href="#whats-new" className={th.navLink}>What&apos;s new</a>
                    </div>

                    {/* Desktop CTA */}
                    <div className="hidden min-[850px]:flex items-center gap-3">
                        {onlineCount > 0 && (
                            <div className={`flex items-center gap-2 text-sm mr-2 ${th.textSec}`}>
                                <span className="relative flex h-2.5 w-2.5">
                                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-green-500"></span>
                                </span>
                                {onlineCount.toLocaleString()} online
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => void toggleBrowserFullscreen()}
                            className={`p-2 rounded-xl transition-all cursor-pointer ${th.toggleBg}`}
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                            title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
                        >
                            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                        </button>

                        {/* Theme toggle */}
                        <button
                            onClick={toggleTheme}
                            type="button"
                            className={th.themeToggleBtn}
                            aria-label="Toggle theme"
                        >
                            {isDark ? (
                                <Sun size={18} className="transition-transform duration-300 ease-out group-hover:rotate-45" aria-hidden />
                            ) : (
                                <Moon size={18} className="transition-transform duration-300 ease-out group-hover:-rotate-12" aria-hidden />
                            )}
                        </button>

                        <button
                            onClick={() => navigate(ROUTES.SIGN_IN)}
                            className="bg-blue-600 text-white font-semibold text-sm px-6 py-2.5 rounded-xl cursor-pointer"
                        >
                            Get Started
                        </button>
                    </div>

                    {/* Mobile: fullscreen + theme toggle + hamburger */}
                    <div className="flex min-[850px]:hidden items-center gap-2">
                        <button
                            type="button"
                            onClick={() => void toggleBrowserFullscreen()}
                            className={`p-2 rounded-xl transition-all cursor-pointer ${th.toggleBg}`}
                            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                            title={isFullscreen ? 'Exit fullscreen (Esc)' : 'Fullscreen'}
                        >
                            {isFullscreen ? <Minimize2 size={18} /> : <Maximize2 size={18} />}
                        </button>
                        <button
                            type="button"
                            onClick={toggleTheme}
                            className={th.themeToggleBtn}
                            aria-label="Toggle theme"
                        >
                            {isDark ? (
                                <Sun size={18} className="transition-transform duration-300 ease-out group-hover:rotate-45" aria-hidden />
                            ) : (
                                <Moon size={18} className="transition-transform duration-300 ease-out group-hover:-rotate-12" aria-hidden />
                            )}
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
                    <div className={`min-[850px]:hidden px-6 pb-6 pt-2 space-y-4 ${th.mobileMenu}`}>
                        <a href="#features" className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Features</a>
                        <a href="#games"    className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Games</a>
                        <a href="#how"      className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>How It Works</a>
                        <a href="#install"   className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>Install</a>
                        <a href="#whats-new" className={`block py-2 ${th.mobileLink}`} onClick={() => setMobileMenuOpen(false)}>What&apos;s new</a>
                        <button
                            onClick={() => { setMobileMenuOpen(false); navigate(ROUTES.SIGN_IN) }}
                            className="w-full bg-blue-600 text-white font-semibold py-3 rounded-xl cursor-pointer"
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
                    <div className={`absolute -top-32 -left-32 w-[500px] h-[500px] rounded-full blur-[120px] anim-float ${isDark ? 'bg-blue-700/20' : 'bg-blue-400/15'}`} />
                    <div className={`absolute top-20 right-0 w-[400px] h-[400px] rounded-full blur-[100px] anim-float delay-2 ${isDark ? 'bg-blue-600/15' : 'bg-blue-400/10'}`} />
                    <div className={`absolute bottom-0 left-1/3 w-[350px] h-[350px] rounded-full blur-[100px] anim-float delay-4 ${isDark ? 'bg-cyan-600/10' : 'bg-cyan-400/10'}`} />
                </div>

                <div className="max-w-7xl mx-auto px-6 flex flex-col lg:flex-row items-center gap-12 lg:gap-20">
                    {/* Left — Text */}
                    <div className="flex-1 text-center lg:text-left space-y-8">
                        <div className={`inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm text-blue-400 anim-fade ${th.glass}`}>
                            <Gamepad2 size={14} aria-hidden />
                            <span>Now with 10+ in-call games</span>
                        </div>

                        <h1 className="text-5xl sm:text-6xl lg:text-7xl font-black leading-[1.08] tracking-tight">
                            <span className={th.shimmer}>Chat. Video.</span>
                            <br />
                            <span className="bg-gradient-to-r from-blue-400 via-blue-500 to-blue-600 bg-clip-text text-transparent anim-gradient">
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
                                className="inline-flex items-center gap-3 bg-blue-600 text-white font-bold text-lg px-8 py-4 rounded-2xl cursor-pointer"
                            >
                                <Play size={20} className="fill-white" />
                                Start Connecting
                                <ArrowRight size={18} />
                            </button>
                            <a
                                href="#features"
                                className={`inline-flex items-center gap-2 transition-colors text-sm font-medium ${th.textSec} ${isDark ? 'hover:text-white' : 'hover:text-gray-900'}`}
                            >
                                Learn more
                                <ChevronDown size={16} className="anim-bounce" />
                            </a>
                        </div>

                        {/* Mini stats — pills */}
                        <div className="flex flex-wrap items-center gap-3 justify-center lg:justify-start pt-4 mb-6 md:mb-8 text-sm">
                            <div className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 ${th.glass} ${th.textSec}`}>
                                <Globe size={16} className="text-blue-400 shrink-0" aria-hidden />
                                <span>50+ countries</span>
                            </div>
                            <div className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 ${th.glass} ${th.textSec}`}>
                                <Lock size={16} className="text-emerald-400 shrink-0" aria-hidden />
                                <span>End-to-end encrypted</span>
                            </div>
                            <div className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 ${th.glass} ${th.textSec}`}>
                                <Zap size={16} className="text-amber-400 shrink-0" aria-hidden />
                                <span>Instant match</span>
                            </div>
                        </div>
                    </div>

                    {/* Right — Visual */}
                    <div className="flex-1 relative flex items-center justify-center">
                        {/* Decorative ring */}
                        <div className="absolute w-[340px] h-[340px] md:w-[420px] md:h-[420px] rounded-full border border-blue-500/10 anim-spin-slow" />
                        <div className="absolute w-[380px] h-[380px] md:w-[470px] md:h-[470px] rounded-full border border-blue-500/5 anim-spin-slow" style={{ animationDirection: 'reverse', animationDuration: '30s' }} />

                        {/* Main hero: video loop + poster (WebP) for fast LCP; GIF replaced for perf */}
                        <div className="relative z-10 w-[280px] h-[280px] md:w-[360px] md:h-[360px] rounded-3xl overflow-hidden shadow-2xl shadow-blue-900/40 anim-float">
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
                            { value: 50,  label: 'Countries', suffix: '+', color: 'text-blue-400' },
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
                        <span className="inline-block px-4 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">Features</span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Everything you need,{' '}
                            <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">built in</span>
                        </h2>
                        <p className={`mt-4 max-w-2xl mx-auto text-lg ${th.textMut}`}>
                            No downloads, no plugins — just open Oolo and start connecting with the world.
                        </p>
                    </div>

                    <div className={`mb-16 flex justify-center transition-all duration-700 ${featRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`} style={{ animationDelay: '0.1s' }}>
                        <div className={`w-full max-w-4xl rounded-2xl overflow-hidden shadow-2xl shadow-blue-900/20 border ${th.border}`}>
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
                <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/40 to-transparent -z-10" />
                {/* bg accent */}
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                    <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-blue-700/5 blur-[120px]" />
                </div>

                <div className="max-w-7xl mx-auto px-6">
                    <div className={`flex flex-col lg:flex-row items-center gap-16 transition-all duration-700 ${gamesRef.visible ? '' : 'opacity-0'}`}>
                        {/* Left — Big visual */}
                        <div className={`flex-1 flex justify-center transition-all duration-700 ${gamesRef.visible ? 'anim-slide-left' : 'opacity-0 -translate-x-16'}`}>
                            <div className="relative">
                                <div className={`w-[300px] h-[300px] md:w-[400px] md:h-[400px] rounded-3xl overflow-hidden shadow-2xl shadow-blue-900/30 border ${th.border}`}>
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
                <div className="max-w-7xl mx-auto px-6">
                    <div className={`text-center mb-16 transition-all duration-700 ${stepsRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-block px-4 py-1 rounded-full bg-cyan-500/10 text-cyan-400 text-xs font-semibold uppercase tracking-wider mb-4">How It Works</span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Ready in{' '}
                            <span className="bg-gradient-to-r from-cyan-400 to-blue-400 bg-clip-text text-transparent">seconds</span>
                        </h2>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-x-12 lg:gap-y-6">
                        {STEPS.map((s, i) => (
                            <div
                                key={i}
                                className={`relative ${th.glass} rounded-2xl p-7 card-hover transition-all duration-700 ${stepsRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
                                style={{ animationDelay: `${i * 0.15}s` }}
                            >
                                <div
                                    className={`w-full text-5xl font-black leading-none tabular-nums mb-4 select-none ${th.howStepNum}`}
                                    aria-hidden
                                >
                                    {s.num}
                                </div>
                                <h3 className="w-full text-lg font-bold mb-2">{s.title}</h3>
                                <p className={`w-full text-sm leading-relaxed ${th.textSec}`}>{s.desc}</p>
                                {i < STEPS.length - 1 && (
                                    <span
                                        className={`how-chev-wrap group hidden lg:flex absolute top-1/2 left-[calc(100%+1.5rem)] z-10 h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-default items-center justify-center rounded-full border transition-all duration-300 hover:scale-110 ${th.border} ${isDark ? 'bg-white/[0.06] hover:border-cyan-400/35 hover:bg-cyan-500/10 hover:shadow-[0_0_20px_-4px_rgba(34,211,238,0.35)]' : 'bg-white/80 hover:border-cyan-500/40 hover:bg-cyan-50 hover:shadow-[0_0_20px_-4px_rgba(6,182,212,0.25)]'}`}
                                        aria-hidden
                                    >
                                        <ChevronRight
                                            className={`how-chevron-drift transition-colors duration-300 ${th.textDim} ${isDark ? 'group-hover:text-cyan-300' : 'group-hover:text-cyan-600'}`}
                                            size={20}
                                        />
                                    </span>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ============== INSTALL PWA ============== */}
            <section id="install" className="py-24 md:py-36 relative overflow-hidden" ref={pwaRef.ref}>
                <div className="absolute inset-0 -z-10">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                    <div className="absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                    <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] rounded-full bg-blue-600/5 blur-[120px]" />
                </div>
                <div className="max-w-7xl mx-auto px-6">
                    <div className={`flex flex-col lg:flex-row items-center gap-14 lg:gap-20 ${pwaRef.visible ? '' : 'opacity-0'}`}>
                        <div className={`flex-1 w-full max-w-xl transition-all duration-700 ${pwaRef.visible ? 'anim-slide-left' : 'opacity-0 -translate-x-16'}`}>
                            <span className="inline-block px-4 py-1 rounded-full bg-blue-500/10 text-blue-400 text-xs font-semibold uppercase tracking-wider mb-4">
                                Progressive Web App
                            </span>
                            <h2 className="text-4xl md:text-5xl font-black mb-4">
                                Install Oolo{' '}
                                <span className="bg-gradient-to-r from-blue-400 to-blue-600 bg-clip-text text-transparent">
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
                                    className={`mb-8 inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-blue-600 px-8 py-3.5 text-base font-bold text-white ${pwaInstallable ? `ring-2 ring-blue-400/60 ring-offset-2 ${isDark ? 'ring-offset-[#09090f]' : 'ring-offset-[#f4f6ff]'}` : ''}`}
                                    aria-label="Install Oolo as an app"
                                >
                                    <Smartphone size={20} aria-hidden />
                                    Install
                                </button>
                            )}
                        </div>
                        <div className={`flex-1 flex w-full justify-center transition-all duration-700 ${pwaRef.visible ? 'anim-slide-right' : 'opacity-0 translate-x-16'}`}>
                            <div className="relative flex w-full max-w-[340px] justify-center md:max-w-[400px]">
                                <div
                                    className={`h-[600px] w-fit max-w-full overflow-hidden rounded-3xl border ${th.border}`}
                                >
                                    <img
                                        src="/images/pwa-phone-demo-img.webp"
                                        alt="Installing Oolo as a PWA on a phone — add to home screen"
                                        className="h-[600px] w-auto max-w-full object-cover"
                                        loading="lazy"
                                        decoding="async"
                                    />
                                </div>
                                <div className="pointer-events-none absolute -inset-6 -z-10 rounded-[2rem] bg-blue-600/15 blur-2xl" />
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ============== NEW FEATURES (same capability cards as former “Upcoming”; updated heading only) ============== */}
            <section id="whats-new" className="py-24 md:py-32 relative overflow-hidden" ref={whatsNewRef.ref}>
                <div className="absolute inset-0 -z-10 pointer-events-none">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-violet-500/30 to-transparent" />
                    <div
                        className={`absolute bottom-0 left-0 w-full h-px bg-gradient-to-r from-transparent to-transparent ${isDark ? 'via-white/20' : 'via-gray-400/45'}`}
                    />
                </div>
                <div className="max-w-5xl mx-auto px-6">
                    <div className={`text-center mb-16 transition-all duration-700 ${whatsNewRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}>
                        <span className="inline-flex items-center gap-2 px-4 py-1 rounded-full bg-violet-500/10 text-violet-400 text-xs font-semibold uppercase tracking-wider mb-4">
                            <Sparkles size={14} className="shrink-0" aria-hidden />
                            New features
                        </span>
                        <h2 className="text-4xl md:text-5xl font-black">
                            Live{' '}
                            <span className="bg-gradient-to-r from-violet-400 to-blue-400 bg-clip-text text-transparent">now</span>
                        </h2>
                        <p className={`mt-4 max-w-2xl mx-auto text-lg ${th.textMut}`}>
                            Smarter matching, moderation, and premium options — alongside everything in Features above.
                        </p>
                    </div>

                    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {UPCOMING.map((u, i) => (
                            <div
                                key={i}
                                className={`${th.glass} rounded-2xl p-7 card-hover group transition-all duration-700 ${whatsNewRef.visible ? 'anim-slide-up' : 'opacity-0 translate-y-10'}`}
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
                            {safetyTipBodies.map((tip, i) => (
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
            <section className="py-10 md:py-14 lg:py-16 relative overflow-hidden">
                <div className="absolute inset-0 -z-10 pointer-events-none">
                    <div className="absolute top-0 left-0 w-full h-px bg-gradient-to-r from-transparent via-blue-500/30 to-transparent" />
                </div>
                <div className="max-w-6xl mx-auto px-5 sm:px-6 flex flex-col items-center text-center gap-4 md:gap-5">
                    <div className="relative shrink-0">
                        <div className={`w-[180px] h-[180px] sm:w-[200px] sm:h-[200px] md:w-[220px] md:h-[220px] rounded-2xl md:rounded-[1.75rem] overflow-hidden shadow-xl shadow-blue-800/25 border ${th.border} anim-float`}>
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
                        <div className="absolute -inset-4 md:-inset-6 rounded-[2rem] bg-blue-600/20 blur-xl -z-10" />
                    </div>
                    <h2 className="text-2xl sm:text-3xl md:text-4xl font-black max-w-2xl leading-[1.15] tracking-tight">
                        Your next conversation is
                        <br />
                        <span className={th.shimmerCta}>one click away</span>
                    </h2>
                    <p className={`max-w-lg text-sm sm:text-base leading-snug ${th.textSec}`}>
                        Join thousands of people already connecting, chatting, and playing on Oolo. Safe, fun, and completely free.
                    </p>
                    <button
                        type="button"
                        onClick={() => navigate(ROUTES.SIGN_IN)}
                        className="inline-flex items-center justify-center gap-2 sm:gap-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm sm:text-base px-6 py-3 sm:px-7 sm:py-3.5 rounded-xl cursor-pointer transition-colors shadow-md shadow-blue-600/20"
                    >
                        <Play size={18} className="fill-white shrink-0" />
                        <span className="whitespace-nowrap">Start Now — It&apos;s Free</span>
                        <ArrowRight size={18} className="shrink-0" />
                    </button>
                </div>
            </section>

            {/* ============== FOOTER ============== */}
            <footer className={`pt-12 pb-8 transition-colors duration-300 sm:pt-16 sm:pb-10 ${th.footerShell}`}>
                {/* Same max width as nav/sections (80rem); min-w-0 prevents inner flex from forcing full-viewport width */}
                <div className="mx-auto box-border w-full min-w-0 max-w-7xl px-5 sm:px-6 lg:px-8">

                    {/* Top section: brand + nav columns */}
                    <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:justify-between">

                        {/* Brand block */}
                        <div className="flex flex-col items-center text-center lg:items-start lg:text-left lg:max-w-[280px]">
                            <Link
                                to={ROUTES.HOME}
                                className="inline-flex items-center gap-3 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                                aria-label="Oolo home"
                            >
                                <img
                                    src="/images/logo-icon-removed-bg.webp"
                                    alt=""
                                    className="h-10 w-10 shrink-0 rounded-xl object-contain"
                                    loading="lazy"
                                    decoding="async"
                                />
                                <span className="text-xl font-extrabold tracking-tight">Oolo</span>
                            </Link>
                            <p className={`mt-3 text-sm leading-relaxed ${th.footerTagline}`}>
                                Chat · Video · Play
                            </p>
                            <p className={`mt-1 text-xs ${th.footerCaption}`}>
                                Random video chat with games.
                            </p>

                            {/* Social icons */}
                            <div className="mt-5 flex items-center gap-0.5">
                                {(
                                    [
                                        { href: FOOTER_SOCIAL_URLS.instagram, label: 'Instagram', Icon: FooterInstagramIcon },
                                        { href: FOOTER_SOCIAL_URLS.x,         label: 'X',         Icon: FooterXIcon         },
                                        { href: FOOTER_SOCIAL_URLS.reddit,    label: 'Reddit',    Icon: FooterRedditIcon    },
                                        { href: FOOTER_SOCIAL_URLS.youtube,   label: 'YouTube',   Icon: FooterYoutubeIcon   },
                                        { href: FOOTER_SOCIAL_URLS.facebook,  label: 'Facebook',  Icon: FooterFacebookIcon  },
                                    ] as { href: string; label: string; Icon: React.FC<{ className?: string }> }[]
                                ).map(({ href, label, Icon }) => (
                                    <a
                                        key={label}
                                        href={href}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        aria-label={label}
                                        className={`inline-flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${isDark ? 'text-gray-400 hover:bg-white/[0.07] hover:text-white' : 'text-gray-500 hover:bg-black/[0.06] hover:text-gray-950'}`}
                                    >
                                        <Icon className={footerSocialIconClass} />
                                    </a>
                                ))}
                            </div>
                        </div>

                        {/* Nav columns */}
                        <div className="grid grid-cols-2 gap-8 sm:gap-16 lg:gap-20">
                            <nav aria-label="Resources">
                                <p className={th.footerHeading}>Resources</p>
                                <ul className="space-y-2.5" role="list">
                                    <li>
                                        <Link to={ROUTES.HELP} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Help center
                                        </Link>
                                    </li>
                                    <li>
                                        <Link to={ROUTES.SUGGESTIONS} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Suggestions
                                        </Link>
                                    </li>
                                    <li>
                                        <Link to={ROUTES.METRICS} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Metrics
                                        </Link>
                                    </li>
                                    <li>
                                        <a href="mailto:support@oolo.app" className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Contact us
                                        </a>
                                    </li>
                                </ul>
                            </nav>

                            <nav aria-label="Legal">
                                <p className={th.footerHeading}>Legal</p>
                                <ul className="space-y-2.5" role="list">
                                    <li>
                                        <Link to={ROUTES.TERMS} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Terms of Service
                                        </Link>
                                    </li>
                                    <li>
                                        <Link to={ROUTES.PRIVACY} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Privacy Policy
                                        </Link>
                                    </li>
                                    <li>
                                        <Link to={ROUTES.SAFETY} className={`footer-nav-link text-sm ${isDark ? 'text-gray-400 hover:text-gray-100' : 'text-gray-600 hover:text-gray-950'}`}>
                                            Safety &amp; Guidelines
                                        </Link>
                                    </li>
                                </ul>
                            </nav>
                        </div>
                    </div>

                    {/* Bottom bar */}
                    <div className={`mt-10 pt-6 border-t ${isDark ? 'border-white/[0.06]' : 'border-slate-300/40'} flex flex-col sm:flex-row items-center justify-between gap-3`}>
                        <p className={`text-xs ${th.footerCaption}`}>
                            © {new Date().getFullYear()} Oolo. All rights reserved.
                        </p>
                        <p className={`text-xs ${th.footerTagline}`}>
                            Made with ❤️ for curious people worldwide.
                        </p>
                    </div>

                </div>
            </footer>
        </div>
    )
}
