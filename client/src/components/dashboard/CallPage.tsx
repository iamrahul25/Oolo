import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Video, VideoOff, Mic, MicOff, SkipForward, PhoneOff, Maximize2, Minimize2, FlipHorizontal2, PictureInPicture2, Settings2 } from 'lucide-react'
import type { GameInvitePending, GameTabContentRef, ActiveGameDescriptor } from '../../types'
import { useTheme } from '../../context/ThemeContext'
import { useFullscreen } from '../../context/FullscreenContext'
import DashboardNav from './DashboardNav'
import ChatPanel from './ChatPanel'
import SettingsModal from '../settings/SettingsModal'
import ReportModal from './ReportModal'
import MainGameContainer from './MainGameContainer'
import { getStoredUser } from '../../lib/authApi'
import { getMatchFilters } from '../../lib/matchFilters'
import {
  MatchSetupCancelledError,
  getCallUserMediaStream,
  createCallPeerConnection,
  attachRemoteTrackHandler,
  stopMediaStreamTracks,
  exitPictureInPictureIfActive,
  closePeerConnectionAndSenders,
  applyPendingIceCandidates,
  applyWebRtcSignal,
  isWebRtcSignalPayload,
  sumRtpBytesFromStats,
  applyVideoSenderEncoding,
  wrtcLog,
  wrtcWarn,
  wrtcError,
  ICE_SERVERS,
} from './callWebRTC'

type MediaAccessModalKind = 'in_use' | 'permission' | 'generic'

// Video quality presets
const VIDEO_QUALITY_PRESETS = {
  '240p':  { width: 426,  height: 240,  frameRate: 30, maxBitrate: 300_000   },
  '480p':  { width: 640,  height: 480,  frameRate: 30, maxBitrate: 800_000   },
  '720p':  { width: 1280, height: 720,  frameRate: 30, maxBitrate: 2_000_000 },
  '1080p': { width: 1920, height: 1080, frameRate: 30, maxBitrate: 5_000_000 },
}

type VideoQuality = keyof typeof VIDEO_QUALITY_PRESETS
type VideoLayout = 'overlap' | 'side-by-side' | 'top-bottom'

const CALL_SETTINGS_STORAGE_KEY = 'anyconnect-call-settings-v1'
/** Legacy: tab only; migrated into CALL_PANEL_UI_STORAGE_KEY on load */
const CALL_SIDE_PANEL_TAB_STORAGE_KEY = 'anyconnect-call-side-panel-tab-v1'
const CALL_PANEL_UI_STORAGE_KEY = 'anyconnect-call-panel-ui-v1'

const SIDE_PANEL_TABS = ['chat', 'game', 'peer', 'settings'] as const
type SidePanelTab = (typeof SIDE_PANEL_TABS)[number]

type StoredPanelUi = {
  sidePanelTab: SidePanelTab
  /** Mobile: chat/game/peer/settings sheet open */
  mobilePanelOpen: boolean
  /** Mobile: bottom Mute/Video/End/Next row expanded */
  isMobileControlsCollapsed: boolean
  /** Desktop: right column collapsed */
  isPanelCollapsed: boolean
}

const DEFAULT_PANEL_UI: StoredPanelUi = {
  sidePanelTab: 'chat',
  mobilePanelOpen: false,
  isMobileControlsCollapsed: false,
  isPanelCollapsed: false,
}

let _storedPanelUiHydration: StoredPanelUi | null = null

function readStoredPanelUi(): StoredPanelUi {
  if (typeof window === 'undefined') return { ...DEFAULT_PANEL_UI }
  if (_storedPanelUiHydration) return _storedPanelUiHydration
  try {
    const raw = window.localStorage.getItem(CALL_PANEL_UI_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StoredPanelUi>
      const out: StoredPanelUi = { ...DEFAULT_PANEL_UI }
      if (parsed.sidePanelTab && (SIDE_PANEL_TABS as readonly string[]).includes(parsed.sidePanelTab)) {
        out.sidePanelTab = parsed.sidePanelTab as SidePanelTab
      }
      if (typeof parsed.mobilePanelOpen === 'boolean') out.mobilePanelOpen = parsed.mobilePanelOpen
      if (typeof parsed.isMobileControlsCollapsed === 'boolean') {
        out.isMobileControlsCollapsed = parsed.isMobileControlsCollapsed
      }
      if (typeof parsed.isPanelCollapsed === 'boolean') out.isPanelCollapsed = parsed.isPanelCollapsed
      _storedPanelUiHydration = out
      return out
    }
  } catch {
    /* ignore corrupt storage */
  }
  try {
    const legacy = window.localStorage.getItem(CALL_SIDE_PANEL_TAB_STORAGE_KEY)
    if (legacy && (SIDE_PANEL_TABS as readonly string[]).includes(legacy)) {
      _storedPanelUiHydration = { ...DEFAULT_PANEL_UI, sidePanelTab: legacy as SidePanelTab }
      return _storedPanelUiHydration
    }
  } catch {
    /* ignore */
  }
  _storedPanelUiHydration = { ...DEFAULT_PANEL_UI }
  return _storedPanelUiHydration
}

const DEFAULT_CALL_SETTINGS: {
  videoLayout: VideoLayout
  maintainAspectRatio: boolean
  videoQuality: VideoQuality
  hideNavBar: boolean
  hideUserInfo: boolean
  panelWidth: number
  splitRatio: number
} = {
  videoLayout: 'overlap',
  maintainAspectRatio: false,
  videoQuality: '720p',
  hideNavBar: false,
  hideUserInfo: false,
  panelWidth: 450, // default ~35% wider than 288 (chat/message panel)
  splitRatio: 50, // % for remote (first) pane in split layouts
}

/** Format video label with optional "(You)" for self. */
function formatUserVideoLabel(name: string, isYou: boolean, _userDbId: string | null): string {
  const displayName = name || (isYou ? 'You' : 'Guest')
  const youSuffix = isYou ? ' (You)' : ''
  return `${displayName}${youSuffix}`
}

export interface CallPageProps {
  ws: WebSocket | null
  userId: string | null
  userName: string
  queueCount: number
  onlineCount: number
  onEndCall: () => void
}

export default function CallPage({ ws, userName, queueCount: _queueCount, onlineCount, onEndCall }: CallPageProps) {
  const [matched, setMatched] = useState(false)
  const [peerId, setPeerId] = useState<string | null>(null)
  const [peerDbId, setPeerDbId] = useState<string | null>(null)
  const [peerUsername, setPeerUsername] = useState<string | null>(null)
  const [peerCountry, setPeerCountry] = useState<string | null>(null)
  const [peerGender, setPeerGender] = useState<string | null>(null)
  const [_initiator, setInitiator] = useState(false)
  const [messages, setMessages] = useState<{
    from: string
    text: string
    senderName?: string | null
    timestamp: Date
    id?: string
    seen?: boolean
  }[]>([])
  const [isConnecting, setIsConnecting] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [peerAudioMuted, setPeerAudioMuted] = useState(false)
  const [peerVideoEnabled, setPeerVideoEnabled] = useState(true)
  const [peerIsTyping, setPeerIsTyping] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [videoSize, setVideoSize] = useState({ width: null, height: null }) // null means use flex-1
  const [isResizing, setIsResizing] = useState(false)
  // Mobile: hide navbar and bottom control bar to maximize video (toggle via fullscreen button)
  const [mobileVideoFullscreen, setMobileVideoFullscreen] = useState(false)
  const [hideNavBar, setHideNavBar] = useState(DEFAULT_CALL_SETTINGS.hideNavBar)
  const [hideUserInfo, setHideUserInfo] = useState(DEFAULT_CALL_SETTINGS.hideUserInfo)
  const [isPanelCollapsed, setIsPanelCollapsed] = useState(() => readStoredPanelUi().isPanelCollapsed)
  const [isMobileControlsCollapsed, setIsMobileControlsCollapsed] = useState(
    () => readStoredPanelUi().isMobileControlsCollapsed,
  )
  const [viewportHeight, setViewportHeight] = useState('100vh')
  const [localVideoPosition, setLocalVideoPosition] = useState({ x: null, y: null }) // null means use default (top-left)
  const [localVideoSize, setLocalVideoSize] = useState({ width: null, height: null }) // null means use default size
  const [isDragging, setIsDragging] = useState(false)
  const [isResizingLocal, setIsResizingLocal] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [resizeStart, setResizeStart] = useState<{ x: number; y: number; width: number; height: number; startX?: number; startY?: number; corner?: string | null }>({ x: 0, y: 0, width: 0, height: 0 })
  const containerRef = useRef(null)
  const sidePanelClipRef = useRef<HTMLDivElement | null>(null)
  const remoteVideoContainerRef = useRef(null)
  const mainContainerRef = useRef(null)
  const localVideoContainerRef = useRef(null)

  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const remoteStreamRef = useRef(null) // keep stream so we can reattach when video element moves (e.g. to right column)

  // Stable callback refs — using useCallback so the function identity never changes between renders.
  // If inline arrow functions were used instead, React would call the old ref with null and the new ref
  // with the element on every re-render, causing srcObject to be reassigned and the video to flicker.
  const remoteVideoCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    remoteVideoRef.current = el
    if (el && remoteStreamRef.current) el.srcObject = remoteStreamRef.current
  }, [])
  const localVideoCallbackRef = useCallback((el: HTMLVideoElement | null) => {
    localVideoRef.current = el
    if (el && localStreamRef.current) el.srcObject = localStreamRef.current
  }, [])
  const pcRef = useRef<RTCPeerConnection | null>(null)
  const localStreamRef = useRef<MediaStream | null>(null)
  const dataChannelRef = useRef<RTCDataChannel | null>(null)
  const peerTypingTimeoutRef = useRef<number | null>(null)
  const wsRef = useRef(ws)
  const pendingCandidatesRef = useRef<unknown[]>([])
  const isProcessingNextRef = useRef(false)
  /** When true, data channel `onclose` must not auto–Next (intentional cleanup / full startCall in progress). */
  const intentionalPeerCleanupRef = useRef(false)
  /** When true, we are ending the call; stop any in-flight getUserMedia and suppress auto-next. */
  const endCallRequestedRef = useRef(false)
  const handleNextRef = useRef<() => void>(() => {})
  const peerUsernameRef = useRef<string | null>(null)
  const isMatchedRef = useRef(false)
  const pendingSignalsRef = useRef<{ from: string; data: unknown }[]>([])
  /** Serializes handleSignal so offers/answers/candidates never run in parallel (avoids races and bogus "Ignoring offer"). */
  const signalProcessingRef = useRef<Promise<void>>(Promise.resolve())
  /** Server match id while camera/WebRTC is still starting; cleared when call is live or aborted. */
  const pendingMatchPeerIdRef = useRef<string | null>(null)
  const gameMessageHandlerRef = useRef<((msg: unknown) => void) | null>(null)
  const handleSignalRef = useRef<((from: string, data: unknown) => Promise<void>) | null>(null)

  const [mediaAccessModalKind, setMediaAccessModalKind] = useState<MediaAccessModalKind | null>(null)
  const [gameInvitePending, setGameInvitePending] = useState<GameInvitePending | null>(null)
  const [sidePanelTab, setSidePanelTab] = useState<SidePanelTab>(() => readStoredPanelUi().sidePanelTab)
  const [notifyCooldownRemaining, setNotifyCooldownRemaining] = useState(0) // seconds left before "Notify others" can be used again
  const gameTabHandlersRef = useRef<GameTabContentRef | null>(null)
  const { theme, setTheme, toggleTheme } = useTheme()
  const { isFullscreen, toggleBrowserFullscreen } = useFullscreen()
  const _storedUser = getStoredUser()
  const localDbId = _storedUser?.id ?? null

  function getReadyPayload() {
    const { matchGender, matchCountry } = getMatchFilters()
    return { type: 'ready', matchGender, matchCountry }
  }

  function sendReadyRequest() {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(getReadyPayload()))
    }
  }
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialSettingsTab, setInitialSettingsTab] = useState('account')
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [videoQuality, setVideoQuality] = useState<VideoQuality>(DEFAULT_CALL_SETTINGS.videoQuality)
  const videoQualityRef = useRef<VideoQuality>(DEFAULT_CALL_SETTINGS.videoQuality)
  const [uploadSpeed, setUploadSpeed] = useState<number | null>(null)
  const [downloadSpeed, setDownloadSpeed] = useState<number | null>(null)
  const prevStatsRef = useRef<{ bytesSent: number; bytesReceived: number; timestamp: number } | null>(null)


  const messageIdCounterRef = useRef(0)
  const acknowledgedPartnerMessageIdsRef = useRef<Set<string>>(new Set())
  /** Dedupe incoming partner chat by id (guards duplicate DC handlers or double delivery) */
  const receivedPartnerChatIdsRef = useRef(new Set<string>())
  const setupDataChannelsRef = useRef(new WeakSet<RTCDataChannel>())

  // Resizable layout: panel width (px, desktop); video height % (mobile)
  const [panelWidth, setPanelWidth] = useState(DEFAULT_CALL_SETTINGS.panelWidth)
  const [isDraggingPanelDivider, setIsDraggingPanelDivider] = useState(false)
  const [mobileVideoHeightPercent, setMobileVideoHeightPercent] = useState(50) // % of body for video area on mobile
  const [isDraggingMobileDivider, setIsDraggingMobileDivider] = useState(false)
  const [isDesktopLayout, setIsDesktopLayout] = useState(typeof window !== 'undefined' && window.innerWidth >= 768)
  // On mobile: chat/game sheet; default from localStorage (preserved across visits)
  const [mobilePanelOpen, setMobilePanelOpen] = useState(() => readStoredPanelUi().mobilePanelOpen)
  const [isRemoteFlipped, setIsRemoteFlipped] = useState(false)
  const [isLocalFlipped, setIsLocalFlipped] = useState(false)
  const [videoLayout, setVideoLayout] = useState<VideoLayout>(DEFAULT_CALL_SETTINGS.videoLayout)
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(DEFAULT_CALL_SETTINGS.maintainAspectRatio)
  const [splitRatio, setSplitRatio] = useState(DEFAULT_CALL_SETTINGS.splitRatio)
  const [isDraggingSplitDivider, setIsDraggingSplitDivider] = useState(false)
  const [remotePipActive, setRemotePipActive] = useState(false)
  const [localPipActive, setLocalPipActive] = useState(false)
  // Unread chat count: partner messages received while chat tab was not visible
  const [unreadChatCount, setUnreadChatCount] = useState(0)
  const viewingChatRef = useRef(false)
  const setUnreadChatCountRef = useRef(setUnreadChatCount)
  setUnreadChatCountRef.current = setUnreadChatCount

  useEffect(() => {
    if (typeof window === 'undefined') return
    try {
      const raw = window.localStorage.getItem(CALL_SETTINGS_STORAGE_KEY)
      if (!raw) return
      const parsed = JSON.parse(raw) as Partial<typeof DEFAULT_CALL_SETTINGS> | null
      if (!parsed) return

      if (parsed.videoLayout && ['overlap', 'side-by-side', 'top-bottom'].includes(parsed.videoLayout)) {
        setVideoLayout(parsed.videoLayout as VideoLayout)
      }
      if (typeof parsed.maintainAspectRatio === 'boolean') {
        setMaintainAspectRatio(parsed.maintainAspectRatio)
      }
      if (parsed.videoQuality && Object.prototype.hasOwnProperty.call(VIDEO_QUALITY_PRESETS, parsed.videoQuality)) {
        setVideoQuality(parsed.videoQuality as VideoQuality)
        videoQualityRef.current = parsed.videoQuality as VideoQuality
      }
      if (typeof parsed.hideNavBar === 'boolean') {
        setHideNavBar(parsed.hideNavBar)
      }
      if (typeof parsed.hideUserInfo === 'boolean') {
        setHideUserInfo(parsed.hideUserInfo)
      }
      if (typeof parsed.panelWidth === 'number' && Number.isFinite(parsed.panelWidth) && parsed.panelWidth > 0) {
        setPanelWidth(parsed.panelWidth)
      }
      if (typeof parsed.splitRatio === 'number' && Number.isFinite(parsed.splitRatio) && parsed.splitRatio >= 10 && parsed.splitRatio <= 90) {
        setSplitRatio(parsed.splitRatio)
      }
    } catch {
      // ignore malformed data
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const payload: typeof DEFAULT_CALL_SETTINGS = {
      videoLayout,
      maintainAspectRatio,
      videoQuality,
      hideNavBar,
      hideUserInfo,
      panelWidth,
      splitRatio,
    }
    try {
      window.localStorage.setItem(CALL_SETTINGS_STORAGE_KEY, JSON.stringify(payload))
    } catch {
      // ignore quota / privacy errors
    }
  }, [videoLayout, maintainAspectRatio, videoQuality, hideNavBar, hideUserInfo, panelWidth, splitRatio])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const payload: StoredPanelUi = {
      sidePanelTab,
      mobilePanelOpen,
      isMobileControlsCollapsed,
      isPanelCollapsed,
    }
    try {
      window.localStorage.setItem(CALL_PANEL_UI_STORAGE_KEY, JSON.stringify(payload))
      try {
        window.localStorage.removeItem(CALL_SIDE_PANEL_TAB_STORAGE_KEY)
      } catch {
        /* ignore */
      }
    } catch {
      // ignore quota / privacy errors
    }
  }, [sidePanelTab, mobilePanelOpen, isMobileControlsCollapsed, isPanelCollapsed])

  const resetCallSettingsToDefault = useCallback(() => {
    setVideoLayout(DEFAULT_CALL_SETTINGS.videoLayout)
    setMaintainAspectRatio(DEFAULT_CALL_SETTINGS.maintainAspectRatio)
    setVideoQuality(DEFAULT_CALL_SETTINGS.videoQuality)
    videoQualityRef.current = DEFAULT_CALL_SETTINGS.videoQuality
    setHideNavBar(DEFAULT_CALL_SETTINGS.hideNavBar)
    setHideUserInfo(DEFAULT_CALL_SETTINGS.hideUserInfo)
    setPanelWidth(DEFAULT_CALL_SETTINGS.panelWidth)
    setSplitRatio(DEFAULT_CALL_SETTINGS.splitRatio)
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(CALL_SETTINGS_STORAGE_KEY)
      } catch {
        // ignore
      }
    }
  }, [])

  useEffect(() => {
    const onResize = () => setIsDesktopLayout(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Keep ref in sync so data channel handler can know if user is viewing chat (no stale closure)
  useEffect(() => {
    const isViewing =
      (isDesktopLayout && sidePanelTab === 'chat') ||
      (!isDesktopLayout && mobilePanelOpen && sidePanelTab === 'chat')
    viewingChatRef.current = isViewing

    if (isViewing && unreadChatCount > 0) {
      setUnreadChatCount(0)
      // Mark existing partner messages as seen
      const partnerIds = messages
        .filter((m) => m.from === 'partner' && m.id)
        .map((m) => m.id as string)
      if (partnerIds.length > 0) {
        sendSeenForMessages(partnerIds)
      }
    }
  }, [isDesktopLayout, sidePanelTab, mobilePanelOpen, unreadChatCount, messages])

  // Game on main screen: when game is accepted, show it on main immediately
  const [gameOnMainScreen, setGameOnMainScreen] = useState(false)
  const [activeGameDescriptor, setActiveGameDescriptor] = useState<ActiveGameDescriptor | null>(null)
  const leftColumnRef = useRef(null)

  const emojis = ['😊', '😂', '❤️', '👍', '👋', '🎉', '😎', '🔥', '✨', '💯', '😍', '🤔', '😢', '😮', '👏', '🙌']

  // Fallback: reattach streams after layout switch in case callback ref fired before stream was ready
  useEffect(() => {
    const remoteEl = remoteVideoRef.current
    if (remoteEl && remoteStreamRef.current && !remoteEl.srcObject) remoteEl.srcObject = remoteStreamRef.current
    const localEl = localVideoRef.current
    if (localEl && localStreamRef.current && !localEl.srcObject) localEl.srcObject = localStreamRef.current
  }, [gameOnMainScreen])

  // Cooldown timer for "Notify others" (1 min)
  useEffect(() => {
    if (notifyCooldownRemaining <= 0) return
    const id = setInterval(() => {
      setNotifyCooldownRemaining((s) => (s <= 1 ? 0 : s - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [notifyCooldownRemaining])

  // Panel divider drag: resize chat panel width
  useEffect(() => {
    if (!isDraggingPanelDivider) return
    const prevBodyCursor = document.body.style.cursor
    document.body.style.cursor = 'col-resize'
    const container = containerRef.current
    const onMove = (e) => {
      if (!container) return
      const rect = container.getBoundingClientRect()
      const x = e.touches ? e.touches[0].clientX : e.clientX
      const width = Math.round(Math.max(120, Math.min(rect.width - 120, rect.right - x)))
      setPanelWidth(width)
      e.preventDefault()
    }
    const onEnd = () => setIsDraggingPanelDivider(false)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onEnd)
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    return () => {
      document.body.style.cursor = prevBodyCursor
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onEnd)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
    }
  }, [isDraggingPanelDivider])

  // Mobile divider drag: resize video vs chat height
  useEffect(() => {
    if (!isDraggingMobileDivider) return
    const container = containerRef.current
    const onMove = (e) => {
      if (!container) return
      const rect = container.getBoundingClientRect()
      const y = e.touches ? e.touches[0].clientY : e.clientY
      const percent = ((y - rect.top) / rect.height) * 100
      const clamped = Math.round(Math.max(25, Math.min(75, percent)))
      setMobileVideoHeightPercent(clamped)
      e.preventDefault()
    }
    const onEnd = () => setIsDraggingMobileDivider(false)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onEnd)
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onEnd)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
    }
  }, [isDraggingMobileDivider])

  // Clipped side panel: inert (not aria-hidden) keeps focus out of the visually hidden subtree
  useLayoutEffect(() => {
    const el = sidePanelClipRef.current
    if (!el) return
    const panelHidden =
      (isDesktopLayout && isPanelCollapsed) || (!isDesktopLayout && !mobilePanelOpen)

    if (panelHidden) {
      const active = document.activeElement
      if (active instanceof HTMLElement && el.contains(active)) {
        active.blur()
      }
    }

    el.inert = panelHidden

    return () => {
      el.inert = false
    }
  }, [isDesktopLayout, isPanelCollapsed, mobilePanelOpen])

  // Set viewport height to account for mobile browser UI (search bar, address bar, etc.)
  useEffect(() => {
    const setHeight = () => {
      // Prefer visualViewport.height as it automatically accounts for keyboard
      // This is the most reliable way to get the correct viewport height on mobile
      let height = window.innerHeight
      if (window.visualViewport) {
        height = window.visualViewport.height
      }
      setViewportHeight(`${height}px`)
    }

    // Set initial height
    setHeight()

    // Update on resize (handles browser UI changes on mobile)
    window.addEventListener('resize', setHeight)
    window.addEventListener('orientationchange', setHeight)

    // Listen for visual viewport changes - this handles keyboard open/close automatically
    // Update immediately without delay for responsive height adjustment
    let visualViewportHandlers = null
    if (window.visualViewport) {
      const handleViewportResize = () => {
        // Update immediately when viewport changes (keyboard open/close)
        setHeight()
      }

      const handleViewportScroll = () => {
        // Prevent any scrolling in the visual viewport
        if (window.visualViewport && 'scrollTop' in window.visualViewport) {
          (window.visualViewport as { scrollTop: number }).scrollTop = 0
        }
      }

      window.visualViewport.addEventListener('resize', handleViewportResize)
      window.visualViewport.addEventListener('scroll', handleViewportScroll)
      visualViewportHandlers = { resize: handleViewportResize, scroll: handleViewportScroll }
    }

    // Prevent body scrolling on mobile while allowing scrolling in chat area
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent)
    let preventScroll = null
    let originalBodyStyles = null

    if (isMobile) {
      // Store original body styles
      originalBodyStyles = {
        overflow: document.body.style.overflow,
        position: document.body.style.position,
        width: document.body.style.width,
        height: document.body.style.height
      }

      // Prevent body from scrolling
      document.body.style.overflow = 'hidden'
      document.body.style.position = 'fixed'
      document.body.style.width = '100%'
      document.body.style.height = '100%'

      // Prevent scroll on touchmove outside scrollable areas
      preventScroll = (e) => {
        // Allow scrolling in elements with overflow-y-auto or overflow-auto
        const target = e.target
        let element = target
        let isScrollable = false

        // Check if target or any parent is scrollable
        while (element && element !== document.body) {
          const style = window.getComputedStyle(element)
          const overflowY = style.overflowY || style.overflow
          if (overflowY === 'auto' || overflowY === 'scroll') {
            isScrollable = true
            break
          }
          // Also allow textarea and input
          if (element.tagName === 'TEXTAREA' || element.tagName === 'INPUT') {
            isScrollable = true
            break
          }
          element = element.parentElement
        }

        if (!isScrollable && e.cancelable) {
          e.preventDefault()
        }
      }

      document.addEventListener('touchmove', preventScroll, { passive: false })
    }

    return () => {
      window.removeEventListener('resize', setHeight)
      window.removeEventListener('orientationchange', setHeight)
      if (window.visualViewport && visualViewportHandlers) {
        window.visualViewport.removeEventListener('resize', visualViewportHandlers.resize)
        window.visualViewport.removeEventListener('scroll', visualViewportHandlers.scroll)
      }
      if (isMobile && originalBodyStyles && preventScroll) {
        document.body.style.overflow = originalBodyStyles.overflow
        document.body.style.position = originalBodyStyles.position
        document.body.style.width = originalBodyStyles.width
        document.body.style.height = originalBodyStyles.height
        document.removeEventListener('touchmove', preventScroll)
      }
    }
  }, [])

  useEffect(() => {
    wsRef.current = ws
    if (ws && ws.readyState === WebSocket.OPEN && !isMatchedRef.current) {
      // Request to be matched (only if not already matched)
      if (localDbId) {
        ws.send(JSON.stringify({ type: 'setDbUserId', dbUserId: localDbId }))
      }
      sendReadyRequest()
      setIsConnecting(true)
    }
  }, [ws])

  useEffect(() => {
    if (!ws) return

    const handleMessage = (ev) => {
      const msg = JSON.parse(ev.data)

      if (msg.type === 'matched') {
        // Guard 1: user explicitly ended the call — discard any incoming match.
        if (endCallRequestedRef.current) return

        // Guard 2: Next is in-flight (500ms window).
        // Drop this match silently; handleNext's own 500ms timer will re-queue us.
        // IMPORTANT: do NOT send another 'ready' here — that creates a feedback loop
        // where each 'matched' during the window re-queues us 100ms later, generating
        // 3-4 more 'matched' messages that all fire after the window closes, triggering
        // 3-4 concurrent startCall invocations.
        if (isProcessingNextRef.current) {
          wrtcLog('matched', `Dropped — Next is in-flight; handleNext timeout will re-queue`)
          return
        }

        // Guard 3: another call setup is already in progress (pendingMatchPeerIdRef is
        // non-null between 'matched' arrival and startCall completing / failing).
        // Without this guard, two 'matched' messages that arrive within milliseconds of
        // each other (e.g. from two simultaneous 'ready' sends) both proceed into
        // startCall concurrently, causing double getUserMedia + double RTCPeerConnection.
        if (pendingMatchPeerIdRef.current !== null) {
          wrtcLog('matched', `Dropped — call setup already in progress for peer: ${pendingMatchPeerIdRef.current}`)
          return
        }

        pendingMatchPeerIdRef.current = msg.peerId
        setIsConnecting(true)

        void (async () => {
          try {
            await startCall(msg.initiator, msg.peerId)
            if (pendingMatchPeerIdRef.current !== msg.peerId) {
              cleanupPeer()
              return
            }
            isMatchedRef.current = true
            setPeerId(msg.peerId)
            setPeerDbId(msg.peerUserId ?? msg.peerDbId ?? null)
            const peerName = msg.peerUsername || 'Guest'
            setPeerUsername(peerName)
            peerUsernameRef.current = peerName
            setPeerCountry(msg.peerCountry ?? null)
            setPeerGender(msg.peerGender ?? null)
            setInitiator(!!msg.initiator)
            setMatched(true)
            setIsConnecting(false)
          } catch (err) {
            if (err instanceof MatchSetupCancelledError) {
              pendingMatchPeerIdRef.current = null
              return
            }
            console.error('Match setup failed:', err)
            const domErr = err instanceof DOMException ? err : null
            if (pendingMatchPeerIdRef.current === msg.peerId) {
              if (domErr?.name === 'NotReadableError') {
                releaseDeviceInUseStopCall()
              } else {
                releaseFailedMatchAndRequeue()
              }
            }
            if (domErr?.name === 'NotReadableError') {
              setMediaAccessModalKind('in_use')
            } else if (domErr?.name === 'NotAllowedError' || domErr?.name === 'PermissionDeniedError') {
              setMediaAccessModalKind('permission')
            } else {
              setMediaAccessModalKind('generic')
            }
          }
        })()
      }

      if (msg.type === 'signal') {
        void enqueueSignal(msg.from, msg.data)
      }

      if (msg.type === 'partner_left') {
        console.log('%c👋 🚪 [PARTNER → NEXT] Partner skipped to the next user', 'color: #818cf8; font-size: 13px; font-weight: bold')
        pendingMatchPeerIdRef.current = null
        // Reset state immediately to show "Connecting to someone..."
        isMatchedRef.current = false
        setMatched(false)
        setPeerId(null)
        setPeerDbId(null)
        setPeerUsername(null)
        setPeerCountry(null)
        setPeerGender(null)
        peerUsernameRef.current = null
        gameTabHandlersRef.current?.reset?.()
        setGameInvitePending(null)
        setGameOnMainScreen(false)
        setActiveGameDescriptor(null)
        setInitiator(false)
        setIsConnecting(true)
        setPeerAudioMuted(false)
        setPeerVideoEnabled(true)
        // Reset local audio and video to enabled (unmuted and video on)
        setAudioEnabled(true)
        setVideoEnabled(true)

        // Only clean up the peer connection if handleNext isn't already doing it.
        // When handleNext fires, it calls cleanupPeer synchronously; if partner_left
        // then arrives (because the other side processed our 'next' and sent 'next' back),
        // we'd call cleanupPeer a second time — redundant and noisy in the logs.
        if (!isProcessingNextRef.current) {
          cleanupPeer()
        }

        // Requeue ourselves by sending 'ready' (not 'next' since we didn't initiate the disconnect).
        // Skip if handleNext is still in its 500ms cooldown — handleNext's own timer will
        // send 'ready', and sending it here too would produce a double-ready → double-matched
        // → concurrent startCall race.
        setTimeout(() => {
          if (endCallRequestedRef.current) return
          if (isProcessingNextRef.current) return  // handleNext will re-queue at its own timer
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
            sendReadyRequest()
          }
        }, 500)
      }

      if (msg.type === 'force_end_call') {
        // Server tells us to end the call (e.g. user got reported).
        appendSystem('Call ended because your account was reported.')
        handleEndCall()
      }
    }

    ws.addEventListener('message', handleMessage)
    return () => ws.removeEventListener('message', handleMessage)
  }, [ws])

  useEffect(() => {
    return () => {
      cleanupPeer()
    }
  }, [])

  /**
   * sendWs — Serialises `obj` to JSON and sends it on the signaling WebSocket.
   *
   * All WebRTC signaling (offer, answer, candidate) and server control messages
   * (ready, next, leave, signal) flow through this single helper so we always
   * check `readyState` before writing.  Drops the message silently if the
   * socket is not OPEN (closed, connecting, or closing).
   */
  function sendWs(obj: Record<string, unknown>) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(obj))
    }
  }

  /**
   * appendSystem — Appends a system-generated chat message to the message list.
   *
   * System messages are rendered differently in the chat panel (no avatar, italic,
   * etc.).  Used for connection lifecycle events: "Chat is enabled",
   * "Partner disconnected", "Connection failed", etc.
   */
  function appendSystem(text: string) {
    setMessages((m) => [...m, { from: 'system', text, timestamp: new Date() }])
  }

  function appendMessage(from, text, senderName = null, options?: { id?: string; seen?: boolean }) {
    setMessages((m) => [
      ...m,
      {
        from,
        text,
        senderName,
        timestamp: new Date(),
        ...(options?.id ? { id: options.id } : {}),
        ...(options?.seen !== undefined ? { seen: options.seen } : {}),
      },
    ])
  }

  function markMessagesSeenByIds(ids: string[]) {
    if (!ids || ids.length === 0) return
    setMessages((prev) =>
      prev.map((msg) =>
        msg.from === 'you' && msg.id && ids.includes(msg.id) ? { ...msg, seen: true } : msg
      )
    )
  }

  /**
   * throwIfMatchStale — Guards async steps inside `startCall` against stale matches.
   *
   * Called at every async await point in `startCall`.  If `pendingMatchPeerIdRef`
   * no longer matches `remotePeerId` it means a newer match has arrived (or the
   * user pressed Next), and the current setup should be aborted immediately.
   *
   * Throws `MatchSetupCancelledError` — caught by `startCall`'s try/catch which
   * re-throws it so the caller (WS matched handler) can ignore it gracefully.
   */
  function throwIfMatchStale(remotePeerId: string) {
    if (pendingMatchPeerIdRef.current === remotePeerId) return
    cleanupPeer()
    pendingSignalsRef.current = []
    pendingCandidatesRef.current = []
    throw new MatchSetupCancelledError()
  }

  /**
   * releaseFailedMatchAndRequeue — Resets all match state and re-enters the queue.
   *
   * Called when a call setup fails for a recoverable reason (STUN unreachable,
   * media error on a retry, etc.).  Unlike `cleanupPeer`, this also resets all
   * React state and sends a new `ready` message after a short delay.
   */
  function releaseFailedMatchAndRequeue() {
    pendingMatchPeerIdRef.current = null
    cleanupPeer()
    pendingSignalsRef.current = []
    pendingCandidatesRef.current = []
    receivedPartnerChatIdsRef.current.clear()
    isMatchedRef.current = false
    setMatched(false)
    setPeerId(null)
    setPeerDbId(null)
    setPeerUsername(null)
    setPeerCountry(null)
    setPeerGender(null)
    peerUsernameRef.current = null
    gameTabHandlersRef.current?.reset?.()
    setGameInvitePending(null)
    setGameOnMainScreen(false)
    setActiveGameDescriptor(null)
    setInitiator(false)
    setIsConnecting(true)
    setPeerAudioMuted(false)
    setPeerVideoEnabled(true)
    setAudioEnabled(true)
    setVideoEnabled(true)
    setTimeout(() => {
      if (endCallRequestedRef.current) return
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
        sendReadyRequest()
      }
    }, 500)
  }

  /**
   * releaseDeviceInUseStopCall — Ends the match and leaves the queue without re-queueing.
   *
   * Used specifically when the camera/microphone is already in use by another
   * application (`NotReadableError`).  We cannot retry `getUserMedia`, so we do
   * NOT send a `ready` message — that would immediately trigger another failed
   * `getUserMedia` in a tight loop.  The user must grant device access manually.
   */
  function releaseDeviceInUseStopCall() {
    pendingMatchPeerIdRef.current = null
    sendWs({ type: 'leave' })
    cleanupPeer()
    pendingSignalsRef.current = []
    pendingCandidatesRef.current = []
    receivedPartnerChatIdsRef.current.clear()
    isMatchedRef.current = false
    setMatched(false)
    setPeerId(null)
    setPeerDbId(null)
    setPeerUsername(null)
    setPeerCountry(null)
    setPeerGender(null)
    peerUsernameRef.current = null
    gameTabHandlersRef.current?.reset?.()
    setGameInvitePending(null)
    setGameOnMainScreen(false)
    setActiveGameDescriptor(null)
    setInitiator(false)
    setIsConnecting(false)
    setPeerAudioMuted(false)
    setPeerVideoEnabled(true)
    setAudioEnabled(true)
    setVideoEnabled(true)
  }

  function handleMediaAccessModalTryAgain() {
    setMediaAccessModalKind(null)
    setIsConnecting(true)
    sendReadyRequest()
  }

  function handleMediaAccessInUseModalClose() {
    window.location.reload()
  }

  /**
   * startCall — Orchestrates the full WebRTC connection setup for a single match.
   *
   * This is the heart of the call flow.  It runs sequentially through all 15
   * signaling steps and wires up the ICE, DTLS, SRTP, and data-channel layers.
   *
   * @param isInitiator  - true if this peer creates the SDP Offer (matched first)
   * @param remotePeerId - WS peer ID of the matched partner
   *
   * Throws `MatchSetupCancelledError` when the match becomes stale mid-setup
   * (partner left, user pressed Next, or call was ended).  Any other error
   * indicates a hard failure (e.g. camera denied) and is re-thrown after cleanup.
   */
  async function startCall(isInitiator: boolean, remotePeerId: string) {
    wrtcLog(
      'startCall',
      `role: ${isInitiator ? 'Initiator' : 'Responder'}, remotePeerId: ${remotePeerId}`,
    )

    // Guard: skip if a Next request is already being processed.
    if (isProcessingNextRef.current) {
      wrtcWarn('startCall', 'Skipping — Next request is in-flight')
      throw new MatchSetupCancelledError()
    }

    // Guard: the user explicitly ended the call before this async match arrived.
    // Protects the race window between handleEndCall() and React unmount.
    if (endCallRequestedRef.current) {
      wrtcWarn('startCall', 'Skipping — end-call was already requested')
      throw new MatchSetupCancelledError()
    }

    // Reset the end-call flag so the camera can be acquired for this new match.
    endCallRequestedRef.current = false

    // ── Pre-flight Teardown ─────────────────────────────────────────────────
    // Keep intentionalPeerCleanupRef=true for the entire async duration of
    // startCall.  Without this, getUserMedia can take several seconds and the
    // old data-channel's onclose may fire while isMatchedRef is still true,
    // causing a spurious auto-next before the new call is established.
    intentionalPeerCleanupRef.current = true
    wrtcLog('Pre-flight Teardown', 'Closing any existing peer connection / data channel / stream')
    try {
      if (dataChannelRef.current) {
        try { dataChannelRef.current.close() } catch (_e) { /* ignore */ }
        dataChannelRef.current = null
      }
      if (pcRef.current) {
        closePeerConnectionAndSenders(pcRef.current)
        pcRef.current = null
      }
      if (localStreamRef.current) {
        stopMediaStreamTracks(localStreamRef.current)
        localStreamRef.current = null
      }
      // Flush any stale signals / ICE candidates from the previous match.
      pendingSignalsRef.current = []
      pendingCandidatesRef.current = []
      receivedPartnerChatIdsRef.current.clear()
      wrtcLog('Pre-flight Teardown', 'Previous session cleared', 'PASS')
    } catch (_e) { /* ignore teardown errors — old state is best-effort */ }

    try {
      // ── Step 01: Media Acquisition ───────────────────────────────────────
      // getCallUserMediaStream() emits its own wrtcLog entries (PASS/FAIL).
      const stream = await getCallUserMediaStream()

      // Race condition: user pressed End/Next while getUserMedia was pending.
      // This is the safety-net for the window where localStreamRef was null
      // (pre-flight teardown) and handleEndCall couldn't directly stop tracks.
      if (endCallRequestedRef.current) {
        const raceTracks = stream.getTracks()
        raceTracks.forEach((t) => {
          try { t.stop() } catch { /* ignore */ }
        })
        wrtcWarn(
          'Step 01: Media Acquisition',
          `End-call in-flight race — stopped ${raceTracks.length} track(s) from newly-acquired stream (camera/mic now released)`,
        )
        console.warn(
          '[EndCall Race] getUserMedia resolved AFTER End Call was clicked — ' +
          `stopped ${raceTracks.length} track(s) from the new stream. Camera/mic released.`,
        )
        throw new MatchSetupCancelledError()
      }
      localStreamRef.current = stream

      // Apply the current mute/video state to the freshly acquired tracks so
      // the UI toggle state is honoured before the remote peer sees any media.
      const videoTrack = stream.getVideoTracks()[0]
      const audioTrack = stream.getAudioTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = videoEnabled
        wrtcLog('Step 01: Media Acquisition', `Video track enabled: ${videoEnabled}`)
      }
      if (audioTrack) {
        audioTrack.enabled = audioEnabled
        wrtcLog('Step 01: Media Acquisition', `Audio track enabled: ${audioEnabled}`)
      }

      // Attach local preview immediately so the user sees themselves.
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }

      throwIfMatchStale(remotePeerId)

      // ── Step 02: RTCPeerConnection Initialization ─────────────────────────
      // createCallPeerConnection() emits its own wrtcLog entries (PASS/FAIL).
      const pc = createCallPeerConnection()
      pcRef.current = pc

      // ── Step 03: Add Local Media Tracks ──────────────────────────────────
      wrtcLog('Step 03: Add Local Tracks', `Adding ${stream.getTracks().length} track(s) to RTCPeerConnection`)
      let trackIndex = 0
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream)
        trackIndex++
        wrtcLog('Step 03: Add Local Tracks', `  [${trackIndex}] kind: ${track.kind}, label: ${track.label}, enabled: ${track.enabled}`, 'PASS')
      })

      throwIfMatchStale(remotePeerId)

      // ── Step 04: Remote Track Handler (SRTP media receiver) ─────────────────
      // attachRemoteTrackHandler() emits its own "Remote track arrived" log per track.
      // pc.ontrack fires once per remote track (audio, then video).  Both tracks belong
      // to the same MediaStream, so we only log the video-element attachment the FIRST
      // time a genuinely new stream arrives — subsequent calls with the same stream ID
      // are the second track being added and are logged at INFO level to avoid confusion.
      attachRemoteTrackHandler(pc, (remoteStream) => {
        const isNewStream = remoteStreamRef.current?.id !== remoteStream.id
        remoteStreamRef.current = remoteStream
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = remoteStream
        }
        if (isNewStream) {
          wrtcLog('Step 26: SRTP Media', `Remote stream attached to <video> element — id: ${remoteStream.id.slice(0, 8)}…`, 'PASS')
        } else {
          wrtcLog('Step 26: SRTP Media', `Additional remote track added to existing stream — id: ${remoteStream.id.slice(0, 8)}…`)
        }
      })

      // ── Step 05: ICE/STUN Handler Setup ──────────────────────────────────
      // The browser contacts each STUN server to discover the public IP:port.
      // Each discovered candidate fires onicecandidate; we forward it to the
      // peer via the signaling server (Step 20 — Send ICE Candidate).
      wrtcLog('Step 05: ICE/STUN Handler Setup', `Contacting ${ICE_SERVERS.length} STUN server(s): ${ICE_SERVERS.map(s => Array.isArray(s.urls) ? s.urls[0] : s.urls).join(', ')}`)
      let candidateCount = 0
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          candidateCount++
          const cType = e.candidate.type ?? 'unknown'   // host | srflx | relay
          const protocol = e.candidate.protocol ?? '?'
          const addr = e.candidate.address ?? '?'
          const port = e.candidate.port ?? '?'

          if (cType === 'srflx') {
            // Server-reflexive: public IP discovered via STUN Binding Response.
            wrtcLog(
              'Step 18: STUN Binding Response',
              `Public address discovered — ${protocol}:${addr}:${port} (srflx candidate #${candidateCount})`,
              'PASS',
            )
          } else if (cType === 'relay') {
            // Relay: traffic will route through a TURN server (symmetric NAT).
            wrtcLog(
              'Step 18: TURN Relay Candidate',
              `TURN relay allocated — ${protocol}:${addr}:${port} (relay candidate #${candidateCount})`,
              'PASS',
            )
          } else {
            // Host candidate: local network interface address.
            wrtcLog(
              'Step 19: ICE Candidate Gathered',
              `#${candidateCount} type: ${cType}, ${protocol}:${addr}:${port}`,
            )
          }

          // Step 20 — Send ICE Candidate to peer via signaling server.
          wrtcLog('Step 20: Send ICE Candidate', `Sending candidate #${candidateCount} via signaling server → ${remotePeerId}`)
          sendWs({
            type: 'signal',
            to: remotePeerId,
            data: { type: 'candidate', candidate: e.candidate },
          })
        } else {
          // null candidate = ICE gathering complete (all candidates sent).
          wrtcLog(
            'Step 19: ICE Gathering Complete',
            `All local candidates gathered and sent — total: ${candidateCount}`,
            'PASS',
          )
        }
      }

      // ICE connection state machine — maps browser states to Steps 23–24.
      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState
        switch (state) {
          case 'checking':
            wrtcLog('Step 23: ICE Connectivity Checks', 'STUN Binding Requests exchanged between peers — checking reachability…')
            break
          case 'connected':
            wrtcLog('Step 24: ICE Connected', 'Valid network path found and nominated', 'PASS')
            break
          case 'completed':
            wrtcLog('Step 24: ICE Completed', 'All candidate pairs checked — best path selected', 'PASS')
            break
          case 'failed':
            wrtcError('Step 24: ICE Failed', 'No valid network path found — all candidate pairs failed')
            break
          case 'disconnected':
            wrtcWarn('Step 24: ICE Disconnected', 'Network path lost — may recover if temporary')
            break
          case 'closed':
            wrtcLog('Step 24: ICE Closed', 'ICE agent shut down (connection closed)')
            break
          default:
            wrtcLog('Step 24: ICE State', `iceConnectionState → ${state}`)
        }
      }

      // Overall PeerConnection state machine — maps to Steps 25–28.
      // 'connected' means ICE + DTLS both succeeded; media is flowing over SRTP.
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        switch (state) {
          case 'connecting':
            wrtcLog('Step 25: DTLS Handshake', 'DTLS handshake in progress — exchanging encryption keys…')
            break
          case 'connected':
            wrtcLog(
              'Step 28 FINAL: WebRTC Connection',
              '✓ DTLS handshake complete — SRTP media is flowing peer-to-peer. WebRTC Connection Completed Successfully.',
              'PASS',
            )
            break
          case 'failed': {
            wrtcError(
              'Step 25: DTLS/ICE FAILED',
              'ICE/DTLS failed — no media path. Triggering re-match.',
            )
            // Recover: force re-match (same behaviour as data-channel disconnect).
            if (endCallRequestedRef.current) return
            if (intentionalPeerCleanupRef.current) return
            // Guard: only react to the current match attempt.
            const isRelevantAttempt = isMatchedRef.current || pendingMatchPeerIdRef.current === remotePeerId
            if (!isRelevantAttempt) return
            if (isProcessingNextRef.current) return

            appendSystem('Connection failed. Reconnecting...')
            queueMicrotask(() => {
              if (endCallRequestedRef.current || intentionalPeerCleanupRef.current) return
              if (!isMatchedRef.current || isProcessingNextRef.current) return
              handleNextRef.current()
            })
            break
          }
          case 'disconnected':
            wrtcWarn('Step 25: Connection State', 'Peer connection disconnected — waiting for ICE to recover')
            break
          case 'closed':
            wrtcLog('Step 25: Connection State', 'RTCPeerConnection closed')
            break
          default:
            wrtcLog('Step 25: Connection State', `connectionState → ${state}`)
        }
      }

      // ── SDP Offer/Answer Exchange ─────────────────────────────────────────
      if (isInitiator) {
        // ── Initiator path ────────────────────────────────────────────────
        // Step 06 [I]: Create Data Channel BEFORE the offer so the
        // data channel negotiation is included in the SDP Offer.
        wrtcLog('Step 06 [I]: Create Data Channel', 'Creating ordered "chat" data channel (SCTP over DTLS)')
        const dc = pc.createDataChannel('chat', { ordered: true })
        setupDataChannel(dc)
        dataChannelRef.current = dc
        wrtcLog('Step 06 [I]: Create Data Channel', `Data channel created — label: ${dc.label}, readyState: ${dc.readyState}`, 'PASS')

        // Step 07 [I]: Create SDP Offer
        wrtcLog('Step 07 [I]: Create SDP Offer', 'Calling pc.createOffer()…')
        let offer: RTCSessionDescriptionInit
        try {
          offer = await pc.createOffer()
          wrtcLog('Step 07 [I]: Create SDP Offer', `SDP type: ${offer.type}, sdp length: ${offer.sdp?.length ?? 0} chars`, 'PASS')
        } catch (err) {
          wrtcError('Step 07 [I]: Create SDP Offer', err instanceof Error ? err.message : String(err))
          throw err
        }

        // Step 08 [I]: Set Local Description (Offer)
        wrtcLog('Step 08 [I]: Set Local Description', 'Calling pc.setLocalDescription(offer)…')
        try {
          await pc.setLocalDescription(offer)
          wrtcLog('Step 08 [I]: Set Local Description', `signalingState: ${pc.signalingState}`, 'PASS')
        } catch (err) {
          wrtcError('Step 08 [I]: Set Local Description', err instanceof Error ? err.message : String(err))
          throw err
        }

        throwIfMatchStale(remotePeerId)

        // Step 09 [I]: Send SDP Offer via signaling server
        wrtcLog('Step 09 [I]: Send SDP Offer', `Sending SDP Offer via signaling server → ${remotePeerId}`)
        sendWs({
          type: 'signal',
          to: remotePeerId,
          data: { type: 'offer', sdp: offer },
        })
        wrtcLog('Step 09 [I]: Send SDP Offer', 'SDP Offer dispatched to signaling server', 'PASS')
      } else {
        // ── Responder path ────────────────────────────────────────────────
        // Steps 10–14 [R] are handled inside applyWebRtcSignal() when
        // the 'offer' signal arrives.  We must attach ondatachannel NOW,
        // before processing any pending signals, so the event is not missed.
        wrtcLog('Step 06 [R]: DC Handler Setup', 'Attaching pc.ondatachannel — waiting for initiator\'s data channel')
        pc.ondatachannel = (e) => {
          wrtcLog('Step 06 [R]: Data Channel Received', `label: ${e.channel.label}, readyState: ${e.channel.readyState}`, 'PASS')
          dataChannelRef.current = e.channel
          setupDataChannel(e.channel)
        }

        // ── Offer-wait safety timeout ─────────────────────────────────────
        // If the Initiator disappears before sending the SDP Offer (e.g. they
        // clicked Next while their own startCall was still in-flight), the server
        // may not send 'partner_left' for a pending match.  This timer detects
        // the silent stall: if signalingState is still 'stable' after 12 s,
        // no offer has arrived and we re-queue rather than waiting indefinitely.
        const OFFER_WAIT_MS = 12_000
        const offerWaitTimer = setTimeout(() => {
          // Bail out if this match is already superseded or connection progressed.
          if (pendingMatchPeerIdRef.current !== remotePeerId) return
          if (pcRef.current !== pc) return
          if (pc.signalingState !== 'stable') return
          if (pc.connectionState === 'connected') return
          wrtcWarn(
            'Step 06 [R]: Offer-Wait Timeout',
            `No SDP offer received within ${OFFER_WAIT_MS / 1000}s — Initiator likely bailed. Re-queuing.`,
          )
          releaseFailedMatchAndRequeue()
        }, OFFER_WAIT_MS)

        // Cancel the timer the moment the signaling state leaves 'stable' —
        // either because an offer arrived (→ have-remote-offer) or because
        // cleanupPeer called pc.close() (→ closed).
        pc.onsignalingstatechange = () => {
          if (pc.signalingState !== 'stable') clearTimeout(offerWaitTimer)
        }
      }

      throwIfMatchStale(remotePeerId)

      // ── Drain Pending Signals ─────────────────────────────────────────────
      // WS messages (offer/candidates) can arrive before RTCPeerConnection is
      // created.  They are buffered in pendingSignalsRef and replayed here.
      if (pendingSignalsRef.current.length > 0) {
        wrtcLog('Pending Signals', `Replaying ${pendingSignalsRef.current.length} buffered signal(s)…`)
      }
      while (pendingSignalsRef.current.length > 0) {
        const pendingSignal = pendingSignalsRef.current.shift()
        if (!pendingSignal) break
        throwIfMatchStale(remotePeerId)
        const sigData = pendingSignal.data as { type?: string }
        wrtcLog('Pending Signals', `Processing buffered signal — type: ${sigData.type}`)
        await enqueueSignal(pendingSignal.from, pendingSignal.data)
      }

      throwIfMatchStale(remotePeerId)
      wrtcLog('startCall', `Setup complete — role: ${isInitiator ? 'Initiator' : 'Responder'}, waiting for ICE/DTLS to finalise`, 'PASS')
    } catch (err) {
      if (err instanceof MatchSetupCancelledError) {
        // Not an error — match became stale (partner left / user pressed Next).
        throw err
      }
      wrtcError('startCall', `Unexpected error — ${err instanceof Error ? err.message : String(err)}`)
      appendSystem('Failed to access camera/microphone')
      cleanupPeer()
      throw err
    } finally {
      // Always clear the cleanup guard so data-channel onclose can fire normally
      // after the new connection is live.
      intentionalPeerCleanupRef.current = false
    }
  }

  /**
   * setupDataChannel — Wires all event handlers onto an `RTCDataChannel`.
   *
   * Called for both sides of the connection:
   *  - Initiator: after `pc.createDataChannel()` (before offer)
   *  - Responder: inside `pc.ondatachannel` callback
   *
   * Idempotent: uses a WeakSet to ensure a channel is only set up once, even
   * if the function is called multiple times for the same channel instance.
   *
   * Events handled:
   *  - onopen    : SCTP/DTLS handshake complete — chat is live
   *  - onmessage : Dispatch incoming control + chat messages
   *  - onclose   : Detect partner disconnect and trigger re-match
   *  - onerror   : Surface data channel errors to the chat system log
   */
  function setupDataChannel(dc: RTCDataChannel) {
    if (!dc) return
    // Idempotency guard — prevents double-binding if ondatachannel fires twice.
    if (setupDataChannelsRef.current.has(dc)) return
    setupDataChannelsRef.current.add(dc)

    // ── Step 27: Data Channel Open (SCTP/DTLS) ──────────────────────────────
    // This fires when the SCTP association (carried over DTLS) is established.
    // At this point the DTLS handshake is complete and encryption keys are live.
    dc.onopen = () => {
      wrtcLog(
        'Step 27: Data Channel Open',
        `label: "${dc.label}", readyState: ${dc.readyState} — DTLS handshake complete, encrypted data channel is live`,
        'PASS',
      )
      appendSystem('Chat is enabled')

      // Immediately sync local mute/video state to the peer so their UI
      // reflects reality from the first frame.
      wrtcLog('Data Channel', 'Sending initial muteStatus + videoStatus sync to peer')
      sendMuteStatus()
      sendVideoStatus()

      // Negotiate video quality: tell the peer what resolution we want to
      // receive from them (peer will apply encoding constraints on their sender).
      try {
        dc.send(JSON.stringify({ type: 'videoQualityRequest', quality: videoQualityRef.current }))
        wrtcLog('Data Channel', `Sent videoQualityRequest: ${videoQualityRef.current}`)
      } catch { /* ignore — channel may close before send completes */ }
    }

    // ── Incoming Message Dispatcher ───────────────────────────────────────────
    dc.onmessage = (e) => {
      wrtcLog('Data Channel', `Received message (${(e.data as string).length} bytes): ${(e.data as string).slice(0, 120)}`)

      try {
        const msg = JSON.parse(e.data)
        if (msg.type === 'muteStatus') {
          setPeerAudioMuted(msg.muted)
          return
        }
        if (msg.type === 'videoStatus') {
          setPeerVideoEnabled(msg.enabled)
          return
        }
        if (msg.type === 'videoQualityRequest') {
          const requested = msg.quality as VideoQuality
          if (requested && VIDEO_QUALITY_PRESETS[requested]) {
            applyLocalVideoQuality(requested)
          }
          return
        }
        if (msg.type === 'gameInvite') {
          const game = msg.game === 'typingrace' ? 'typingrace' : msg.game === 'scribble' ? 'scribble' : msg.game === 'identifypicture' ? 'identifypicture' : msg.game === 'whackamole' ? 'whackamole' : msg.game === 'guessanimalsound' ? 'guessanimalsound' : msg.game === 'chess' ? 'chess' : msg.game === 'taprace' ? 'taprace' : msg.game === 'rockpaperscissors' ? 'rockpaperscissors' : msg.game === 'guesscountryflag' ? 'guesscountryflag' : msg.game === 'battleship' ? 'battleship' : msg.game === 'carromboard' ? 'carromboard' : 'tictactoe'
          if (game === 'typingrace') {
            const limit = [30, 45, 60, 120].includes(msg.timeLimit) ? msg.timeLimit : 60
            setGameInvitePending({ game, timeLimit: limit })
          } else if (game === 'identifypicture') {
            const count = [10, 20, 30, 40].includes(msg.pictureCount) ? msg.pictureCount : 10
            setGameInvitePending({ game, pictureCount: count })
          } else if (game === 'whackamole') {
            const limit = [30, 60, 120].includes(msg.timeLimit) ? msg.timeLimit : 60
            const grid = [3, 5, 7].includes(msg.gridSize) ? msg.gridSize : 5
            const diffLevel = typeof msg.difficultyLevel === 'number' && msg.difficultyLevel >= 1 && msg.difficultyLevel <= 10 ? msg.difficultyLevel : 6
            setGameInvitePending({ game, timeLimit: limit, gridSize: grid, difficultyLevel: diffLevel })
          } else if (game === 'guessanimalsound') {
            const rounds = [5, 10, 15, 20].includes(msg.rounds) ? msg.rounds : 10
            setGameInvitePending({ game, rounds })
          } else if (game === 'chess') {
            const tc = typeof msg.timeControl === 'number' ? msg.timeControl : 600
            setGameInvitePending({ game, timeControl: tc })
          } else if (game === 'taprace') {
            const dur = [15, 30, 60, 120].includes(msg.durationSec) ? msg.durationSec : 30
            setGameInvitePending({ game, durationSec: dur })
          } else if (game === 'rockpaperscissors') {
            const rounds = [5, 10, 15, 20, 30].includes(msg.rounds) ? msg.rounds : 10
            setGameInvitePending({ game, rounds })
          } else if (game === 'guesscountryflag') {
            const rounds = msg.rounds === null || [10, 20, 30, 50].includes(msg.rounds) ? msg.rounds : 10
            setGameInvitePending({ game, rounds })
          } else if (game === 'battleship') {
            setGameInvitePending({ game })
          } else if (game === 'carromboard') {
            setGameInvitePending({ game })
          } else {
            setGameInvitePending({ game, rounds: msg.rounds ?? 3 })
          }
          setSidePanelTab('game')
          // On mobile, ensure the panel (Chat/Game) is actually visible even if it was minimized
          setMobilePanelOpen(true)
          return
        }
        if (msg.type === 'gameInviteAccept') {
          setGameInvitePending(null)
          gameTabHandlersRef.current?.onGameInviteAccept?.(msg)
          setSidePanelTab('game')
          return
        }
        if (msg.type === 'gameCountdownStart') {
          // Game stays in game tab only; open game tab so inviter sees the game
          setSidePanelTab('game')
          return
        }
        if (msg.type === 'gameInviteDecline') {
          gameTabHandlersRef.current?.onGameInviteDecline?.()
          appendSystem('Partner declined to play.')
          return
        }
        if (msg.type === 'gameInviteCancel') {
          setGameInvitePending(null)
          return
        }
        const gameEndTypes = ['gameEnd', 'identifyPictureEnd', 'guessAnimalSoundEnd', 'whackAMoleEndGame', 'guessCountryFlagEnd']
        if (gameEndTypes.includes(msg.type)) {
          appendSystem('Other user has stopped the game.')
          gameTabHandlersRef.current?.onGameEnd?.()
          setGameOnMainScreen(false)
          setActiveGameDescriptor(null)
          return
        }
        const gameMsgTypes = ['gameMove', 'gameOver', 'gameNextRound', 'scribbleRoundStart', 'scribbleStroke', 'scribbleClear', 'scribbleUndo', 'scribbleRedo', 'scribbleGuess', 'scribbleWrong', 'scribbleHint', 'scribbleCorrect', 'scribbleNextRound', 'typingRaceStart', 'typingRaceProgress', 'typingRaceFinish', 'typingRaceTimeout', 'identifyPictureStart', 'identifyPictureAnswer', 'identifyPictureNextRound', 'whackAMoleStart', 'whackAMoleWhack', 'guessAnimalSoundStart', 'guessAnimalSoundAnswer', 'guessAnimalSoundNextRound', 'guessCountryFlagStart', 'guessCountryFlagAnswer', 'guessCountryFlagNextRound', 'chessMove', 'chessResign', 'chessTimeout', 'tapRaceStart', 'tapRaceTap', 'tapRaceFinish', 'rpsChoice', 'battleshipReady', 'battleshipShot', 'battleshipResult', 'battleshipSunkAll', 'carromStrike', 'carromTurnResult']
        if (gameMsgTypes.includes(msg.type)) {
          if (gameMessageHandlerRef.current) {
            gameMessageHandlerRef.current(msg)
          }
          return
        }
        if (msg.type === 'chat') {
          setPeerIsTyping(false)
          const chatId = msg.id != null && msg.id !== '' ? String(msg.id) : null
          if (chatId && receivedPartnerChatIdsRef.current.has(chatId)) {
            return
          }
          if (chatId) {
            receivedPartnerChatIdsRef.current.add(chatId)
          }
          const senderName = peerUsernameRef.current || 'Partner'
          const isViewing = viewingChatRef.current
          appendMessage('partner', msg.text, senderName, { id: msg.id })
          if (!isViewing) {
            setUnreadChatCountRef.current((c) => c + 1)
          } else if (msg.id) {
            // If viewing, immediately acknowledge
            try {
              dataChannelRef.current?.send(JSON.stringify({
                type: 'seen',
                seenIds: [msg.id]
              }))
            } catch { /* ignore */ }
          }
          return
        }
        if (msg.type === 'chatTyping') {
          setPeerIsTyping(true)
          if (peerTypingTimeoutRef.current) clearTimeout(peerTypingTimeoutRef.current)
          peerTypingTimeoutRef.current = window.setTimeout(() => {
            setPeerIsTyping(false)
            peerTypingTimeoutRef.current = null
          }, 3000)
          return
        }
        if (msg.type === 'seen') {
          const ids = Array.isArray(msg.seenIds) ? msg.seenIds.filter((id) => typeof id === 'string') : []
          if (ids.length > 0) {
            markMessagesSeenByIds(ids)
          }
          return
        }
        // Parsed JSON but unknown type — do not append as chat (avoids duplicates / noise)
        return
      } catch {
        const senderName = peerUsernameRef.current || 'Partner'
        appendMessage('partner', e.data, senderName)
        if (!viewingChatRef.current) setUnreadChatCountRef.current((c) => c + 1)
      }
    }

    // ── Data Channel Error ────────────────────────────────────────────────────
    dc.onerror = (e) => {
      wrtcError('Data Channel Error', String(e))
      appendSystem('Chat error occurred')
    }

    // ── Data Channel Closed ───────────────────────────────────────────────────
    // Fires when the SCTP association is torn down.  Distinguishes between:
    //  a) Intentional cleanup (we closed it) — ignore, no auto-next.
    //  b) Partner disconnected unexpectedly — trigger auto-next.
    dc.onclose = () => {
      wrtcLog('Data Channel', `onclose fired — readyState: ${dc.readyState}, label: "${dc.label}"`)

      // Ignore if we already replaced this channel (new match started) or
      // if intentional cleanup nulled the ref before this event fired.
      if (dataChannelRef.current !== dc) {
        wrtcLog('Data Channel', 'Ignoring onclose — channel was already replaced by a new match')
        return
      }
      if (endCallRequestedRef.current) {
        wrtcLog('Data Channel', 'Ignoring onclose — end-call was requested by local user')
        return
      }

      // Reset peer state so the UI shows defaults for the next partner.
      setPeerAudioMuted(false)
      setPeerVideoEnabled(true)
      setPeerIsTyping(false)
      if (peerTypingTimeoutRef.current) {
        clearTimeout(peerTypingTimeoutRef.current)
        peerTypingTimeoutRef.current = null
      }

      if (intentionalPeerCleanupRef.current) {
        wrtcLog('Data Channel', 'Ignoring onclose — intentional peer cleanup in progress')
        return
      }

      if (!isMatchedRef.current || isProcessingNextRef.current) {
        wrtcLog('Data Channel', `Ignoring onclose — isMatched: ${isMatchedRef.current}, processingNext: ${isProcessingNextRef.current}`)
        return
      }

      wrtcWarn('Data Channel', 'Unexpected close — partner likely disconnected. Triggering re-match.')
      appendSystem('Partner disconnected — finding someone new.')
      queueMicrotask(() => {
        // Re-check all guards asynchronously because state can change between
        // the synchronous onclose and the microtask running.
        if (
          endCallRequestedRef.current ||
          intentionalPeerCleanupRef.current ||
          !isMatchedRef.current ||
          isProcessingNextRef.current
        ) {
          return
        }
        if (dataChannelRef.current !== dc) {
          return
        }
        handleNextRef.current()
      })
    }
  }

  /**
   * applyPendingCandidates — Convenience wrapper for `applyPendingIceCandidates`.
   *
   * Reads the current `RTCPeerConnection` from the ref and drains all queued
   * ICE candidates.  Must be called after `pc.setRemoteDescription` succeeds
   * so the browser can validate candidates against the remote SDP fingerprint.
   */
  async function applyPendingCandidates() {
    const pc = pcRef.current
    if (!pc) return
    await applyPendingIceCandidates(pc, pendingCandidatesRef.current)
  }

  /**
   * handleSignal — Dispatches a single incoming WebRTC signal to the peer connection.
   *
   * Called via the serialised `enqueueSignal` wrapper so that concurrent signals
   * (e.g. offer + immediate candidates) are always processed in FIFO order,
   * preventing "Ignoring offer — signalingState: have-local-offer" races.
   *
   * If `pcRef.current` is null (RTCPeerConnection not yet created), the signal
   * is buffered in `pendingSignalsRef` and replayed inside `startCall` once the
   * peer connection is ready.
   *
   * Signal types:
   *  - 'offer'     → Steps 10–14 [R] handled in applyWebRtcSignal
   *  - 'answer'    → Steps 15–16 [I] handled in applyWebRtcSignal
   *  - 'candidate' → Steps 21–22 handled in applyWebRtcSignal
   */
  async function handleSignal(from: string, data: unknown) {
    if (!data) return
    if (!isWebRtcSignalPayload(data)) return

    const pc = pcRef.current

    // RTCPeerConnection not yet created — buffer for replay in startCall.
    if (!pc) {
      wrtcLog('handleSignal', `RTCPeerConnection not ready — buffering signal type: "${data.type}"`)
      pendingSignalsRef.current.push({ from, data })
      return
    }

    wrtcLog('handleSignal', `Dispatching signal type: "${data.type}", signalingState: ${pc.signalingState}`)

    try {
      await applyWebRtcSignal(pc, data, {
        // Drain queued ICE candidates after setRemoteDescription succeeds.
        applyPendingCandidates,

        // Queue an incoming ICE candidate when remoteDescription is not yet set.
        // Cap at 200 to prevent memory leaks from a misbehaving peer.
        queueIceCandidate: (candidate) => {
          if (pendingCandidatesRef.current.length < 200) {
            wrtcLog('Step 21: Receive ICE Candidate', `Queued (remoteDescription not set yet) — queue size: ${pendingCandidatesRef.current.length + 1}`)
            pendingCandidatesRef.current.push(candidate)
          } else {
            wrtcWarn('Step 21: Receive ICE Candidate', 'Candidate queue full (>200) — dropping candidate')
          }
        },

        // Step 14 [R]: Send SDP Answer back to the initiator.
        // Note: applyWebRtcSignal already emits the Step 14 INFO + PASS logs
        // around this call — no extra wrtcLog here to avoid duplicates.
        sendAnswer: (answer) => {
          sendWs({
            type: 'signal',
            to: from,
            data: { type: 'answer', sdp: answer },
          })
        },

        // Ensure pc.ondatachannel is set before processing an incoming offer.
        // This is a safety fallback for the case where the responder's
        // ondatachannel was not attached in startCall (e.g. signal arrived before pc was created).
        ensureIncomingDataChannelHandler: () => {
          if (!pc.ondatachannel) {
            wrtcLog('Step 06 [R]: DC Handler Setup', 'Attaching pc.ondatachannel fallback in handleSignal')
            pc.ondatachannel = (e) => {
              wrtcLog('Step 06 [R]: Data Channel Received', `(via handleSignal fallback) — label: "${e.channel.label}"`, 'PASS')
              dataChannelRef.current = e.channel
              setupDataChannel(e.channel)
            }
          }
        },
      })
    } catch (err) {
      wrtcError('handleSignal', err instanceof Error ? err.message : String(err))
      const message = err instanceof Error ? err.message : String(err)
      appendSystem(`Error processing signal: ${message}`)
    }
  }

  // Keep the ref current so stale closures (e.g. enqueueSignal's .then chain)
  // always call the latest version of handleSignal with up-to-date React state.
  handleSignalRef.current = handleSignal

  /**
   * enqueueSignal — Serialises handleSignal calls via a promise chain.
   *
   * WebRTC signals must be processed strictly in order: the SDP Answer must
   * be processed only after the Offer's setRemoteDescription resolves, and
   * ICE candidates must not be added before the remote description is set.
   *
   * By chaining each call onto the previous promise, we guarantee FIFO
   * processing even when multiple signals arrive within the same event-loop tick.
   *
   * @param from - The WS peer ID that sent the signal
   * @param data - The raw signal payload (validated inside handleSignal)
   */
  function enqueueSignal(from: string, data: unknown): Promise<void> {
    const p = signalProcessingRef.current.then(() => handleSignalRef.current!(from, data))
    signalProcessingRef.current = p.catch((err) => {
      wrtcError('enqueueSignal', `Signal chain error — ${err instanceof Error ? err.message : String(err)}`)
    })
    return p
  }

  /**
   * cleanupPeer — Tears down all WebRTC resources for the current call.
   *
   * Teardown order:
   *  1. Set `intentionalPeerCleanupRef = true` — suppresses data-channel
   *     `onclose` → auto-next during the cleanup window.
   *  2. Exit PiP — releases camera capture session if in PiP mode.
   *  3. Close data channel — terminates SCTP association.
   *  4. Detach video streams from <video> elements — prevents frozen frames.
   *  5. Close RTCPeerConnection — releases ICE, DTLS, and SRTP resources.
   *  6. Stop local media tracks — turns off camera indicator light.
   *  7. Flush pending signals and ICE candidate queues.
   *
   * Note: React state (matched, peerId, etc.) is intentionally NOT reset here.
   * The caller (handleNext / partner_left handler) must reset state separately
   * to ensure the UI updates happen in the correct render cycle.
   *
   * `intentionalPeerCleanupRef` is cleared in a microtask AFTER the synchronous
   * cleanup, so any data-channel `onclose` that fires during this call is still
   * suppressed even if it runs in the same task.
   */
  function cleanupPeer() {
    wrtcLog('cleanupPeer', 'Tearing down peer connection, tracks, data channel, and stream refs')
    intentionalPeerCleanupRef.current = true
    try {
      // Exit PiP — some browsers keep the camera alive while PiP is active.
      exitPictureInPictureIfActive()

      // Close data channel (SCTP association teardown).
      if (dataChannelRef.current) {
        wrtcLog('cleanupPeer', 'Closing data channel')
        try {
          dataChannelRef.current.close()
          wrtcLog('cleanupPeer', 'Data channel closed', 'PASS')
        } catch (_e) { wrtcWarn('cleanupPeer', 'Data channel already closed') }
        dataChannelRef.current = null
      } else {
        wrtcLog('cleanupPeer', 'Data channel ref is null — already cleaned up or never opened')
      }

      // Detach srcObject before closing the peer connection to avoid a brief
      // "frozen last frame" artifact on the video elements.
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = null
        wrtcLog('cleanupPeer', 'Local video srcObject detached')
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null
        wrtcLog('cleanupPeer', 'Remote video srcObject detached')
      }

      // Close RTCPeerConnection (stops ICE/DTLS/SRTP resources).
      if (pcRef.current) {
        wrtcLog('cleanupPeer', `Closing RTCPeerConnection — connectionState: ${pcRef.current.connectionState}`)
        closePeerConnectionAndSenders(pcRef.current)
        pcRef.current = null
      } else {
        wrtcLog('cleanupPeer', 'RTCPeerConnection ref is null — already cleaned up or never created')
      }

      // Stop local media tracks — safety-net for any track not caught by the
      // early stop in handleEndCall (e.g. if cleanupPeer is called directly from
      // the unmount effect or partner_left handler without going through handleEndCall).
      if (localStreamRef.current) {
        wrtcLog('cleanupPeer', `Safety-net: stopping any live tracks in localStreamRef`)
        stopMediaStreamTracks(localStreamRef.current)
        localStreamRef.current = null
      } else {
        // Expected when handleEndCall already stopped tracks and cleanupPeer is
        // the safety-net — or during the startCall pre-flight window.
        wrtcLog('cleanupPeer', 'localStreamRef is null — camera/mic tracks already released or startCall pre-flight window')
      }

      remoteStreamRef.current = null

      // Flush all buffered signals and ICE candidates so the next call starts
      // from a clean state and does not accidentally process stale messages.
      pendingCandidatesRef.current = []
      pendingSignalsRef.current = []
      signalProcessingRef.current = Promise.resolve()
      receivedPartnerChatIdsRef.current.clear()

      wrtcLog('cleanupPeer', 'Peer teardown complete — all WebRTC resources released', 'PASS')
    } finally {
      // Clear the guard asynchronously so any onclose events that fire
      // synchronously during the cleanup above are still suppressed.
      queueMicrotask(() => {
        intentionalPeerCleanupRef.current = false
      })
    }
  }

  // Stop camera/mic and close peer connection when navigating away from /call
  // (e.g. clicking Home or the Oolo logo in the nav)
  useEffect(() => {
    return () => {
      intentionalPeerCleanupRef.current = true
      endCallRequestedRef.current = true
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'leave' }))
      }
      exitPictureInPictureIfActive()
      if (dataChannelRef.current) {
        try { dataChannelRef.current.close() } catch (_e) { /* ignore */ }
        dataChannelRef.current = null
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = null
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null
      if (pcRef.current) {
        closePeerConnectionAndSenders(pcRef.current)
        pcRef.current = null
      }
      if (localStreamRef.current) {
        stopMediaStreamTracks(localStreamRef.current)
        localStreamRef.current = null
      }
      remoteStreamRef.current = null
      pendingCandidatesRef.current = []
      pendingSignalsRef.current = []
    }
  }, [])

  function handleNext() {
    // Prevent multiple concurrent next requests
    if (isProcessingNextRef.current) {
      console.log('handleNext: Already processing, skipping')
      return
    }

    console.log('%c🔄 ⏩ [YOU → NEXT] You clicked Next — skipping to the next user...', 'color: #f59e0b; font-size: 13px; font-weight: bold')
    console.log('handleNext: Starting next request')
    isProcessingNextRef.current = true
    // Capture the pending peer BEFORE nulling — if startCall was in-progress (as
    // Initiator), this is the Responder who is currently stranded waiting for an offer
    // that will never arrive.  We include this ID in the 'next' message so the server
    // can send 'partner_left' to that peer and un-strand them.
    const pendingPeerBeforeNext = pendingMatchPeerIdRef.current
    pendingMatchPeerIdRef.current = null

    // Store peer info before cleanup for disconnect message
    const previousPeerName = peerUsername || 'Partner'
    const previousPeerId = peerId

    // Reset state immediately to show "Connecting to someone..."
    isMatchedRef.current = false
    setMatched(false)
    setPeerId(null)
    setPeerDbId(null)
    setPeerUsername(null)
    setPeerCountry(null)
    setPeerGender(null)
    peerUsernameRef.current = null
    setInitiator(false)
    setIsConnecting(true)
    setPeerAudioMuted(false)
    setPeerVideoEnabled(true)
    gameTabHandlersRef.current?.reset?.()
    setGameInvitePending(null)
    setGameOnMainScreen(false)
    setActiveGameDescriptor(null)
    // Reset local audio and video to enabled (unmuted and video on)
    setAudioEnabled(true)
    setVideoEnabled(true)

    // Update media tracks immediately if stream exists
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = true
      }
      if (audioTrack) {
        audioTrack.enabled = true
      }
    }

    // Clean up current connection first
    cleanupPeer()
    // Don't reset messages - keep chat history persistent
    // setMessages([]) - REMOVED to persist chat

    // Optionally log disconnect to console, but avoid noisy chat messages (no peer/db IDs)
    if (previousPeerId) {
      console.log('Peer disconnected:', previousPeerName || 'Peer')
    }

    // Send next request to server.
    // pendingPeerBeforeNext is the peer we were mid-setup with (Initiator had not yet
    // sent an offer, or Responder was waiting for one).  Sending it lets the server
    // dispatch 'partner_left' to that peer so they are not stranded indefinitely.
    sendWs({
      type: 'next',
      ...(pendingPeerBeforeNext ? { pendingPeerId: pendingPeerBeforeNext } : {}),
    })

    // Request new match after a short delay to ensure cleanup is complete
    setTimeout(() => {
      isProcessingNextRef.current = false
      if (endCallRequestedRef.current) return
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
        console.log('handleNext: Sending ready request')
        sendReadyRequest()
      }
    }, 500)
  }

  handleNextRef.current = handleNext

  function sendChat(text) {
    if (dataChannelRef.current && dataChannelRef.current.readyState === 'open') {
      try {
        const id = String(++messageIdCounterRef.current)
        const payload = JSON.stringify({ type: 'chat', text, id })
        dataChannelRef.current.send(payload)
        appendMessage('you', text, userName || 'You', { id, seen: false })
      } catch (err) {
        console.error('Error sending chat message:', err)
        appendSystem('Failed to send message')
      }
    } else {
      console.warn('Data channel not ready. State:', dataChannelRef.current?.readyState)
    }
  }

  function sendChatTyping() {
    if (dataChannelRef.current && dataChannelRef.current.readyState === 'open') {
      try {
        dataChannelRef.current.send(JSON.stringify({ type: 'chatTyping' }))
      } catch {
        // ignore
      }
    }
  }

  function sendSeenForMessages(partnerMessageIds: string[]) {
    if (!partnerMessageIds || partnerMessageIds.length === 0) return
    if (!dataChannelRef.current || dataChannelRef.current.readyState !== 'open') return

    const set = acknowledgedPartnerMessageIdsRef.current
    let hasNew = false
    for (const id of partnerMessageIds) {
      if (!set.has(id)) {
        set.add(id)
        hasNew = true
      }
    }
    if (!hasNew) return

    try {
      const payload = JSON.stringify({
        type: 'seen',
        seenIds: Array.from(set),
      })
      dataChannelRef.current.send(payload)
    } catch (err) {
      console.error('Error sending seen status:', err)
    }
  }

  function sendVideoStatus(enabled?: boolean) {
    if (dataChannelRef.current && dataChannelRef.current.readyState === 'open') {
      try {
        const videoStatus = JSON.stringify({
          type: 'videoStatus',
          enabled: enabled !== undefined ? enabled : videoEnabled
        })
        dataChannelRef.current.send(videoStatus)
      } catch (err) {
        console.error('Error sending video status:', err)
      }
    }
  }

  function toggleVideo() {
    if (localStreamRef.current) {
      const videoTrack = localStreamRef.current.getVideoTracks()[0]
      if (videoTrack) {
        const newEnabled = !videoTrack.enabled
        videoTrack.enabled = newEnabled
        setVideoEnabled(newEnabled)
        // Send video status to peer
        sendVideoStatus(newEnabled)
      }
    }
  }

  function sendMuteStatus(muted?: boolean) {
    if (dataChannelRef.current && dataChannelRef.current.readyState === 'open') {
      try {
        const muteStatus = JSON.stringify({
          type: 'muteStatus',
          muted: muted !== undefined ? muted : !audioEnabled
        })
        dataChannelRef.current.send(muteStatus)
      } catch (err) {
        console.error('Error sending mute status:', err)
      }
    }
  }

  function sendGameMessage(msg) {
    if (dataChannelRef.current?.readyState === 'open') {
      try {
        dataChannelRef.current.send(JSON.stringify(msg))
      } catch (err) {
        console.error('Error sending game message:', err)
      }
    }
  }

  function toggleAudio() {
    if (localStreamRef.current) {
      const audioTrack = localStreamRef.current.getAudioTracks()[0]
      if (audioTrack) {
        const newEnabled = !audioTrack.enabled
        audioTrack.enabled = newEnabled
        setAudioEnabled(newEnabled)
        // Send mute status to peer (muted = !enabled)
        sendMuteStatus(!newEnabled)
      }
    }
  }

  function handleEndCall() {
    console.group('%c📴 END CALL — Teardown Sequence', 'color:#ef4444;font-size:14px;font-weight:bold')

    // ── Step 1: Mark call as ending ──────────────────────────────────────────
    // Must happen first so every async guard (startCall, datachannel onclose,
    // matched-message handler) sees the flag immediately and aborts.
    console.log('[EndCall 1/5] Marking endCallRequested=true, clearing pendingMatch')
    endCallRequestedRef.current = true
    // Nulling pendingMatchPeerIdRef ensures any in-flight startCall hits
    // throwIfMatchStale and aborts immediately without re-acquiring the camera.
    pendingMatchPeerIdRef.current = null

    // ── Step 2: Stop hardware tracks DIRECTLY & IMMEDIATELY ──────────────────
    // Root-cause fix: we stop every track from the live stream ref BEFORE any
    // other cleanup can null out localStreamRef or race with an async startCall.
    // This is the definitive hardware release — cleanupPeer → stopMediaStreamTracks
    // is a safety-net for any residual tracks, but this is the primary action.
    const activeStream = localStreamRef.current
    if (activeStream) {
      const videoTracks = activeStream.getVideoTracks()
      const audioTracks = activeStream.getAudioTracks()
      console.log(
        `[EndCall 2/5] Stopping ${videoTracks.length} video + ${audioTracks.length} audio track(s) — releasing camera & mic hardware`,
      )
      videoTracks.forEach((t) => {
        const before = t.readyState
        try {
          t.stop()
          console.log(`%c[EndCall]   ✅ VIDEO stopped — label: "${t.label}", ${before} → ${t.readyState}`, 'color:#22c55e')
        } catch (err) {
          console.error(`[EndCall]   ❌ VIDEO stop FAILED — label: "${t.label}":`, err)
        }
      })
      audioTracks.forEach((t) => {
        const before = t.readyState
        try {
          t.stop()
          console.log(`%c[EndCall]   ✅ AUDIO stopped — label: "${t.label}", ${before} → ${t.readyState}`, 'color:#22c55e')
        } catch (err) {
          console.error(`[EndCall]   ❌ AUDIO stop FAILED — label: "${t.label}":`, err)
        }
      })
    } else {
      // This happens when End Call is pressed during the pre-flight teardown
      // window inside startCall (getUserMedia not yet resolved).  The race check
      // at line ~978 inside startCall will stop any newly-acquired tracks.
      console.warn(
        '[EndCall 2/5] localStreamRef is null — no active stream to stop directly. ' +
        'If getUserMedia is in-flight, the startCall race-guard will stop those tracks.',
      )
    }

    // ── Step 3: Detach video elements immediately ─────────────────────────────
    console.log('[EndCall 3/5] Detaching video elements (srcObject → null)')
    if (localVideoRef.current) localVideoRef.current.srcObject = null
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null

    // ── Step 4: Signal server + full WebRTC teardown ──────────────────────────
    console.log('[EndCall 4/5] Sending "leave" signal + tearing down peer connection')
    sendWs({ type: 'leave' })
    cleanupPeer()

    // ── Step 5: Navigate away ─────────────────────────────────────────────────
    console.log('[EndCall 5/5] Teardown complete → calling onEndCall (navigate to home)')
    console.groupEnd()
    onEndCall()
  }

  // Applied locally when the PEER requests a quality change (they want to receive us at this quality)
  async function applyLocalVideoQuality(quality: VideoQuality) {
    if (!pcRef.current) return
    const preset = VIDEO_QUALITY_PRESETS[quality]
    const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video')
    if (!sender) return
    try {
      await applyVideoSenderEncoding(sender, {
        height: preset.height,
        frameRate: preset.frameRate,
        maxBitrate: preset.maxBitrate,
      })
    } catch (err) {
      console.error('Error applying local video quality:', err)
    }
  }

  // Called when the user picks a quality — requests the PEER to send at that quality
  function changeVideoQuality(quality: VideoQuality) {
    videoQualityRef.current = quality
    setVideoQuality(quality)
    if (dataChannelRef.current?.readyState === 'open') {
      try {
        dataChannelRef.current.send(JSON.stringify({ type: 'videoQualityRequest', quality }))
      } catch (err) {
        console.error('Error sending quality request:', err)
      }
    }
  }

  const isConnected = matched && !isConnecting

  // Poll WebRTC stats every second to compute upload/download bitrates
  useEffect(() => {
    if (!isConnected) {
      setUploadSpeed(null)
      setDownloadSpeed(null)
      prevStatsRef.current = null
      return
    }

    const interval = setInterval(async () => {
      if (!pcRef.current) return
      try {
        const stats = await pcRef.current.getStats()
        const { bytesSent, bytesReceived } = sumRtpBytesFromStats(stats)

        const now = Date.now()
        if (prevStatsRef.current) {
          const dt = (now - prevStatsRef.current.timestamp) / 1000
          const upBps = ((bytesSent - prevStatsRef.current.bytesSent) * 8) / dt
          const downBps = ((bytesReceived - prevStatsRef.current.bytesReceived) * 8) / dt
          setUploadSpeed(Math.max(0, upBps))
          setDownloadSpeed(Math.max(0, downBps))
        }
        prevStatsRef.current = { bytesSent, bytesReceived, timestamp: now }
      } catch {
        // getStats can throw if peer connection is closed
      }
    }, 1000)

    return () => {
      clearInterval(interval)
      prevStatsRef.current = null
    }
  }, [isConnected])

  // Handle resize logic
  const _handleResizeStart = (e) => {
    setIsResizing(true)
    e.preventDefault()
  }

  const handleResize = (e) => {
    if (!isResizing || !containerRef.current) return

    const container = containerRef.current
    const rect = container.getBoundingClientRect()
    const isMobile = window.innerWidth < 768 // md breakpoint

    if (isMobile) {
      // Vertical resize (mobile)
      const clientY = e.touches ? e.touches[0].clientY : e.clientY
      const newHeight = ((clientY - rect.top) / rect.height) * 100
      // Constrain between 10% and 90% to allow very small sizes
      const constrainedHeight = Math.max(10, Math.min(90, newHeight))
      setVideoSize({ width: null, height: constrainedHeight })
    } else {
      // Horizontal resize (desktop)
      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const newWidth = ((clientX - rect.left) / rect.width) * 100
      // Constrain between 10% and 90% to allow very small sizes
      const constrainedWidth = Math.max(10, Math.min(90, newWidth))
      setVideoSize({ width: constrainedWidth, height: null })
    }
  }

  const handleResizeEnd = () => {
    setIsResizing(false)
  }

  // Fullscreen toggle: desktop = F11-like browser fullscreen; mobile = hide nav + bottom bar
  const handleFullscreenClick = () => {
    if (isDesktopLayout) {
      toggleBrowserFullscreen()
    } else {
      setMobileVideoFullscreen((prev) => !prev)
    }
  }

  // Picture-in-Picture handlers
  const toggleRemotePip = useCallback(async () => {
    try {
      if (!document.pictureInPictureEnabled) return
      const videoEl = remoteVideoRef.current
      if (!videoEl) return
      if (document.pictureInPictureElement === videoEl) {
        await document.exitPictureInPicture()
      } else {
        await videoEl.requestPictureInPicture()
      }
    } catch (err) {
      console.error('Remote PiP error:', err)
    }
  }, [])

  const toggleLocalPip = useCallback(async () => {
    try {
      if (!document.pictureInPictureEnabled) return
      const videoEl = localVideoRef.current
      if (!videoEl) return
      if (document.pictureInPictureElement === videoEl) {
        await document.exitPictureInPicture()
      } else {
        await videoEl.requestPictureInPicture()
      }
    } catch (err) {
      console.error('Local PiP error:', err)
    }
  }, [])

  // Sync PiP active state when browser changes PiP (e.g. user closes via OS controls)
  useEffect(() => {
    const handlePipChange = () => {
      setRemotePipActive(document.pictureInPictureElement === remoteVideoRef.current)
      setLocalPipActive(document.pictureInPictureElement === localVideoRef.current)
    }
    document.addEventListener('pictureinpicturechange', handlePipChange)
    return () => document.removeEventListener('pictureinpicturechange', handlePipChange)
  }, [])

  useEffect(() => {
    if (isResizing) {
      const handleMouseMove = (e) => handleResize(e)
      const handleMouseUp = () => handleResizeEnd()
      const handleTouchMove = (e) => handleResize(e)
      const handleTouchEnd = () => handleResizeEnd()

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.addEventListener('touchmove', handleTouchMove, { passive: false })
      document.addEventListener('touchend', handleTouchEnd)

      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.removeEventListener('touchmove', handleTouchMove)
        document.removeEventListener('touchend', handleTouchEnd)
      }
    }
  }, [isResizing])

  // On mobile: when chat/game panel toggles, reset local video to default position so it stays visible inside the video div.
  useEffect(() => {
    if (!isDesktopLayout) {
      setLocalVideoPosition({ x: null, y: null })
    }
  }, [isDesktopLayout, mobilePanelOpen])

  // Adjust local video position when container size changes (floating overlay only when !gameOnMainScreen).
  // Re-run when panel width, mobile panel state, or mobile slider (video height %) changes so the small video stays inside the parent video div.
  useEffect(() => {
    if (!remoteVideoContainerRef.current || !localVideoContainerRef.current) return
    if (isDragging || isResizingLocal) return // Don't adjust while user is dragging/resizing the local video

    // Use a small timeout so DOM has updated after layout change (e.g. panel resize, mobile panel toggle, slider drag)
    const timeoutId = setTimeout(() => {
      const container = remoteVideoContainerRef.current
      const videoContainer = localVideoContainerRef.current
      if (!container || !videoContainer) return

      const containerRect = container.getBoundingClientRect()
      const videoRect = videoContainer.getBoundingClientRect()

      // Get current position from state or calculate from DOM
      let currentX = localVideoPosition.x
      let currentY = localVideoPosition.y

      // If position is null (default), get it from DOM and initialize
      if (currentX === null || currentY === null) {
        currentX = videoRect.left - containerRect.left
        currentY = videoRect.top - containerRect.top
        // Initialize position - will be constrained in next render if needed
        setLocalVideoPosition({ x: currentX, y: currentY })
        return
      }

      const currentWidth = localVideoSize.width || videoRect.width
      const currentHeight = localVideoSize.height || videoRect.height

      // Constrain position to container bounds (keep small video inside parent video div; moves with slider)
      const maxX = Math.max(0, containerRect.width - currentWidth)
      const maxY = Math.max(0, containerRect.height - currentHeight)

      const newX = Math.max(0, Math.min(currentX, maxX))
      const newY = Math.max(0, Math.min(currentY, maxY))

      // Only update if position changed
      if (newX !== currentX || newY !== currentY) {
        setLocalVideoPosition({ x: newX, y: newY })
      }
    }, 10)

    return () => clearTimeout(timeoutId)
  }, [videoSize, localVideoSize, isDragging, isResizingLocal, localVideoPosition, panelWidth, mobilePanelOpen, isDesktopLayout, mobileVideoHeightPercent])

  // Handle drag logic for local video
  const _handleDragStart = (e) => {
    // Don't start drag if clicking on resize handle
    if (e.target.closest('.resize-handle')) {
      return
    }

    if (!localVideoContainerRef.current || !remoteVideoContainerRef.current) return

    setIsDragging(true)
    const container = remoteVideoContainerRef.current
    const videoContainer = localVideoContainerRef.current
    const containerRect = container.getBoundingClientRect()
    const videoRect = videoContainer.getBoundingClientRect()

    // Calculate offset from mouse/touch to video container
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    const offsetX = clientX - videoRect.left
    const offsetY = clientY - videoRect.top

    setDragOffset({ x: offsetX, y: offsetY })

    // If position is null (default), initialize it to current position
    if (localVideoPosition.x === null || localVideoPosition.y === null) {
      const currentX = videoRect.left - containerRect.left
      const currentY = videoRect.top - containerRect.top
      setLocalVideoPosition({ x: currentX, y: currentY })
    }

    e.preventDefault()
    e.stopPropagation()
  }

  const handleDrag = (e) => {
    if (!isDragging || !remoteVideoContainerRef.current || !localVideoContainerRef.current) return

    const container = remoteVideoContainerRef.current
    const videoContainer = localVideoContainerRef.current
    const containerRect = container.getBoundingClientRect()
    const videoRect = videoContainer.getBoundingClientRect()

    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    // Calculate new position relative to container
    let newX = clientX - containerRect.left - dragOffset.x
    let newY = clientY - containerRect.top - dragOffset.y

    // Constrain to container bounds
    const maxX = containerRect.width - videoRect.width
    const maxY = containerRect.height - videoRect.height

    newX = Math.max(0, Math.min(newX, maxX))
    newY = Math.max(0, Math.min(newY, maxY))

    setLocalVideoPosition({ x: newX, y: newY })
    e.preventDefault()
    e.stopPropagation()
  }

  const handleDragEnd = () => {
    setIsDragging(false)
    setDragOffset({ x: 0, y: 0 })
  }

  // Handle resize logic for local video
  const _handleLocalResizeStart = (e, corner) => {
    if (!localVideoContainerRef.current || !remoteVideoContainerRef.current) return

    setIsResizingLocal(true)
    const container = remoteVideoContainerRef.current
    const videoContainer = localVideoContainerRef.current
    const containerRect = container.getBoundingClientRect()
    const videoRect = videoContainer.getBoundingClientRect()

    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    // Get current size (use state if set, otherwise use actual dimensions)
    const currentWidth = localVideoSize.width || videoRect.width
    const currentHeight = localVideoSize.height || videoRect.height

    // Get current position (use state if set, otherwise calculate from rect)
    let currentX = localVideoPosition.x
    let currentY = localVideoPosition.y

    if (currentX === null || currentY === null) {
      currentX = videoRect.left - containerRect.left
      currentY = videoRect.top - containerRect.top
      setLocalVideoPosition({ x: currentX, y: currentY })
    }

    setResizeStart({
      x: clientX,
      y: clientY,
      width: currentWidth,
      height: currentHeight,
      startX: currentX,
      startY: currentY,
      corner
    })

    e.preventDefault()
    e.stopPropagation()
  }

  const handleLocalResize = (e) => {
    if (!isResizingLocal || !remoteVideoContainerRef.current || !localVideoContainerRef.current) return

    const container = remoteVideoContainerRef.current
    const containerRect = container.getBoundingClientRect()

    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY

    const deltaX = clientX - resizeStart.x
    const deltaY = clientY - resizeStart.y

    const minSize = 80 // Minimum width/height in pixels
    const maxSize = Math.min(containerRect.width * 0.8, containerRect.height * 0.8) // Max 80% of container

    let newWidth = resizeStart.width
    let newHeight = resizeStart.height
    let newX = resizeStart.startX
    let newY = resizeStart.startY

    // Handle different corners
    if (resizeStart.corner === 'se') {
      // Southeast (bottom-right) - resize from top-left
      newWidth = Math.max(minSize, Math.min(maxSize, resizeStart.width + deltaX))
      newHeight = Math.max(minSize, Math.min(maxSize, resizeStart.height + deltaY))
    } else if (resizeStart.corner === 'sw') {
      // Southwest (bottom-left) - resize from top-right
      newWidth = Math.max(minSize, Math.min(maxSize, resizeStart.width - deltaX))
      newHeight = Math.max(minSize, Math.min(maxSize, resizeStart.height + deltaY))
      newX = resizeStart.startX + (resizeStart.width - newWidth)
    } else if (resizeStart.corner === 'ne') {
      // Northeast (top-right) - resize from bottom-left
      newWidth = Math.max(minSize, Math.min(maxSize, resizeStart.width + deltaX))
      newHeight = Math.max(minSize, Math.min(maxSize, resizeStart.height - deltaY))
      newY = resizeStart.startY + (resizeStart.height - newHeight)
    } else if (resizeStart.corner === 'nw') {
      // Northwest (top-left) - resize from bottom-right
      newWidth = Math.max(minSize, Math.min(maxSize, resizeStart.width - deltaX))
      newHeight = Math.max(minSize, Math.min(maxSize, resizeStart.height - deltaY))
      newX = resizeStart.startX + (resizeStart.width - newWidth)
      newY = resizeStart.startY + (resizeStart.height - newHeight)
    }

    // Constrain position to container bounds
    const maxX = containerRect.width - newWidth
    const maxY = containerRect.height - newHeight
    newX = Math.max(0, Math.min(newX, maxX))
    newY = Math.max(0, Math.min(newY, maxY))

    setLocalVideoSize({ width: newWidth, height: newHeight })
    setLocalVideoPosition({ x: newX, y: newY })

    e.preventDefault()
    e.stopPropagation()
  }

  const handleLocalResizeEnd = () => {
    setIsResizingLocal(false)
    setResizeStart({ x: 0, y: 0, width: 0, height: 0, startX: 0, startY: 0, corner: null })
  }

  // Add event listeners for dragging
  useEffect(() => {
    if (isDragging) {
      const handleMouseMove = (e) => handleDrag(e)
      const handleMouseUp = () => handleDragEnd()
      const handleTouchMove = (e) => handleDrag(e)
      const handleTouchEnd = () => handleDragEnd()

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.addEventListener('touchmove', handleTouchMove, { passive: false })
      document.addEventListener('touchend', handleTouchEnd)

      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.removeEventListener('touchmove', handleTouchMove)
        document.removeEventListener('touchend', handleTouchEnd)
      }
    }
  }, [isDragging, dragOffset, localVideoPosition])


  // Split video divider drag: resize remote vs local video panes
  useEffect(() => {
    if (!isDraggingSplitDivider) return
    const container = remoteVideoContainerRef.current
    const padding = 6 // p-1.5 = 6px
    const onMove = (e) => {
      if (!container) return
      const rect = container.getBoundingClientRect()
      const clientX = e.touches ? e.touches[0].clientX : e.clientX
      const clientY = e.touches ? e.touches[0].clientY : e.clientY
      if (videoLayout === 'side-by-side') {
        const x = clientX - rect.left - padding
        const totalW = rect.width - padding * 2
        const percent = Math.round(Math.max(15, Math.min(85, (x / totalW) * 100)))
        setSplitRatio(percent)
      } else {
        const y = clientY - rect.top - padding
        const totalH = rect.height - padding * 2
        const percent = Math.round(Math.max(15, Math.min(85, (y / totalH) * 100)))
        setSplitRatio(percent)
      }
      e.preventDefault()
    }
    const onEnd = () => setIsDraggingSplitDivider(false)
    document.addEventListener('mousemove', onMove)
    document.addEventListener('mouseup', onEnd)
    document.addEventListener('touchmove', onMove, { passive: false })
    document.addEventListener('touchend', onEnd)
    return () => {
      document.removeEventListener('mousemove', onMove)
      document.removeEventListener('mouseup', onEnd)
      document.removeEventListener('touchmove', onMove)
      document.removeEventListener('touchend', onEnd)
    }
  }, [isDraggingSplitDivider, videoLayout])

  // Add event listeners for resizing local video
  useEffect(() => {
    if (isResizingLocal) {
      const handleMouseMove = (e) => handleLocalResize(e)
      const handleMouseUp = () => handleLocalResizeEnd()
      const handleTouchMove = (e) => handleLocalResize(e)
      const handleTouchEnd = () => handleLocalResizeEnd()

      document.addEventListener('mousemove', handleMouseMove)
      document.addEventListener('mouseup', handleMouseUp)
      document.addEventListener('touchmove', handleTouchMove, { passive: false })
      document.addEventListener('touchend', handleTouchEnd)

      return () => {
        document.removeEventListener('mousemove', handleMouseMove)
        document.removeEventListener('mouseup', handleMouseUp)
        document.removeEventListener('touchmove', handleTouchMove)
        document.removeEventListener('touchend', handleTouchEnd)
      }
    }
  }, [isResizingLocal, resizeStart])


  const isLight = theme === 'light'

  return (
    <>
      <ReportModal
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
        theme={theme}
        userReportedId={peerDbId}
        userReporterId={localDbId}
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onThemeChange={(newTheme: 'light' | 'dark') => setTheme(newTheme)}
        userName={userName}
        initialTab={initialSettingsTab}
      />
      {mediaAccessModalKind ? (
        <div
          className="fixed inset-0 z-[300] flex items-center justify-center p-4 bg-black/55 backdrop-blur-md"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="media-access-modal-title"
          aria-describedby="media-access-modal-desc"
        >
          <div
            className={`relative max-w-md w-full rounded-2xl shadow-2xl border p-6 sm:p-8 ${isLight ? 'bg-white border-slate-200' : 'bg-slate-900 border-slate-600'
              }`}
          >
            <h2
              id="media-access-modal-title"
              className={`text-xl font-bold tracking-tight mb-3 ${isLight ? 'text-slate-900' : 'text-white'}`}
            >
              {mediaAccessModalKind === 'in_use'
                ? 'Camera or mic in use'
                : mediaAccessModalKind === 'permission'
                  ? 'Permission required'
                  : 'Could not start call'}
            </h2>
            <p
              id="media-access-modal-desc"
              className={`text-sm leading-relaxed mb-8 ${isLight ? 'text-slate-600' : 'text-slate-300'}`}
            >
              {mediaAccessModalKind === 'in_use'
                ? 'Your camera or microphone is still in use by another application. Close that application and try again'
                : mediaAccessModalKind === 'permission'
                  ? 'Allow camera and microphone access for this site in your browser settings, then click Try again.'
                  : 'We could not access your camera or microphone. Check that a device is connected and working, then click Try again.'}
            </p>
            <button
              type="button"
              onClick={
                mediaAccessModalKind === 'in_use'
                  ? handleMediaAccessInUseModalClose
                  : handleMediaAccessModalTryAgain
              }
              className={`w-full py-3.5 rounded-xl font-semibold text-white shadow-lg transition-colors ${isLight
                ? 'bg-violet-600 hover:bg-violet-700 shadow-violet-500/25'
                : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 shadow-fuchsia-500/20'
                }`}
            >
              {mediaAccessModalKind === 'in_use' ? 'Close' : 'Try again'}
            </button>
          </div>
        </div>
      ) : null}
      <div
        ref={mainContainerRef}
        className={`${isLight ? 'bg-[#f0f0f5]' : 'bg-gradient-to-br from-[#050816] via-[#020617] to-black'} p-0`}
        style={{
          height: viewportHeight,
          maxHeight: viewportHeight,
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          overflow: 'hidden',
          minHeight: 0,
        }}
      >
        {/* ── Main white card ── */}
        <div
          className={`h-full flex flex-col overflow-hidden ${isLight ? 'bg-white shadow-md' : 'bg-[#020617] shadow-2xl border border-slate-800'
            }`}
        >
          {/* ── Navigation bar (visibility controlled only by setting) ── */}
          {!hideNavBar && (
            <DashboardNav
              onlineCount={onlineCount}
              theme={theme}
              onThemeChange={toggleTheme}
              onEndCall={handleEndCall}
              onOpenSettings={(tab) => {
                setInitialSettingsTab(tab || 'account')
                setIsSettingsOpen(true)
              }}
              notifyCooldownRemaining={notifyCooldownRemaining}
              onNotify={() => {
                if (notifyCooldownRemaining > 0) return
                if (wsRef.current?.readyState === WebSocket.OPEN) {
                  wsRef.current.send(JSON.stringify({ type: 'notifyLobbyWaiting' }))
                  setNotifyCooldownRemaining(60)
                }
              }}
            />
          )}

          {/* ── Body: video + self-view/chat (stacked on mobile, side-by-side on desktop) ── */}
          <div
            ref={containerRef}
            className="flex-1 flex flex-col min-h-0 overflow-hidden"
          >
            <div className="flex-1 flex flex-col md:flex-row gap-3 md:gap-0 pt-2 px-2 pb-0 md:pt-3 md:px-3 md:pb-2 min-h-0 overflow-hidden relative">
              {/* ── Left: main area (remote video when no game on main; game rendered here when game on main) ── */}
              {(() => {
                const activeGameForMain = gameOnMainScreen ? activeGameDescriptor : null
                return (
                  <div
                    ref={leftColumnRef}
                    className={`flex-1 flex flex-col relative min-h-0 min-w-0`}
                    style={{
                      ...(gameOnMainScreen ? { minHeight: '50vh' } : {}),
                      ...(!isDesktopLayout
                        ? mobilePanelOpen
                          ? { flex: 'none', height: `${mobileVideoHeightPercent}%` }
                          : { flex: '1 1 0', minHeight: 0 }
                        : {}),
                    }}
                  >
                    {gameOnMainScreen && (
                      <MainGameContainer
                        activeGame={activeGameForMain}
                        userName={userName}
                        peerUsername={peerUsername}
                        isLight={isLight}
                        sendGameMessage={sendGameMessage}
                        gameTabHandlersRef={gameTabHandlersRef}
                        gameMessageHandlerRef={gameMessageHandlerRef}
                        onExitGame={() => {
                          setGameOnMainScreen(false)
                          setActiveGameDescriptor(null)
                        }}
                      />
                    )}
                    {!gameOnMainScreen && (
                      <>
                      {videoLayout === 'overlap' ? (
                      <div
                        ref={remoteVideoContainerRef}
                        className={`w-full flex-1 min-h-0 rounded-2xl md:rounded-3xl overflow-hidden relative ${maintainAspectRatio ? 'bg-black' : (isLight ? 'bg-gray-200' : 'bg-[#050816]')
                          }`}
                      >
                        {/* Remote video / connecting state */}
                        {isConnected ? (
                          <>
                            <video
                              ref={remoteVideoCallbackRef}
                              autoPlay
                              playsInline
                              className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'} ${isRemoteFlipped ? '-scale-x-100' : ''}`}
                            />
                            {!peerVideoEnabled && (
                              <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                                <div className="text-center">
                                  <VideoOff className="w-14 h-14 text-gray-400 mx-auto mb-3" />
                                  <p className="text-gray-400 text-sm">Video Off</p>
                                </div>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <div className="text-center">
                              <div
                                className={`w-12 h-12 border-4 rounded-full animate-spin mx-auto mb-5 ${isLight
                                    ? 'border-gray-200 border-t-[#1337ec]'
                                    : 'border-gray-700 border-t-blue-400'
                                  }`}
                              />
                              <p
                                className={`text-xl font-semibold mb-2 ${isLight ? 'text-gray-700' : 'text-gray-200'
                                  }`}
                              >
                                Connecting to someone…
                              </p>
                              <p className={`text-sm ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>
                                Please wait
                              </p>
                            </div>
                          </div>
                        )}

                        {/* ── Peer badge + mobile network speed (bottom-left) ── */}
                        {!hideUserInfo && (peerUsername || isConnected) && (
                          <div className="absolute bottom-3 left-3 z-10 flex flex-col items-start gap-1">
                            {peerUsername && (
                              <div
                                className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 shadow-sm ${
                                  isLight
                                    ? 'bg-white/90 backdrop-blur-sm'
                                    : 'bg-slate-800/95 backdrop-blur-sm border border-slate-700'
                                }`}
                              >
                                <span
                                  className={`text-sm font-medium ${isLight ? 'text-gray-800' : 'text-gray-200'}`}
                                >
                                  {formatUserVideoLabel(peerUsername ?? 'Guest', false, peerDbId)}
                                </span>
                              </div>
                            )}
                            {/* network speed badges removed */}
                          </div>
                        )}

                        {/* network speed badges removed */}

                        {!hideUserInfo && (
                          <>
                            {/* ── Flip remote video – moved to top-right ── */}
                            <button
                              type="button"
                              onClick={() => setIsRemoteFlipped((prev) => !prev)}
                              className={`absolute top-3 right-3 z-10 w-9 h-9 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                                isLight
                                  ? 'bg-white/90 backdrop-blur-sm hover:bg-white'
                                  : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                              }`}
                              title={isRemoteFlipped ? 'Unflip other video' : 'Flip other video'}
                            >
                              <FlipHorizontal2 className={`w-4 h-4 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                            </button>

                            {/* ── PiP button – remote video (overlap layout) ── */}
                            {document.pictureInPictureEnabled && isConnected && (
                              <button
                                type="button"
                                onClick={toggleRemotePip}
                                className={`absolute top-3 right-14 z-10 w-9 h-9 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                                  remotePipActive
                                    ? isLight
                                      ? 'bg-blue-100 text-[#1337ec] hover:bg-blue-200'
                                      : 'bg-indigo-900/70 text-indigo-300 hover:bg-indigo-900 border border-indigo-500/50'
                                    : isLight
                                      ? 'bg-white/90 backdrop-blur-sm hover:bg-white'
                                      : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                                }`}
                                title={remotePipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (peer)'}
                              >
                                <PictureInPicture2 className={`w-4 h-4 ${remotePipActive ? '' : isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                              </button>
                            )}
                          </>
                        )}

                        {/* ── Peer muted indicator ── */}
                        {peerAudioMuted && isConnected && (
                          <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-red-500/90 backdrop-blur-sm rounded-full px-3 py-1.5">
                            <MicOff className="w-3.5 h-3.5 text-white" />
                            <span className="text-xs text-white font-medium">Muted</span>
                          </div>
                        )}

                        {/* Floating moveable/resizable self-view (only when not in game-on-main mode) */}
                        {!gameOnMainScreen && (
                          <div
                            ref={localVideoContainerRef}
                            className={`absolute rounded-xl overflow-hidden shadow-lg border-2 border-white/50 cursor-move select-none touch-none z-20 ${isLight ? 'bg-gray-200' : 'bg-[#050816]'}`}
                            style={{
                              ...(localVideoPosition.x != null && localVideoPosition.y != null
                                ? { left: localVideoPosition.x, top: localVideoPosition.y }
                                : { left: 16, top: 16 }),
                              width: localVideoSize.width ?? 200,
                              height: localVideoSize.height ?? 150,
                            }}
                            onMouseDown={_handleDragStart}
                            onTouchStart={_handleDragStart}
                          >
                            <video
                              ref={localVideoCallbackRef}
                              autoPlay
                              muted
                              playsInline
                              className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'} pointer-events-none ${isLocalFlipped ? '-scale-x-100' : ''}`}
                            />
                            {!videoEnabled && (
                              <div className={`absolute inset-0 flex items-center justify-center pointer-events-none ${isLight ? 'bg-gray-200' : 'bg-[#050816]'}`}>
                                <VideoOff className="w-8 h-8 text-gray-500" />
                              </div>
                            )}
                            {!hideUserInfo && (
                              <>
                                <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-sm truncate max-w-[80%] pointer-events-none">
                                  {formatUserVideoLabel(userName, true, localDbId)}
                                </div>
                                <button
                                  type="button"
                                  className="absolute top-1 right-1 w-6 h-6 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center transition-colors cursor-pointer pointer-events-auto"
                                  onClick={(e) => {
                                    e.stopPropagation()
                                    setIsLocalFlipped((prev) => !prev)
                                  }}
                                  title={isLocalFlipped ? 'Unflip your video' : 'Flip your video'}
                                >
                                  <FlipHorizontal2 className="w-3 h-3 text-white" />
                                </button>
                                {document.pictureInPictureEnabled && (
                                  <button
                                    type="button"
                                    className={`absolute top-1 right-8 w-6 h-6 rounded-full flex items-center justify-center transition-colors cursor-pointer pointer-events-auto ${
                                      localPipActive ? 'bg-indigo-500/80 hover:bg-indigo-500' : 'bg-black/50 hover:bg-black/70'
                                    }`}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      toggleLocalPip()
                                    }}
                                    title={localPipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (you)'}
                                  >
                                    <PictureInPicture2 className="w-3 h-3 text-white" />
                                  </button>
                                )}
                              </>
                            )}
                            <div
                              className="resize-handle absolute top-0 left-0 w-5 h-5 cursor-nw-resize flex items-start justify-start p-0.5 bg-black/40 hover:bg-black/60 rounded-br"
                              onMouseDown={(e) => { e.stopPropagation(); _handleLocalResizeStart(e, 'nw') }}
                              onTouchStart={(e) => { e.stopPropagation(); _handleLocalResizeStart(e, 'nw') }}
                              aria-label="Resize"
                            >
                              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M2 2H4V4H2V2ZM2 6H4V8H2V6ZM6 2H8V4H6V2ZM6 6H8V8H6V6ZM10 2H12V4H10V2Z" /></svg>
                            </div>
                            <div
                              className="resize-handle absolute bottom-0 right-0 w-5 h-5 cursor-se-resize flex items-end justify-end p-0.5 bg-black/40 hover:bg-black/60 rounded-tl"
                              onMouseDown={(e) => { e.stopPropagation(); _handleLocalResizeStart(e, 'se') }}
                              onTouchStart={(e) => { e.stopPropagation(); _handleLocalResizeStart(e, 'se') }}
                              aria-label="Resize"
                            >
                              <svg className="w-3 h-3 text-white" viewBox="0 0 24 24" fill="currentColor"><path d="M22 22H20V20H22V22ZM22 18H20V16H22V18ZM18 22H16V20H18V22ZM18 18H16V16H18V18ZM14 22H12V20H14V22Z" /></svg>
                            </div>
                          </div>
                        )}

                      </div>
                      ) : (
                      /* ── Split layout: side-by-side or top-bottom ── */
                      <div
                        ref={remoteVideoContainerRef}
                        className={`w-full flex-1 min-h-0 overflow-hidden flex ${videoLayout === 'side-by-side' ? 'flex-row' : 'flex-col'} rounded-2xl md:rounded-3xl p-1.5 ${maintainAspectRatio ? 'bg-black' : (isLight ? 'bg-gray-200' : 'bg-[#0a0a1a]')} ${isDraggingSplitDivider ? (videoLayout === 'side-by-side' ? 'cursor-col-resize' : 'cursor-row-resize') : ''}`}
                        style={{ userSelect: isDraggingSplitDivider ? 'none' : undefined }}
                      >
                        {/* Remote video pane */}
                        <div
                          className={`relative overflow-hidden rounded-xl md:rounded-2xl min-h-0 min-w-0 ${maintainAspectRatio ? 'bg-black' : (isLight ? 'bg-gray-300' : 'bg-[#050816]')}`}
                          style={{ flexBasis: `${splitRatio}%`, flexShrink: 0, flexGrow: 0 }}
                        >
                          {isConnected ? (
                            <>
                              <video
                                ref={remoteVideoCallbackRef}
                                autoPlay
                                playsInline
                                className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'} ${isRemoteFlipped ? '-scale-x-100' : ''}`}
                              />
                              {!peerVideoEnabled && (
                                <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                                  <div className="text-center">
                                    <VideoOff className="w-10 h-10 text-gray-400 mx-auto mb-2" />
                                    <p className="text-gray-400 text-sm">Video Off</p>
                                  </div>
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="w-full h-full flex items-center justify-center">
                              <div className="text-center">
                                <div className={`w-10 h-10 border-4 rounded-full animate-spin mx-auto mb-3 ${isLight ? 'border-gray-200 border-t-[#1337ec]' : 'border-gray-700 border-t-blue-400'}`} />
                                <p className={`text-base font-semibold ${isLight ? 'text-gray-700' : 'text-gray-200'}`}>Connecting…</p>
                              </div>
                            </div>
                          )}
                          {!hideUserInfo && peerUsername && (
                            <div
                              className={`absolute bottom-2 left-2 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1 shadow-sm ${
                                isLight
                                  ? 'bg-white/90 backdrop-blur-sm'
                                  : 'bg-slate-800/95 backdrop-blur-sm border border-slate-700'
                              }`}
                            >
                              <span className={`text-xs font-medium ${isLight ? 'text-gray-800' : 'text-gray-200'}`}>
                                {formatUserVideoLabel(peerUsername ?? 'Guest', false, peerDbId)}
                              </span>
                            </div>
                          )}
                          {/* network speed badges removed */}
                          {!hideUserInfo && (
                            <>
                              <button
                                type="button"
                                onClick={() => setIsRemoteFlipped((prev) => !prev)}
                                className={`absolute top-2 right-2 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                                  isLight
                                    ? 'bg-white/90 backdrop-blur-sm hover:bg-white'
                                    : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                                }`}
                                title={isRemoteFlipped ? 'Unflip other video' : 'Flip other video'}
                              >
                                <FlipHorizontal2 className={`w-3.5 h-3.5 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                              </button>
                              {document.pictureInPictureEnabled && isConnected && (
                                <button
                                  type="button"
                                  onClick={toggleRemotePip}
                                  className={`absolute top-2 right-12 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                                    remotePipActive
                                      ? isLight
                                        ? 'bg-blue-100 text-[#1337ec] hover:bg-blue-200'
                                        : 'bg-indigo-900/70 text-indigo-300 hover:bg-indigo-900 border border-indigo-500/50'
                                      : isLight
                                        ? 'bg-white/90 backdrop-blur-sm hover:bg-white'
                                        : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                                  }`}
                                  title={remotePipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (peer)'}
                                >
                                  <PictureInPicture2
                                    className={`w-3.5 h-3.5 ${remotePipActive ? '' : isLight ? 'text-gray-700' : 'text-gray-200'}`}
                                  />
                                </button>
                              )}
                            </>
                          )}
                          {peerAudioMuted && isConnected && (
                            <div className="absolute top-2 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-red-500/90 backdrop-blur-sm rounded-full px-2.5 py-1">
                              <MicOff className="w-3 h-3 text-white" />
                              <span className="text-xs text-white font-medium">Muted</span>
                            </div>
                          )}
                        </div>

                        {/* ── Draggable split divider ── */}
                        <div
                          className={`flex-shrink-0 flex items-center justify-center group transition-colors select-none touch-none z-10 ${
                            videoLayout === 'side-by-side'
                              ? 'w-2.5 cursor-col-resize hover:bg-[#1337ec]/15 active:bg-[#1337ec]/25'
                              : 'h-2.5 cursor-row-resize hover:bg-[#1337ec]/15 active:bg-[#1337ec]/25'
                          }`}
                          onMouseDown={() => setIsDraggingSplitDivider(true)}
                          onTouchStart={() => setIsDraggingSplitDivider(true)}
                          title="Drag to resize"
                        >
                          <div className={`rounded-full transition-colors ${
                            isDraggingSplitDivider
                              ? 'bg-[#1337ec]'
                              : isLight
                                ? 'bg-gray-400/60 group-hover:bg-[#1337ec]/70'
                                : 'bg-white/25 group-hover:bg-[#1337ec]/70'
                          } ${videoLayout === 'side-by-side' ? 'w-0.5 h-10' : 'h-0.5 w-10'}`} />
                        </div>

                        {/* Local video pane */}
                        <div className={`flex-1 relative overflow-hidden rounded-xl md:rounded-2xl min-h-0 min-w-0 ${maintainAspectRatio ? 'bg-black' : (isLight ? 'bg-gray-300' : 'bg-[#050816]')}`}>
                          <video
                            ref={localVideoCallbackRef}
                            autoPlay
                            muted
                            playsInline
                            className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'} ${isLocalFlipped ? '-scale-x-100' : ''}`}
                          />
                          {!videoEnabled && (
                            <div
                              className={`absolute inset-0 flex items-center justify-center ${
                                isLight ? 'bg-gray-300' : 'bg-[#050816]'
                              }`}
                            >
                              <VideoOff className="w-10 h-10 text-gray-500" />
                            </div>
                          )}
                          {!hideUserInfo && (
                            <>
                              <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-sm truncate max-w-[70%]">
                                {formatUserVideoLabel(userName, true, localDbId)}
                              </div>
                              {/* network speed badges removed */}
                              <button
                                type="button"
                                className="absolute top-2 right-2 w-7 h-7 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center transition-colors cursor-pointer"
                                onClick={() => setIsLocalFlipped((prev) => !prev)}
                                title={isLocalFlipped ? 'Unflip your video' : 'Flip your video'}
                              >
                                <FlipHorizontal2 className="w-3.5 h-3.5 text-white" />
                              </button>
                              {document.pictureInPictureEnabled && (
                                <button
                                  type="button"
                                  className={`absolute top-2 right-11 w-7 h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                                    localPipActive ? 'bg-indigo-500/80 hover:bg-indigo-500' : 'bg-black/50 hover:bg-black/70'
                                  }`}
                                  onClick={toggleLocalPip}
                                  title={localPipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (you)'}
                                >
                                  <PictureInPicture2 className="w-3.5 h-3.5 text-white" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      )}

                        {/* ── Controls bar – below video (desktop only) ── */}
                        <div className="hidden md:flex justify-center items-center gap-2 flex-shrink-0 py-1 px-1">
                          {(() => {
                            const pillLight =
                              'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white shadow-md'
                            const pillDark =
                              'bg-slate-700 text-gray-200 hover:bg-slate-600 shadow-md border border-slate-600'
                            const pillOn = isLight ? pillLight : pillDark
                            return (
                              <>
                                {/* Mute toggle */}
                                <button
                                  onClick={toggleAudio}
                                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${!audioEnabled
                                    ? 'bg-red-500 text-white hover:bg-red-600'
                                    : pillOn
                                  }`}
                                  title={audioEnabled ? 'Mute' : 'Unmute'}
                                >
                                  {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                                </button>

                                {/* Video toggle */}
                                <button
                                  onClick={toggleVideo}
                                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${!videoEnabled
                                    ? 'bg-red-500 text-white hover:bg-red-600'
                                    : pillOn
                                  }`}
                                  title={videoEnabled ? 'Turn off video' : 'Turn on video'}
                                >
                                  {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                                </button>

                                {/* Fullscreen – moved to bottom controls */}
                                <button
                                  onClick={handleFullscreenClick}
                                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${pillOn}`}
                                  title={isDesktopLayout ? (isFullscreen ? 'Exit fullscreen' : 'Fullscreen') : (mobileVideoFullscreen ? 'Exit fullscreen' : 'Fullscreen')}
                                >
                                  {(isDesktopLayout ? isFullscreen : mobileVideoFullscreen) ? (
                                    <Minimize2 className="w-4 h-4" />
                                  ) : (
                                    <Maximize2 className="w-4 h-4" />
                                  )}
                                </button>

                              </>
                            )
                          })()}

                          {/* End */}
                          <button
                            onClick={handleEndCall}
                            className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white px-4 py-2.5 rounded-full shadow-md transition-colors font-semibold text-sm cursor-pointer"
                          >
                            <PhoneOff className="w-4 h-4" />
                            End
                          </button>

                          {/* Next */}
                          <button
                            onClick={handleNext}
                            disabled={isConnecting && !matched}
                            className="flex items-center gap-1.5 bg-[#1337ec] hover:bg-[#0f2bb5] active:bg-[#0c228a] disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-full shadow-md transition-colors font-semibold text-sm cursor-pointer"
                          >
                            Next
                            <SkipForward className="w-4 h-4" />
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )
              })()}

              {/* ── Draggable divider (mobile only): show only when panel is open ── */}
              {!isDesktopLayout && mobilePanelOpen && (
                <div
                  className="md:hidden flex-shrink-0 h-1 cursor-row-resize flex items-center justify-center group hover:bg-[#1337ec]/10 active:bg-[#1337ec]/20 transition-colors select-none touch-none"
                  onMouseDown={() => setIsDraggingMobileDivider(true)}
                  onTouchStart={() => setIsDraggingMobileDivider(true)}
                  title="Drag to resize"
                >
                  <div className={`h-0.5 w-8 rounded-full transition-colors ${
                    isDraggingMobileDivider
                      ? 'bg-[#1337ec]'
                      : isLight
                        ? 'bg-gray-300 group-hover:bg-gray-400'
                        : 'bg-slate-600 group-hover:bg-slate-500'
                  }`}
                  />
                </div>
              )}

              {/* ── Draggable / collapsible divider (desktop only) ── */}
              <div
                className="hidden md:flex flex-shrink-0 w-2 items-center justify-center group cursor-col-resize hover:bg-[#1337ec]/10 active:bg-[#1337ec]/20 transition-colors select-none touch-none"
                onMouseDown={() => setIsDraggingPanelDivider(true)}
                onTouchStart={() => setIsDraggingPanelDivider(true)}
                title="Drag to resize panel"
              >
                <div className={`relative w-0.5 h-8 rounded-full transition-colors ${isDraggingPanelDivider ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300 group-hover:bg-gray-400' : 'bg-slate-600 group-hover:bg-slate-500'}`}>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      setIsPanelCollapsed((prev) => !prev)
                    }}
                    className="absolute -right-2 top-1/2 -translate-y-1/2 w-4 h-4 rounded-full flex items-center justify-center bg-black/40 hover:bg-black/60 text-white transition-opacity opacity-60 hover:opacity-100 cursor-pointer"
                    title={isPanelCollapsed ? 'Show side panel' : 'Hide side panel'}
                  >
                    <svg
                      className={`w-2.5 h-2.5 transform transition-transform ${isPanelCollapsed ? 'rotate-180' : ''}`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M10 6l6 6-6 6" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* ── Right column: chat/game (+ game-on-main PiP videos). Always mounted on mobile & desktop when closed/collapsed
                  (zero-size clip) so games, ChatPanel, and video refs are not torn down. ── */}
              <div
                ref={sidePanelClipRef}
                className={`flex w-full flex-col min-h-0 md:flex-shrink-0 md:ml-0 md:overflow-hidden ${
                  !isDesktopLayout && !mobilePanelOpen
                    ? 'flex-none h-0 max-h-0 overflow-hidden opacity-0 pointer-events-none gap-0 p-0'
                    : 'flex-1 md:flex-none gap-3'
                } ${
                  isDesktopLayout && isPanelCollapsed
                    ? 'w-0 min-w-0 max-w-0 overflow-hidden opacity-0 pointer-events-none'
                    : ''
                }`}
                style={{
                  minWidth: 0,
                  ...(isDesktopLayout
                    ? isPanelCollapsed
                      ? { width: 0, minWidth: 0, maxWidth: 0 }
                      : { width: panelWidth, minWidth: panelWidth }
                    : !mobilePanelOpen
                      ? { height: 0, minHeight: 0, maxHeight: 0, flex: '0 0 0' }
                      : {}),
                }}
              >
                {/* Preserve size inside the clip so layout/canvas/video refs stay stable while hidden */}
                <div
                  className="flex flex-col flex-1 min-h-0 gap-3 w-full"
                  style={
                    isDesktopLayout
                      ? { width: panelWidth, minWidth: panelWidth }
                      : !mobilePanelOpen
                        ? { minHeight: `${Math.max(0, 100 - mobileVideoHeightPercent)}vh` }
                        : undefined
                  }
                >
                  {/* When game on main: videos side-by-side on mobile, stacked on desktop; fill available space */}
                  {gameOnMainScreen ? (
                    <div className="flex flex-row md:flex-col gap-2 md:gap-3 flex-1 min-h-0">
                      <div
                        ref={remoteVideoContainerRef}
                        className={`flex-1 min-w-0 min-h-0 rounded-2xl overflow-hidden relative ${isLight ? 'bg-gray-200' : 'bg-[#050816]'
                          }`}
                      >
                        <video
                          ref={remoteVideoCallbackRef}
                          autoPlay
                          playsInline
                          className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'} ${isRemoteFlipped ? '-scale-x-100' : ''}`}
                        />
                        {!peerVideoEnabled && (
                          <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                            <VideoOff className="w-8 h-8 text-gray-400" />
                          </div>
                        )}
                        {peerUsername && (
                          <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 bg-black/60 text-white text-[10px] md:text-xs font-medium px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm truncate max-w-[80%]">
                            {formatUserVideoLabel(peerUsername ?? 'Guest', false, peerDbId)}
                          </div>
                        )}
                        {document.pictureInPictureEnabled && (
                          <button
                            type="button"
                            onClick={toggleRemotePip}
                            className={`absolute top-1 right-1 md:top-2 md:right-2 w-5 h-5 md:w-7 md:h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer z-10 ${
                              remotePipActive ? 'bg-indigo-500/80 hover:bg-indigo-500' : 'bg-black/50 hover:bg-black/70'
                            }`}
                            title={remotePipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (peer)'}
                          >
                            <PictureInPicture2 className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-white" />
                          </button>
                        )}
                      </div>
                      <div
                        className={`flex-1 min-w-0 min-h-0 rounded-2xl overflow-hidden relative ${isLight ? 'bg-gray-200' : 'bg-[#050816]'
                          }`}
                      >
                        <video
                          ref={localVideoCallbackRef}
                          autoPlay
                          muted
                          playsInline
                          className={`w-full h-full ${maintainAspectRatio ? 'object-contain' : 'object-cover'}`}
                        />
                        {!videoEnabled && (
                          <div
                            className={`absolute inset-0 flex items-center justify-center ${
                              isLight ? 'bg-gray-200' : 'bg-[#050816]'
                            }`}
                          >
                            <VideoOff className="w-8 h-8 text-gray-500" />
                          </div>
                        )}
                        {!hideUserInfo && (
                          <>
                            <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 bg-black/60 text-white text-[10px] md:text-xs font-medium px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm truncate max-w-[80%]">
                              {formatUserVideoLabel(userName, true, localDbId)}
                            </div>
                            {document.pictureInPictureEnabled && (
                              <button
                                type="button"
                                onClick={toggleLocalPip}
                                className={`absolute top-1 right-1 md:top-2 md:right-2 w-5 h-5 md:w-7 md:h-7 rounded-full flex items-center justify-center transition-colors cursor-pointer z-10 ${
                                  localPipActive ? 'bg-indigo-500/80 hover:bg-indigo-500' : 'bg-black/50 hover:bg-black/70'
                                }`}
                                title={localPipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (you)'}
                              >
                                <PictureInPicture2 className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-white" />
                              </button>
                            )}
                          </>
                        )}
                      </div>
                    </div>
                  ) : null}

                  {/* Chat + Game panel: in flow on mobile (stacked under video) and desktop (side panel) */}
                  <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    <ChatPanel
                      messages={messages.map((m) => ({ ...m, timestamp: m.timestamp.getTime() }))}
                      onSend={sendChat}
                      disabled={!matched}
                      theme={theme}
                      peerUsername={peerUsername}
                      peerCountry={peerCountry}
                      peerGender={peerGender}
                      peerDbId={peerDbId}
                      userName={userName}
                      peerIsTyping={peerIsTyping}
                      onTyping={sendChatTyping}
                      showEmojiPicker={showEmojiPicker}
                      setShowEmojiPicker={setShowEmojiPicker}
                      emojis={emojis}
                      sidePanelTab={sidePanelTab}
                      setSidePanelTab={setSidePanelTab}
                      matched={matched}
                      sendGameMessage={sendGameMessage}
                      gameMessageHandlerRef={gameMessageHandlerRef}
                      gameInvitePending={gameInvitePending}
                      setGameInvitePending={setGameInvitePending}
                      gameTabHandlersRef={gameTabHandlersRef}
                      gameOnMainScreen={gameOnMainScreen}
                      onAcceptGameCountdownStart={() => setSidePanelTab('game')}
                      onGameEndByUser={() => { gameTabHandlersRef.current?.onGameEnd?.() }}
                      onClose={!isDesktopLayout ? () => setMobilePanelOpen(false) : undefined}
                      onSeenMessages={sendSeenForMessages}
                      unreadChatCount={unreadChatCount}
                      onOpenChat={() => setUnreadChatCount(0)}
                      videoLayout={videoLayout}
                      setVideoLayout={setVideoLayout}
                      maintainAspectRatio={maintainAspectRatio}
                      setMaintainAspectRatio={setMaintainAspectRatio}
                      videoQuality={videoQuality}
                      changeVideoQuality={changeVideoQuality}
                      uploadSpeed={uploadSpeed}
                      downloadSpeed={downloadSpeed}
                      hideNavBar={hideNavBar}
                      setHideNavBar={setHideNavBar}
                      hideUserInfo={hideUserInfo}
                      setHideUserInfo={setHideUserInfo}
                      isFullscreen={isFullscreen}
                      onToggleBrowserFullscreen={toggleBrowserFullscreen}
                      onResetCallSettings={resetCallSettingsToDefault}
                      onReportPeer={() => setIsReportOpen(true)}
                    />
                  </div>
                  </div>
                </div>

            </div>
            {/* ── Mobile: control bar at bottom (hidden when mobile video fullscreen) ── */}
            {(!isDesktopLayout && mobileVideoFullscreen) ? null : (
              <div className="md:hidden flex-shrink-0">
                {/* Collapse toggle */}
                <div className="flex justify-center items-center py-1">
                  <button
                    type="button"
                    onClick={() => setIsMobileControlsCollapsed(prev => !prev)}
                    className={`w-6 h-4 flex items-center justify-center rounded-full text-[10px] transition-colors ${
                      isLight ? 'text-gray-500 hover:text-gray-700' : 'text-slate-300 hover:text-white'
                    }`}
                    title={isMobileControlsCollapsed ? 'Show controls' : 'Hide controls'}
                  >
                    <svg
                      className={`w-3 h-3 transition-transform ${isMobileControlsCollapsed ? 'rotate-180' : ''}`}
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M6 15l6-6 6 6" />
                    </svg>
                  </button>
                </div>
                {!isMobileControlsCollapsed && (
                  <div
                    className={`flex flex-wrap items-center justify-center gap-2 py-3 px-2 ${
                      isLight ? 'bg-gray-100' : 'bg-[#0f172a] border-t border-slate-800'
                    }`}
                  >
                    {/* Mute toggle */}
                    <button
                  onClick={toggleAudio}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${!audioEnabled
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-slate-700 text-gray-200 hover:bg-slate-600'
                    }`}
                  title={audioEnabled ? 'Mute' : 'Unmute'}
                >
                  {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>

                {/* Video toggle */}
                <button
                  onClick={toggleVideo}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${!videoEnabled
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-slate-700 text-gray-200 hover:bg-slate-600'
                    }`}
                  title={videoEnabled ? 'Turn off video' : 'Turn on video'}
                >
                  {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    // Only open the sheet; keep last tab (from state / localStorage) — do not force Settings
                    setMobilePanelOpen(true)
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    !isDesktopLayout && mobilePanelOpen && sidePanelTab === 'settings'
                      ? 'bg-[#1337ec] text-white hover:bg-[#0f2bb5]'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                  }`}
                  title="Open panel (Chat, Game, Peer, Settings)"
                >
                  <Settings2 className="w-4 h-4" />
                </button>
                <button
                  onClick={handleEndCall}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-red-500 text-white hover:bg-red-600 transition-colors cursor-pointer"
                  title="End"
                >
                  <PhoneOff className="w-4 h-4" />
                </button>
                <button
                  onClick={handleNext}
                  disabled={isConnecting && !matched}
                  className="w-10 h-10 rounded-full flex items-center justify-center bg-[#1337ec] hover:bg-[#0f2bb5] active:bg-[#0c228a] disabled:opacity-50 disabled:cursor-not-allowed text-white transition-colors cursor-pointer"
                  title="Next"
                    >
                      <SkipForward className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </>
  )
}
