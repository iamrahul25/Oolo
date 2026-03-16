import React, { useCallback, useEffect, useRef, useState } from 'react'
import { Video, VideoOff, Mic, MicOff, SkipForward, ShieldAlert, PhoneOff, MessageCircle, Gamepad2, User, Maximize2, Minimize2, Settings, FlipHorizontal2, LayoutTemplate, Crop, PictureInPicture2 } from 'lucide-react'
import type { GameInvitePending, GameTabContentRef, ActiveGameDescriptor } from '../../types'
import { useTheme } from '../../context/ThemeContext'
import DashboardNav from './DashboardNav'
import ChatPanel from './ChatPanel'
import SettingsModal from '../settings/SettingsModal'
import ReportModal from './ReportModal'
import MainGameContainer from './MainGameContainer'
import { getStoredUser } from '../../lib/authApi'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
]

// Video quality presets
const VIDEO_QUALITY_PRESETS = {
  '240p':  { width: 426,  height: 240,  frameRate: 30, maxBitrate: 300_000   },
  '480p':  { width: 640,  height: 480,  frameRate: 30, maxBitrate: 800_000   },
  '720p':  { width: 1280, height: 720,  frameRate: 30, maxBitrate: 2_000_000 },
  '1080p': { width: 1920, height: 1080, frameRate: 30, maxBitrate: 5_000_000 },
}

type VideoQuality = keyof typeof VIDEO_QUALITY_PRESETS
type VideoLayout = 'overlap' | 'side-by-side' | 'top-bottom'

/** Format video label: name only, with " (You)" for self. */
function formatUserVideoLabel(name: string, isYou: boolean): string {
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
  onLogout: () => void
}

export default function CallPage({ ws, userName, queueCount: _queueCount, onlineCount, onEndCall, onLogout }: CallPageProps) {
  const [matched, setMatched] = useState(false)
  const [peerId, setPeerId] = useState<string | null>(null)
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
  const [isFullscreen, setIsFullscreen] = useState(false)
  // Mobile: hide navbar and bottom control bar to maximize video (toggle via fullscreen button)
  const [mobileVideoFullscreen, setMobileVideoFullscreen] = useState(false)
  const [viewportHeight, setViewportHeight] = useState('100vh')
  const [localVideoPosition, setLocalVideoPosition] = useState({ x: null, y: null }) // null means use default (top-left)
  const [localVideoSize, setLocalVideoSize] = useState({ width: null, height: null }) // null means use default size
  const [isDragging, setIsDragging] = useState(false)
  const [isResizingLocal, setIsResizingLocal] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [resizeStart, setResizeStart] = useState<{ x: number; y: number; width: number; height: number; startX?: number; startY?: number; corner?: string | null }>({ x: 0, y: 0, width: 0, height: 0 })
  const containerRef = useRef(null)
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
  const peerTypingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const wsRef = useRef(ws)
  const pendingCandidatesRef = useRef<unknown[]>([])
  const isProcessingNextRef = useRef(false)
  const peerUsernameRef = useRef<string | null>(null)
  const isMatchedRef = useRef(false)
  const pendingSignalsRef = useRef<{ from: string; data: unknown }[]>([])
  const gameMessageHandlerRef = useRef<((msg: unknown) => void) | null>(null)

  const [gameInvitePending, setGameInvitePending] = useState<GameInvitePending | null>(null)
  const [sidePanelTab, setSidePanelTab] = useState('chat') // 'chat' | 'game' | 'peer'
  const [notifyCooldownRemaining, setNotifyCooldownRemaining] = useState(0) // seconds left before "Notify others" can be used again
  const gameTabHandlersRef = useRef<GameTabContentRef | null>(null)
  const { theme, setTheme, toggleTheme } = useTheme()
  const _storedUser = getStoredUser()
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialSettingsTab, setInitialSettingsTab] = useState('account')
  const [isReportOpen, setIsReportOpen] = useState(false)
  const [videoQuality, setVideoQuality] = useState<VideoQuality>('720p')
  const videoQualityRef = useRef<VideoQuality>('720p')
  const [showQualityDropdown, setShowQualityDropdown] = useState(false)
  const qualityDropdownDesktopRef = useRef<HTMLDivElement>(null)
  const qualityDropdownMobileRef = useRef<HTMLDivElement>(null)
  const [uploadSpeed, setUploadSpeed] = useState<number | null>(null)
  const [downloadSpeed, setDownloadSpeed] = useState<number | null>(null)
  const prevStatsRef = useRef<{ bytesSent: number; bytesReceived: number; timestamp: number } | null>(null)

  const messageIdCounterRef = useRef(0)
  const acknowledgedPartnerMessageIdsRef = useRef<Set<string>>(new Set())

  // Resizable layout: panel width (px, desktop); video height % (mobile)
  const [panelWidth, setPanelWidth] = useState(389) // default ~35% wider than 288 (chat/message panel)
  const [isDraggingPanelDivider, setIsDraggingPanelDivider] = useState(false)
  const [mobileVideoHeightPercent, setMobileVideoHeightPercent] = useState(50) // % of body for video area on mobile
  const [isDraggingMobileDivider, setIsDraggingMobileDivider] = useState(false)
  const [isDesktopLayout, setIsDesktopLayout] = useState(typeof window !== 'undefined' && window.innerWidth >= 768)
  // On mobile: panel (chat/game) hidden by default; open when user taps Chat or Game; close maximizes video
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false)
  const [isRemoteFlipped, setIsRemoteFlipped] = useState(false)
  const [isLocalFlipped, setIsLocalFlipped] = useState(false)
  const [videoLayout, setVideoLayout] = useState<VideoLayout>('overlap')
  const [showLayoutDropdown, setShowLayoutDropdown] = useState(false)
  const layoutDropdownRef = useRef<HTMLDivElement>(null)
  const layoutDropdownMobileRef = useRef<HTMLDivElement>(null)
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(false)
  const [splitRatio, setSplitRatio] = useState(50) // % for remote (first) pane in split layouts
  const [isDraggingSplitDivider, setIsDraggingSplitDivider] = useState(false)
  const [remotePipActive, setRemotePipActive] = useState(false)
  const [localPipActive, setLocalPipActive] = useState(false)
  // Unread chat count: partner messages received while chat tab was not visible
  const [unreadChatCount, setUnreadChatCount] = useState(0)
  const viewingChatRef = useRef(false)
  const setUnreadChatCountRef = useRef(setUnreadChatCount)
  setUnreadChatCountRef.current = setUnreadChatCount

  useEffect(() => {
    const onResize = () => setIsDesktopLayout(window.innerWidth >= 768)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  // Keep ref in sync so data channel handler can know if user is viewing chat (no stale closure)
  useEffect(() => {
    viewingChatRef.current =
      (isDesktopLayout && sidePanelTab === 'chat') ||
      (!isDesktopLayout && mobilePanelOpen && sidePanelTab === 'chat')
  }, [isDesktopLayout, sidePanelTab, mobilePanelOpen])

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
      ws.send(JSON.stringify({ type: 'ready' }))
      setIsConnecting(true)
    }
  }, [ws])

  useEffect(() => {
    if (!ws) return

    const handleMessage = (ev) => {
      const msg = JSON.parse(ev.data)

      if (msg.type === 'matched') {
        // Only process match if we're not processing a next request
        if (isProcessingNextRef.current) {
          // If we're processing next, ignore this match and requeue ourselves
          setTimeout(() => {
            if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
              wsRef.current.send(JSON.stringify({ type: 'ready' }))
            }
          }, 100)
          return
        }

        // Mark as matched to prevent duplicate ready requests
        isMatchedRef.current = true
        setMatched(true)
        setPeerId(msg.peerId)
        const peerName = msg.peerUsername || 'Guest'
        setPeerUsername(peerName)
        peerUsernameRef.current = peerName
        setPeerCountry(msg.peerCountry ?? null)
        setPeerGender(msg.peerGender ?? null)
        setInitiator(!!msg.initiator)
        setIsConnecting(false)
        startCall(msg.initiator, msg.peerId)
      }

      if (msg.type === 'signal') {
        handleSignal(msg.from, msg.data)
      }

      if (msg.type === 'partner_left') {
        // Reset state immediately to show "Connecting to someone..."
        isMatchedRef.current = false
        setMatched(false)
        setPeerId(null)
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

        // Clean up the peer connection
        cleanupPeer()

        // Requeue ourselves by sending 'ready' (not 'next' since we didn't initiate the disconnect)
        setTimeout(() => {
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
            wsRef.current.send(JSON.stringify({ type: 'ready' }))
          }
        }, 500)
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

  function sendWs(obj) {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(obj))
    }
  }

  function appendSystem(text) {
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

  async function startCall(isInitiator, remotePeerId) {
    // Prevent starting a new call if we're processing a next request
    if (isProcessingNextRef.current) {
      console.log('Skipping startCall - processing next request')
      return
    }

    // Clean up any existing connection first
    if (pcRef.current) {
      try {
        pcRef.current.close()
      } catch (_e) { /* ignore */ }
      pcRef.current = null
    }

    // Stop any existing stream
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
    }

    // Clear pending signals and candidates
    pendingSignalsRef.current = []
    pendingCandidatesRef.current = []

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        // 720p initialises in ~1-3 s on virtually all cameras (1080p was 12-15 s).
        // scaleResolutionDownBy in applyLocalVideoQuality reads the real track height
        // at apply-time, so all quality presets stay accurate regardless of what the
        // camera actually delivers.
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
        audio: true
      })
      localStreamRef.current = stream

      // Ensure tracks are enabled based on current state
      const videoTrack = stream.getVideoTracks()[0]
      const audioTrack = stream.getAudioTracks()[0]
      if (videoTrack) {
        videoTrack.enabled = videoEnabled
      }
      if (audioTrack) {
        audioTrack.enabled = audioEnabled
      }

      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream
      }

      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS })
      pcRef.current = pc

      // Add local tracks
      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream)
      })

      // Handle remote stream
      pc.ontrack = (e) => {
        // Prefer low-latency: cap jitter buffer so delay doesn't grow over time
        try {
          if (e.receiver && 'jitterBufferTarget' in e.receiver) {
            e.receiver.jitterBufferTarget = 150 // ms; lower = less delay
          }
        } catch (_err) {
          // Some browsers may not support jitterBufferTarget
        }
        remoteStreamRef.current = e.streams[0]
        if (remoteVideoRef.current) {
          remoteVideoRef.current.srcObject = e.streams[0]
        }
      }

      // Handle ICE candidates
      let candidateCount = 0
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          candidateCount++
          sendWs({
            type: 'signal',
            to: remotePeerId,
            data: { type: 'candidate', candidate: e.candidate }
          })
          if (candidateCount === 1) {
            // first candidate; no user-facing log
          }
        } else {
          // No more candidates
          // gathered all candidates; no user-facing log
        }
      }

      pc.oniceconnectionstatechange = () => {
        // Keep this hook for potential future UX, but avoid spamming chat with ICE logs
      }

      // Track connection state changes (internal only; no chat logs)
      pc.onconnectionstatechange = () => {
        const state = pc.connectionState
        console.log('WebRTC connection state:', state)
      }

      // Setup data channel for chat - IMPORTANT: Set up handler BEFORE creating/processing offer
      if (isInitiator) {
        // Initiator creates the data channel
        const dc = pc.createDataChannel('chat', { ordered: true })
        setupDataChannel(dc)
        dataChannelRef.current = dc

        const offer = await pc.createOffer()
        await pc.setLocalDescription(offer)
        sendWs({
          type: 'signal',
          to: remotePeerId,
          data: { type: 'offer', sdp: offer }
        })
      } else {
        // Non-initiator sets up handler to receive data channel
        // This MUST be set up before processing the offer
        pc.ondatachannel = (e) => {
          console.log('Data channel received:', e.channel.label)
          dataChannelRef.current = e.channel
          setupDataChannel(e.channel)
        }
      }

      // Process any pending signals that arrived before peer connection was created
      while (pendingSignalsRef.current.length > 0) {
        const pendingSignal = pendingSignalsRef.current.shift()
        if (!pendingSignal) break
        const data = pendingSignal.data as { type?: string }
        console.log('Processing pending signal:', data.type)
        await handleSignal(pendingSignal.from, pendingSignal.data)
      }
    } catch (err) {
      console.error('Error starting call:', err)
      appendSystem('Failed to access camera/microphone')
      alert('Please allow camera and microphone access to use this app')
    }
  }

  function setupDataChannel(dc) {
    if (!dc) return

    dc.onopen = () => {
      console.log('Data channel opened, readyState:', dc.readyState)
      appendSystem('Chat is enabled')
      // Send current mute and video status when data channel opens
      sendMuteStatus()
      sendVideoStatus()
      // Tell the peer what quality we want to receive from them
      try {
        dc.send(JSON.stringify({ type: 'videoQualityRequest', quality: videoQualityRef.current }))
      } catch { /* ignore */ }
    }

    dc.onmessage = (e) => {
      console.log('Received message:', e.data)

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
          const senderName = peerUsernameRef.current || 'Partner'
          appendMessage('partner', msg.text, senderName, { id: msg.id })
          if (!viewingChatRef.current) setUnreadChatCountRef.current((c) => c + 1)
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
        const senderName = peerUsernameRef.current || 'Partner'
        appendMessage('partner', e.data, senderName)
        if (!viewingChatRef.current) setUnreadChatCountRef.current((c) => c + 1)
      } catch {
        const senderName = peerUsernameRef.current || 'Partner'
        appendMessage('partner', e.data, senderName)
        if (!viewingChatRef.current) setUnreadChatCountRef.current((c) => c + 1)
      }
    }

    dc.onerror = (e) => {
      console.error('Data channel error:', e)
      appendSystem('Chat error occurred')
    }

    dc.onclose = () => {
      console.log('Data channel closed')
      appendSystem('Chat disconnected')
      setPeerAudioMuted(false) // Reset mute status when channel closes
      setPeerVideoEnabled(true) // Reset video status when channel closes
      setPeerIsTyping(false)
      if (peerTypingTimeoutRef.current) {
        clearTimeout(peerTypingTimeoutRef.current)
        peerTypingTimeoutRef.current = null
      }
    }
  }

  async function applyPendingCandidates() {
    const pc = pcRef.current
    if (!pc || pendingCandidatesRef.current.length === 0) return

    // Only apply if remote description is set
    if (pc.remoteDescription) {
      while (pendingCandidatesRef.current.length > 0) {
        const candidate = pendingCandidatesRef.current.shift()
        try {
          await pc.addIceCandidate(new RTCIceCandidate(candidate))
        } catch (e) {
          console.warn('addIceCandidate failed for pending candidate', e)
        }
      }
    }
  }

  async function handleSignal(from, data) {
    if (!data) return

    const pc = pcRef.current

    // If peer connection is not ready yet, queue the signal
    if (!pc) {
      console.log('Peer connection not ready, queueing signal:', data.type)
      pendingSignalsRef.current.push({ from, data })
      return
    }

    try {
      if (data.type === 'offer') {
        // Only process offer if we're in stable state and don't have a remote description
        // This prevents processing duplicate offers
        if (pc.signalingState === 'stable' && !pc.remoteDescription) {
          // Ensure data channel handler is set up before processing offer
          // This is critical - if the handler isn't set, we'll miss the data channel
          if (!pc.ondatachannel) {
            pc.ondatachannel = (e) => {
              console.log('Data channel received in handleSignal:', e.channel.label)
              dataChannelRef.current = e.channel
              setupDataChannel(e.channel)
            }
          }

          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
          // Apply any pending candidates after setting remote description
          await applyPendingCandidates()
          const answer = await pc.createAnswer()
          await pc.setLocalDescription(answer)
          sendWs({
            type: 'signal',
            to: from,
            data: { type: 'answer', sdp: answer }
          })
        } else {
          console.warn('Ignoring offer - signaling state:', pc.signalingState, 'remoteDescription:', !!pc.remoteDescription)
        }
      } else if (data.type === 'answer') {
        // Only set answer if we're in the correct state (have-local-offer)
        // and haven't already set a remote description
        if (pc.signalingState === 'have-local-offer' && !pc.remoteDescription) {
          await pc.setRemoteDescription(new RTCSessionDescription(data.sdp))
          // Apply any pending candidates after setting remote description
          await applyPendingCandidates()
        } else {
          console.warn('Ignoring answer - signaling state:', pc.signalingState, 'remoteDescription:', !!pc.remoteDescription)
        }
      } else if (data.type === 'candidate') {
        // Check if remote description is set before adding candidate
        if (pc.remoteDescription) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(data.candidate))
          } catch (e) {
            console.warn('addIceCandidate failed', e)
          }
        } else {
          // Queue the candidate if remote description is not set yet
          pendingCandidatesRef.current.push(data.candidate)
        }
      }
    } catch (err) {
      console.error('Error handling signal:', err)
      appendSystem(`Error processing signal: ${err.message}`)
    }
  }

  function cleanupPeer() {
    if (dataChannelRef.current) {
      try {
        dataChannelRef.current.close()
      } catch (_e) { /* ignore */ }
      dataChannelRef.current = null
    }

    if (pcRef.current) {
      try {
        // Remove all tracks before closing
        pcRef.current.getSenders().forEach(sender => {
          if (sender.track) {
            sender.track.stop()
          }
        })
        pcRef.current.close()
      } catch (_e) { /* ignore */ }
      pcRef.current = null
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop())
      localStreamRef.current = null
    }

    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null
    }
    if (remoteVideoRef.current) {
      remoteVideoRef.current.srcObject = null
    }
    remoteStreamRef.current = null

    // Clear pending candidates and signals
    pendingCandidatesRef.current = []
    pendingSignalsRef.current = []

    // Note: State reset is handled by the caller (handleNext or partner_left handler)
    // to ensure proper UI updates
  }

  // Stop camera/mic and close peer connection when navigating away from /call
  // (e.g. clicking Home or the Oolo logo in the nav)
  useEffect(() => {
    return () => {
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify({ type: 'leave' }))
      }
      if (dataChannelRef.current) {
        try { dataChannelRef.current.close() } catch (_e) { /* ignore */ }
        dataChannelRef.current = null
      }
      if (pcRef.current) {
        try {
          pcRef.current.getSenders().forEach(sender => { if (sender.track) sender.track.stop() })
          pcRef.current.close()
        } catch (_e) { /* ignore */ }
        pcRef.current = null
      }
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((track) => track.stop())
        localStreamRef.current = null
      }
      if (localVideoRef.current) localVideoRef.current.srcObject = null
      if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null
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

    console.log('handleNext: Starting next request')
    isProcessingNextRef.current = true

    // Store peer info before cleanup for disconnect message
    const previousPeerName = peerUsername || 'Partner'
    const previousPeerId = peerId

    // Reset state immediately to show "Connecting to someone..."
    isMatchedRef.current = false
    setMatched(false)
    setPeerId(null)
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

    // Optionally log disconnect to console, but avoid noisy chat messages
    if (previousPeerId) {
      console.log('Peer disconnected:', previousPeerName, previousPeerId)
    }

    // Send next request to server
    sendWs({ type: 'next' })

    // Request new match after a short delay to ensure cleanup is complete
    setTimeout(() => {
      isProcessingNextRef.current = false
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN && !isMatchedRef.current) {
        console.log('handleNext: Sending ready request')
        wsRef.current.send(JSON.stringify({ type: 'ready' }))
      }
    }, 500)
  }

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
    sendWs({ type: 'leave' })
    cleanupPeer()
    onEndCall()
  }

  function handleLogoutFromCall() {
    sendWs({ type: 'leave' })
    cleanupPeer()
    if (onLogout) onLogout()
  }

  // Applied locally when the PEER requests a quality change (they want to receive us at this quality)
  async function applyLocalVideoQuality(quality: VideoQuality) {
    if (!pcRef.current) return
    const preset = VIDEO_QUALITY_PRESETS[quality]
    const sender = pcRef.current.getSenders().find((s) => s.track?.kind === 'video')
    if (!sender) return
    try {
      const params = sender.getParameters()
      if (!params.encodings || params.encodings.length === 0) params.encodings = [{}]

      // Read the actual capture height from the live track so the scale factor is
      // always correct regardless of what resolution getUserMedia negotiated.
      const actualCaptureHeight = (sender.track as MediaStreamTrack)?.getSettings()?.height ?? 720
      params.encodings[0].scaleResolutionDownBy = Math.max(1, actualCaptureHeight / preset.height)
      params.encodings[0].maxBitrate = preset.maxBitrate
      params.encodings[0].maxFramerate = preset.frameRate

      await sender.setParameters(params)
    } catch (err) {
      console.error('Error applying local video quality:', err)
    }
  }

  // Called when the user picks a quality — requests the PEER to send at that quality
  function changeVideoQuality(quality: VideoQuality) {
    videoQualityRef.current = quality
    setVideoQuality(quality)
    setShowQualityDropdown(false)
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
        let bytesSent = 0
        let bytesReceived = 0

        stats.forEach((report) => {
          if (report.type === 'outbound-rtp') bytesSent += report.bytesSent ?? 0
          if (report.type === 'inbound-rtp') bytesReceived += report.bytesReceived ?? 0
        })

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

  function formatSpeed(bps: number | null): string {
    if (bps === null) return '—'
    if (bps >= 1_000_000) return `${(bps / 1_000_000).toFixed(1)} Mbps`
    if (bps >= 1_000) return `${Math.round(bps / 1_000)} Kbps`
    return `${Math.round(bps)} bps`
  }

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

  const toggleBrowserFullscreen = async () => {
    const element = document.documentElement // Use documentElement for F11-like behavior

    try {
      if (!document.fullscreenElement &&
        !document.webkitFullscreenElement &&
        !document.mozFullScreenElement &&
        !document.msFullscreenElement) {
        // Enter fullscreen
        if (element.requestFullscreen) {
          await element.requestFullscreen()
        } else if (element.webkitRequestFullscreen) {
          await element.webkitRequestFullscreen()
        } else if (element.mozRequestFullScreen) {
          await element.mozRequestFullScreen()
        } else if (element.msRequestFullscreen) {
          await element.msRequestFullscreen()
        }
      } else {
        // Exit fullscreen
        if (document.exitFullscreen) {
          await document.exitFullscreen()
        } else if (document.webkitExitFullscreen) {
          await document.webkitExitFullscreen()
        } else if (document.mozCancelFullScreen) {
          await document.mozCancelFullScreen()
        } else if (document.msExitFullscreen) {
          await document.msExitFullscreen()
        }
      }
    } catch (err) {
      console.error('Error toggling fullscreen:', err)
    }
  }

  // Listen for fullscreen changes
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        document.webkitFullscreenElement ||
        document.mozFullScreenElement ||
        document.msFullscreenElement
      )
      setIsFullscreen(isCurrentlyFullscreen)
    }

    document.addEventListener('fullscreenchange', handleFullscreenChange)
    document.addEventListener('webkitfullscreenchange', handleFullscreenChange)
    document.addEventListener('mozfullscreenchange', handleFullscreenChange)
    document.addEventListener('MSFullscreenChange', handleFullscreenChange)

    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange)
      document.removeEventListener('webkitfullscreenchange', handleFullscreenChange)
      document.removeEventListener('mozfullscreenchange', handleFullscreenChange)
      document.removeEventListener('MSFullscreenChange', handleFullscreenChange)
    }
  }, [])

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

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node
      const insideDesktop = qualityDropdownDesktopRef.current?.contains(target) ?? false
      const insideMobile = qualityDropdownMobileRef.current?.contains(target) ?? false
      if (!insideDesktop && !insideMobile) {
        setShowQualityDropdown(false)
      }
    }
    if (showQualityDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [showQualityDropdown])

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent | TouchEvent) => {
      const target = e.target as Node
      if (
        !layoutDropdownRef.current?.contains(target) &&
        !layoutDropdownMobileRef.current?.contains(target)
      ) {
        setShowLayoutDropdown(false)
      }
    }
    if (showLayoutDropdown) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('touchstart', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [showLayoutDropdown])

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
      />
      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        theme={theme}
        onThemeChange={(newTheme: 'light' | 'dark') => setTheme(newTheme)}
        userName={userName}
        initialTab={initialSettingsTab}
      />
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
          {/* ── Navigation bar (hidden in mobile when video fullscreen) ── */}
          {(isDesktopLayout || !mobileVideoFullscreen) && (
            <DashboardNav
              onlineCount={onlineCount}
              theme={theme}
              onThemeChange={toggleTheme}
              onEndCall={handleEndCall}
              userName={userName}
              onOpenSettings={(tab) => {
                setInitialSettingsTab(tab || 'account')
                setIsSettingsOpen(true)
              }}
              onLogout={handleLogoutFromCall}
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
            <div className="flex-1 flex flex-col md:flex-row gap-3 md:gap-0 pt-2 px-2 pb-0 md:p-3 min-h-0 overflow-hidden relative">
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
                        {(peerUsername || isConnected) && (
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
                                  {formatUserVideoLabel(peerUsername ?? 'Guest', false)}
                                </span>
                              </div>
                            )}
                            {isConnected && (
                              <div className="flex flex-col items-start gap-0.5 md:hidden">
                                <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-full px-1.5 py-0.5">
                                  <span className="text-blue-400 text-[9px] font-bold leading-none">↑</span>
                                  <span className="text-white text-[9px] font-medium tabular-nums leading-none">{formatSpeed(uploadSpeed)}</span>
                                </div>
                                <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-full px-1.5 py-0.5">
                                  <span className="text-green-400 text-[9px] font-bold leading-none">↓</span>
                                  <span className="text-white text-[9px] font-medium tabular-nums leading-none">{formatSpeed(downloadSpeed)}</span>
                                </div>
                              </div>
                            )}
                          </div>
                        )}

                        {/* ── Network speed badges (bottom-right, desktop) ── */}
                        {isConnected && (
                          <div className="absolute bottom-3 right-3 z-10 hidden md:flex flex-col items-end gap-1">
                            <div className="flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-2.5 py-1">
                              <span className="text-green-400 text-xs font-bold">↓</span>
                              <span className="text-white text-[11px] font-medium tabular-nums">{formatSpeed(downloadSpeed)}</span>
                            </div>
                            <div className="flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-2.5 py-1">
                              <span className="text-blue-400 text-xs font-bold">↑</span>
                              <span className="text-white text-[11px] font-medium tabular-nums">{formatSpeed(uploadSpeed)}</span>
                            </div>
                          </div>
                        )}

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

                        {/* ── Mobile fullscreen exit button – next to flip ─*/}
                        {!isDesktopLayout && mobileVideoFullscreen && (
                          <button
                            type="button"
                            onClick={handleFullscreenClick}
                            className={`absolute top-3 right-14 z-10 w-9 h-9 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                              isLight
                                ? 'bg-white/90 backdrop-blur-sm hover:bg-white'
                                : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                            }`}
                            title="Exit fullscreen"
                          >
                            <Minimize2 className={`w-4 h-4 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                          </button>
                        )}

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
                            <div className="absolute bottom-1 left-1 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-sm truncate max-w-[80%] pointer-events-none">
                              {formatUserVideoLabel(userName, true)}
                            </div>
                            {isConnected && (
                              <div className="absolute bottom-1 right-1 flex flex-col items-end gap-0.5 pointer-events-none">
                                <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-full px-1.5 py-0.5">
                                  <span className="text-blue-400 text-[9px] font-bold leading-none">↑</span>
                                  <span className="text-white text-[9px] font-medium tabular-nums leading-none">{formatSpeed(uploadSpeed)}</span>
                                </div>
                                <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-full px-1.5 py-0.5">
                                  <span className="text-green-400 text-[9px] font-bold leading-none">↓</span>
                                  <span className="text-white text-[9px] font-medium tabular-nums leading-none">{formatSpeed(downloadSpeed)}</span>
                                </div>
                              </div>
                            )}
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
                                onClick={(e) => { e.stopPropagation(); toggleLocalPip() }}
                                title={localPipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (you)'}
                              >
                                <PictureInPicture2 className="w-3 h-3 text-white" />
                              </button>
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
                          {peerUsername && (
                            <div className={`absolute bottom-2 left-2 z-10 flex items-center gap-1.5 rounded-full px-2.5 py-1 shadow-sm ${isLight ? 'bg-white/90 backdrop-blur-sm' : 'bg-slate-800/95 backdrop-blur-sm border border-slate-700'}`}>
                              <span className={`text-xs font-medium ${isLight ? 'text-gray-800' : 'text-gray-200'}`}>{formatUserVideoLabel(peerUsername ?? 'Guest', false)}</span>
                            </div>
                          )}
                          {isConnected && (
                            <div className="absolute bottom-2 right-2 z-10 hidden md:flex flex-col items-end gap-1">
                              <div className="flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-2 py-0.5">
                                <span className="text-green-400 text-[10px] font-bold">↓</span>
                                <span className="text-white text-[10px] font-medium tabular-nums">{formatSpeed(downloadSpeed)}</span>
                              </div>
                              <div className="flex items-center gap-1 bg-black/60 backdrop-blur-sm rounded-full px-2 py-0.5">
                                <span className="text-blue-400 text-[10px] font-bold">↑</span>
                                <span className="text-white text-[10px] font-medium tabular-nums">{formatSpeed(uploadSpeed)}</span>
                              </div>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={
                              videoLayout !== 'overlap'
                                ? () => setIsRemoteFlipped((prev) => !prev)
                                : handleFullscreenClick
                            }
                            className={`absolute top-2 right-2 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${isLight ? 'bg-white/90 backdrop-blur-sm hover:bg-white' : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'}`}
                            title={
                              videoLayout !== 'overlap'
                                ? (isRemoteFlipped ? 'Unflip other video' : 'Flip other video')
                                : (isDesktopLayout
                                  ? (isFullscreen ? 'Exit fullscreen' : 'Fullscreen')
                                  : (mobileVideoFullscreen ? 'Exit fullscreen' : 'Fullscreen'))
                            }
                          >
                            {videoLayout !== 'overlap' ? (
                              <FlipHorizontal2 className={`w-3.5 h-3.5 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                            ) : (
                              (isDesktopLayout ? isFullscreen : mobileVideoFullscreen) ? (
                                <Minimize2 className={`w-3.5 h-3.5 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                              ) : (
                                <Maximize2 className={`w-3.5 h-3.5 ${isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                              )
                            )}
                          </button>
                          {document.pictureInPictureEnabled && isConnected && (
                            <button
                              type="button"
                              onClick={toggleRemotePip}
                              className={`absolute top-2 right-12 z-10 w-8 h-8 rounded-full flex items-center justify-center shadow-sm transition-colors cursor-pointer ${
                                remotePipActive
                                  ? isLight ? 'bg-blue-100 text-[#1337ec] hover:bg-blue-200' : 'bg-indigo-900/70 text-indigo-300 hover:bg-indigo-900 border border-indigo-500/50'
                                  : isLight ? 'bg-white/90 backdrop-blur-sm hover:bg-white' : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
                              }`}
                              title={remotePipActive ? 'Exit picture-in-picture' : 'Picture-in-picture (peer)'}
                            >
                              <PictureInPicture2 className={`w-3.5 h-3.5 ${remotePipActive ? '' : isLight ? 'text-gray-700' : 'text-gray-200'}`} />
                            </button>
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
                            <div className={`absolute inset-0 flex items-center justify-center ${isLight ? 'bg-gray-300' : 'bg-[#050816]'}`}>
                              <VideoOff className="w-10 h-10 text-gray-500" />
                            </div>
                          )}
                          <div className="absolute bottom-2 left-2 bg-black/60 text-white text-[10px] font-medium px-2 py-0.5 rounded-full backdrop-blur-sm truncate max-w-[70%]">
                            {formatUserVideoLabel(userName, true)}
                          </div>
                          {isConnected && (
                            <div className="absolute bottom-2 right-2 flex flex-col items-end gap-0.5">
                              <div className="flex items-center gap-0.5 bg-black/60 backdrop-blur-sm rounded-full px-1.5 py-0.5">
                                <span className="text-blue-400 text-[9px] font-bold leading-none">↑</span>
                                <span className="text-white text-[9px] font-medium tabular-nums leading-none">{formatSpeed(uploadSpeed)}</span>
                              </div>
                            </div>
                          )}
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
                                {/* Report / Safety */}
                                <button
                                  onClick={() => setIsReportOpen(true)}
                                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${pillOn}`}
                                  title="Report & safety tips"
                                >
                                  <ShieldAlert className="w-4 h-4 text-red-500" />
                                </button>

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

                                {/* Layout Button */}
                                <div ref={layoutDropdownRef} className="relative">
                                  <button
                                    onClick={() => setShowLayoutDropdown((prev) => !prev)}
                                    className={`h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer px-3 gap-1.5 ${showLayoutDropdown ? (isLight ? 'bg-blue-50 text-[#1337ec] shadow-md' : 'bg-indigo-900/50 text-indigo-300 shadow-md border border-slate-600') : pillOn}`}
                                    title="Video layout"
                                  >
                                    <LayoutTemplate className="w-4 h-4" />
                                    <span className="text-xs font-medium">Layout</span>
                                  </button>
                                  {showLayoutDropdown && (
                                    <div
                                      className={`absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl shadow-xl border overflow-hidden min-w-[200px] z-50 ${
                                        isLight ? 'bg-white border-gray-200' : 'bg-slate-800 border-slate-700'
                                      }`}
                                    >
                                      <div className={`px-4 py-2 border-b text-[11px] font-semibold uppercase tracking-wider ${isLight ? 'text-gray-400 border-gray-100' : 'text-slate-500 border-slate-700'}`}>
                                        Video Layout
                                      </div>
                                      {([
                                        {
                                          id: 'overlap' as VideoLayout,
                                          label: 'Overlapping',
                                          desc: 'Picture-in-picture overlay',
                                          preview: (
                                            <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
                                              <rect x="1" y="1" width="26" height="18" rx="2" fill="currentColor" opacity="0.15" stroke="currentColor" strokeWidth="1.5"/>
                                              <rect x="14" y="10" width="11" height="8" rx="1.5" fill="currentColor" opacity="0.6" stroke="currentColor" strokeWidth="1"/>
                                            </svg>
                                          ),
                                        },
                                        {
                                          id: 'side-by-side' as VideoLayout,
                                          label: 'Side by Side',
                                          desc: 'Horizontal split view',
                                          preview: (
                                            <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
                                              <rect x="1" y="1" width="12" height="18" rx="2" fill="currentColor" opacity="0.5" stroke="currentColor" strokeWidth="1.5"/>
                                              <rect x="15" y="1" width="12" height="18" rx="2" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.5"/>
                                            </svg>
                                          ),
                                        },
                                        {
                                          id: 'top-bottom' as VideoLayout,
                                          label: 'Top & Bottom',
                                          desc: 'Vertical split view',
                                          preview: (
                                            <svg width="28" height="20" viewBox="0 0 28 20" fill="none">
                                              <rect x="1" y="1" width="26" height="8" rx="2" fill="currentColor" opacity="0.5" stroke="currentColor" strokeWidth="1.5"/>
                                              <rect x="1" y="11" width="26" height="8" rx="2" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.5"/>
                                            </svg>
                                          ),
                                        },
                                      ] as { id: VideoLayout; label: string; desc: string; preview: React.ReactNode }[]).map((opt) => {
                                        const isActive = videoLayout === opt.id
                                        return (
                                          <button
                                            key={opt.id}
                                            onClick={() => { setVideoLayout(opt.id); setShowLayoutDropdown(false) }}
                                            className={`w-full px-4 py-3 text-sm text-left transition-colors cursor-pointer flex items-center gap-3 ${
                                              isActive
                                                ? isLight ? 'bg-blue-50 text-[#1337ec]' : 'bg-indigo-900/50 text-indigo-300'
                                                : isLight ? 'text-gray-700 hover:bg-gray-50' : 'text-gray-200 hover:bg-slate-700'
                                            }`}
                                          >
                                            <span className={isActive ? (isLight ? 'text-[#1337ec]' : 'text-indigo-300') : (isLight ? 'text-gray-400' : 'text-slate-500')}>
                                              {opt.preview}
                                            </span>
                                            <div className="flex-1 min-w-0">
                                              <div className={`font-medium text-sm ${isActive ? '' : ''}`}>{opt.label}</div>
                                              <div className={`text-xs mt-0.5 ${isActive ? (isLight ? 'text-blue-400' : 'text-indigo-400') : (isLight ? 'text-gray-400' : 'text-slate-500')}`}>{opt.desc}</div>
                                            </div>
                                            {isActive && (
                                              <svg className={`w-4 h-4 flex-shrink-0 ${isLight ? 'text-[#1337ec]' : 'text-indigo-300'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                                              </svg>
                                            )}
                                          </button>
                                        )
                                      })}
                                    </div>
                                  )}
                                </div>

                                {/* Aspect Ratio Toggle */}
                                <button
                                  onClick={() => setMaintainAspectRatio((prev) => !prev)}
                                  className={`h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer px-3 gap-1.5 shadow-md ${
                                    maintainAspectRatio
                                      ? isLight
                                        ? 'bg-blue-50 text-[#1337ec] ring-1 ring-[#1337ec]/30 shadow-md'
                                        : 'bg-indigo-900/50 text-indigo-300 ring-1 ring-indigo-500/40 shadow-md border border-slate-600'
                                      : pillOn
                                  }`}
                                  title={maintainAspectRatio ? 'Aspect ratio maintained – click to fill frame' : 'Fill frame (cropping) – click to maintain aspect ratio'}
                                >
                                  <Crop className="w-4 h-4" />
                                  <span className="text-xs font-medium">
                                    {maintainAspectRatio ? 'Fit' : 'Fill'}
                                  </span>
                                </button>

                                {/* Video Quality Dropdown */}
                                <div ref={qualityDropdownDesktopRef} className="relative">
                                  <button
                                    onClick={() => setShowQualityDropdown(!showQualityDropdown)}
                                    className={`h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer px-3 gap-1.5 ${pillOn}`}
                                    title="Video quality"
                                  >
                                    <Settings className={`w-4 h-4 ${isLight ? 'text-gray-700' : 'text-gray-300'}`} />
                                    <span className={`text-xs font-medium ${isLight ? 'text-gray-700' : 'text-gray-200'}`}>
                                      {videoQuality}
                                    </span>
                                  </button>
                                  {showQualityDropdown && (
                                    <div
                                      className={`absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl shadow-lg border overflow-hidden min-w-[100px] ${
                                        isLight
                                          ? 'bg-white border-gray-200'
                                          : 'bg-slate-800 border-slate-700'
                                      }`}
                                    >
                                      {(Object.keys(VIDEO_QUALITY_PRESETS) as VideoQuality[]).map((quality) => (
                                        <button
                                          key={quality}
                                          onClick={() => changeVideoQuality(quality)}
                                          className={`w-full px-4 py-2.5 text-sm text-left transition-colors cursor-pointer ${
                                            videoQuality === quality
                                              ? isLight
                                                ? 'bg-blue-50 text-[#1337ec] font-medium'
                                                : 'bg-indigo-900/50 text-indigo-300 font-medium'
                                              : isLight
                                                ? 'text-gray-700 hover:bg-gray-100'
                                                : 'text-gray-200 hover:bg-slate-700'
                                          }`}
                                        >
                                          {quality}
                                        </button>
                                      ))}
                                    </div>
                                  )}
                                </div>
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
                  className="md:hidden flex-shrink-0 h-2 cursor-row-resize flex items-center justify-center group hover:bg-[#1337ec]/10 active:bg-[#1337ec]/20 transition-colors select-none touch-none"
                  onMouseDown={() => setIsDraggingMobileDivider(true)}
                  onTouchStart={() => setIsDraggingMobileDivider(true)}
                  title="Drag to resize"
                >
                  <div className={`h-0.5 w-8 rounded-full transition-colors ${isDraggingMobileDivider ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300 group-hover:bg-gray-400' : 'bg-slate-600 group-hover:bg-slate-500'}`} />
                </div>
              )}

              {/* ── Draggable divider (desktop only) ── */}
              <div
                className="hidden md:flex flex-shrink-0 w-2 cursor-col-resize items-center justify-center group hover:bg-[#1337ec]/10 active:bg-[#1337ec]/20 transition-colors select-none touch-none"
                onMouseDown={() => setIsDraggingPanelDivider(true)}
                onTouchStart={() => setIsDraggingPanelDivider(true)}
                title="Drag to resize panel"
              >
                <div className={`w-0.5 h-8 rounded-full transition-colors ${isDraggingPanelDivider ? 'bg-[#1337ec]' : isLight ? 'bg-gray-300 group-hover:bg-gray-400' : 'bg-slate-600 group-hover:bg-slate-500'}`} />
              </div>

              {/* ── Right column: on mobile hidden by default; show when Chat/Game opened; close maximizes video ── */}
              {(isDesktopLayout || mobilePanelOpen) && (
                <div
                  className="flex flex-1 md:flex-none w-full flex-col gap-3 min-h-0 md:flex-shrink-0 md:ml-0 md:overflow-hidden"
                  style={{ minWidth: 0, ...(isDesktopLayout ? { width: panelWidth, minWidth: panelWidth } : {}) }}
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
                            {formatUserVideoLabel(peerUsername ?? 'Guest', false)}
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
                          <div className={`absolute inset-0 flex items-center justify-center ${isLight ? 'bg-gray-200' : 'bg-[#050816]'}`}>
                            <VideoOff className="w-8 h-8 text-gray-500" />
                          </div>
                        )}
                        <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 bg-black/60 text-white text-[10px] md:text-xs font-medium px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm truncate max-w-[80%]">
                          {formatUserVideoLabel(userName, true)}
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
                      </div>
                    </div>
                  ) : null}

                  {/* Chat + Game panel: in flow on mobile (stacked under video) and desktop (side panel) */}
                  <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
                    <ChatPanel
                      messages={messages}
                      onSend={sendChat}
                      disabled={!matched}
                      theme={theme}
                      peerUsername={peerUsername}
                      peerCountry={peerCountry}
                      peerGender={peerGender}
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
                    />
                  </div>
                </div>
              )}

            </div>
            {/* ── Mobile: control bar at bottom (hidden when mobile video fullscreen) ── */}
            {(!isDesktopLayout && mobileVideoFullscreen) ? null : (
              <div
                className={`md:hidden flex-shrink-0 flex flex-wrap items-center justify-center gap-2 py-3 px-2 ${
                  isLight ? 'bg-gray-100' : 'bg-[#0f172a] border-t border-slate-800'
                }`}
              >
                {/* Report / Safety (match desktop order) */}
                <button
                  onClick={() => setIsReportOpen(true)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLight
                      ? 'bg-gray-200 hover:bg-gray-300'
                      : 'bg-slate-700 hover:bg-slate-600'
                  }`}
                  title="Report & safety tips"
                >
                  <ShieldAlert className="w-4 h-4 text-red-500" />
                </button>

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

                {/* Fullscreen (mobile) */}
                <button
                  onClick={handleFullscreenClick}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    isLight ? 'bg-gray-200 hover:bg-gray-300' : 'bg-slate-700 hover:bg-slate-600'
                  }`}
                  title={mobileVideoFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                >
                  {mobileVideoFullscreen ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>

                {/* Layout (mobile) */}
                <div ref={layoutDropdownMobileRef} className="relative">
                  <button
                    onClick={() => setShowLayoutDropdown((prev) => !prev)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isLight ? 'bg-gray-200 hover:bg-gray-300' : 'bg-slate-700 hover:bg-slate-600'
                    }`}
                    title="Video layout"
                  >
                    <LayoutTemplate className="w-4 h-4" />
                  </button>
                  {showLayoutDropdown && (
                    <div
                      className={`absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl shadow-xl border overflow-hidden min-w-[200px] z-50 ${
                        isLight ? 'bg-white border-gray-200' : 'bg-slate-800 border-slate-700'
                      }`}
                    >
                      <div
                        className={`px-4 py-2 border-b text-[11px] font-semibold uppercase tracking-wider ${
                          isLight ? 'text-gray-400 border-gray-100' : 'text-slate-500 border-slate-700'
                        }`}
                      >
                        Video Layout
                      </div>
                      {[
                        {
                          id: 'overlap' as VideoLayout,
                          label: 'Overlapping',
                          desc: 'Picture-in-picture overlay',
                        },
                        {
                          id: 'side-by-side' as VideoLayout,
                          label: 'Side by Side',
                          desc: 'Horizontal split view',
                        },
                        {
                          id: 'top-bottom' as VideoLayout,
                          label: 'Top & Bottom',
                          desc: 'Vertical split view',
                        },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          onClick={() => {
                            setVideoLayout(opt.id)
                            setShowLayoutDropdown(false)
                          }}
                          className={`w-full px-4 py-2.5 text-left flex items-center gap-3 text-sm transition-colors cursor-pointer ${
                            videoLayout === opt.id
                              ? isLight
                                ? 'bg-blue-50 text-[#1337ec]'
                                : 'bg-indigo-900/40 text-indigo-200'
                              : isLight
                                ? 'text-gray-700 hover:bg-gray-50'
                                : 'text-gray-200 hover:bg-slate-700'
                          }`}
                        >
                          <span className="flex-1">
                            <span className="block font-medium">{opt.label}</span>
                            <span className="block text-xs opacity-75">{opt.desc}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Aspect ratio (mobile) */}
                <button
                  onClick={() => setMaintainAspectRatio((prev) => !prev)}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                    maintainAspectRatio
                      ? isLight
                        ? 'bg-blue-50 text-[#1337ec]'
                        : 'bg-indigo-900/50 text-indigo-300'
                      : isLight
                        ? 'bg-gray-200 hover:bg-gray-300'
                        : 'bg-slate-700 hover:bg-slate-600'
                  }`}
                  title={
                    maintainAspectRatio
                      ? 'Aspect ratio maintained – tap to fill frame'
                      : 'Fill frame – tap to maintain aspect ratio'
                  }
                >
                  <Crop className="w-4 h-4" />
                </button>

                {/* Video Quality Dropdown - Mobile */}
                <div ref={qualityDropdownMobileRef} className="relative">
                  <button
                    onClick={() => setShowQualityDropdown(!showQualityDropdown)}
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${
                      isLight
                        ? 'bg-gray-200 hover:bg-gray-300'
                        : 'bg-slate-700 hover:bg-slate-600'
                    }`}
                    title="Video quality"
                  >
                    <Settings className={`w-4 h-4 ${isLight ? 'text-gray-700' : 'text-gray-300'}`} />
                  </button>
                  {showQualityDropdown && (
                    <div
                      className={`absolute bottom-12 left-1/2 -translate-x-1/2 rounded-xl shadow-lg border overflow-hidden min-w-[80px] ${
                        isLight
                          ? 'bg-white border-gray-200'
                          : 'bg-slate-800 border-slate-700'
                      }`}
                    >
                      {(Object.keys(VIDEO_QUALITY_PRESETS) as VideoQuality[]).map((quality) => (
                        <button
                          key={quality}
                          onClick={() => changeVideoQuality(quality)}
                          className={`w-full px-3 py-2 text-sm text-left transition-colors cursor-pointer ${
                            videoQuality === quality
                              ? isLight
                                ? 'bg-blue-50 text-[#1337ec] font-medium'
                                : 'bg-indigo-900/50 text-indigo-300 font-medium'
                              : isLight
                                ? 'text-gray-700 hover:bg-gray-100'
                                : 'text-gray-200 hover:bg-slate-700'
                          }`}
                        >
                          {quality}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSidePanelTab('chat')
                    setMobilePanelOpen(true)
                    setUnreadChatCount(0)
                  }}
                  className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${!isDesktopLayout && mobilePanelOpen && sidePanelTab === 'chat'
                      ? 'bg-[#1337ec] text-white hover:bg-[#0f2bb5]'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                    }`}
                  title="Chat"
                >
                  <MessageCircle className="w-4 h-4" />
                  {unreadChatCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
                      {unreadChatCount > 99 ? '99+' : unreadChatCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSidePanelTab('game')
                    setMobilePanelOpen(true)
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${!isDesktopLayout && mobilePanelOpen && sidePanelTab === 'game'
                      ? 'bg-[#1337ec] text-white hover:bg-[#0f2bb5]'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                    }`}
                  title="Game"
                >
                  <Gamepad2 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSidePanelTab('peer')
                    setMobilePanelOpen(true)
                  }}
                  className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors cursor-pointer ${!isDesktopLayout && mobilePanelOpen && sidePanelTab === 'peer'
                      ? 'bg-[#1337ec] text-white hover:bg-[#0f2bb5]'
                      : isLight
                        ? 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                        : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                    }`}
                  title="Peer"
                >
                  <User className="w-4 h-4" />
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
        </div>
      </div>
    </>
  )
}
