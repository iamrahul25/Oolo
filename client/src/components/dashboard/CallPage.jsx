import React, { useEffect, useRef, useState } from 'react'
import { Video, VideoOff, Mic, MicOff, SkipForward, ShieldAlert, MoreVertical, PhoneOff } from 'lucide-react'
import DashboardNav from './DashboardNav'
import ChatPanel from './ChatPanel'
import SettingsModal from '../settings/SettingsModal'
import ReportModal from './ReportModal'
import TicTacToeInCall from '../TicTacToeInCall'
import ScribbleInCall from '../ScribbleInCall'
import TypingRaceInCall from '../TypingRaceInCall'
import IdentifyPictureInCall from '../IdentifyPictureInCall'
import WhackAMoleInCall from '../WhackAMoleInCall'
import GuessAnimalSoundInCall from '../GuessAnimalSoundInCall'

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' }
]

export default function CallPage({ ws, userId: _userId, userName, queueCount: _queueCount, onlineCount, onEndCall, onLogout }) {
  const [matched, setMatched] = useState(false)
  const [peerId, setPeerId] = useState(null)
  const [peerUsername, setPeerUsername] = useState(null)
  const [_initiator, setInitiator] = useState(false)
  const [messages, setMessages] = useState([])
  const [isConnecting, setIsConnecting] = useState(true)
  const [videoEnabled, setVideoEnabled] = useState(true)
  const [audioEnabled, setAudioEnabled] = useState(true)
  const [peerAudioMuted, setPeerAudioMuted] = useState(false)
  const [peerVideoEnabled, setPeerVideoEnabled] = useState(true)
  const [showChat, setShowChat] = useState(false)
  const [showEmojiPicker, setShowEmojiPicker] = useState(false)
  const [videoSize, setVideoSize] = useState({ width: null, height: null }) // null means use flex-1
  const [isResizing, setIsResizing] = useState(false)
  const [_isFullscreen, setIsFullscreen] = useState(false)
  const [viewportHeight, setViewportHeight] = useState('100vh')
  const [localVideoPosition, setLocalVideoPosition] = useState({ x: null, y: null }) // null means use default (bottom-right)
  const [localVideoSize, setLocalVideoSize] = useState({ width: null, height: null }) // null means use default size
  const [isDragging, setIsDragging] = useState(false)
  const [isResizingLocal, setIsResizingLocal] = useState(false)
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 })
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, width: 0, height: 0 })
  const containerRef = useRef(null)
  const remoteVideoContainerRef = useRef(null)
  const mainContainerRef = useRef(null)
  const localVideoContainerRef = useRef(null)

  const localVideoRef = useRef(null)
  const remoteVideoRef = useRef(null)
  const remoteStreamRef = useRef(null) // keep stream so we can reattach when video element moves (e.g. to right column)
  const pcRef = useRef(null)
  const localStreamRef = useRef(null)
  const dataChannelRef = useRef(null)
  const wsRef = useRef(ws)
  const pendingCandidatesRef = useRef([])
  const isProcessingNextRef = useRef(false)
  const peerUsernameRef = useRef(null)
  const isMatchedRef = useRef(false)
  const pendingSignalsRef = useRef([]) // Queue for signals that arrive before peer connection is ready
  const gameMessageHandlerRef = useRef(null)
  const mobileChatTouchStartY = useRef(null)

  const [gameInvitePending, setGameInvitePending] = useState(null) // when peer sent game invite (set in CallPage so dc can update it)
  const [sidePanelTab, setSidePanelTab] = useState('chat') // 'chat' | 'game'
  const [notifyCooldownRemaining, setNotifyCooldownRemaining] = useState(0) // seconds left before "Notify others" can be used again
  const gameTabHandlersRef = useRef(null) // ref to GameTabContent for invite accept/decline/end/reset
  const [theme, setTheme] = useState('light') // 'light' | 'dark'
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [initialSettingsTab, setInitialSettingsTab] = useState('account')
  const [isReportOpen, setIsReportOpen] = useState(false)

  // Game on main screen: when game is accepted, show it on main immediately
  const [gameOnMainScreen, setGameOnMainScreen] = useState(false)
  const [activeGameDescriptor, setActiveGameDescriptor] = useState(null) // { type, initiator, roundsTotal?, ... } so main area can render without ref timing
  const [gameEndChoiceVisible, setGameEndChoiceVisible] = useState(false)
  const leftColumnRef = useRef(null)

  const emojis = ['😊', '😂', '❤️', '👍', '👋', '🎉', '😎', '🔥', '✨', '💯', '😍', '🤔', '😢', '😮', '👏', '🙌']

  // When game is on main, both videos move to right column (new elements); reattach streams after mount
  useEffect(() => {
    if (!gameOnMainScreen) return
    const apply = () => {
      const remoteEl = remoteVideoRef.current
      if (remoteEl && remoteStreamRef.current) remoteEl.srcObject = remoteStreamRef.current
      const localEl = localVideoRef.current
      if (localEl && localStreamRef.current) localEl.srcObject = localStreamRef.current
    }
    apply()
    const t = setTimeout(apply, 50)
    return () => clearTimeout(t)
  }, [gameOnMainScreen])

  // Cooldown timer for "Notify others" (1 min)
  useEffect(() => {
    if (notifyCooldownRemaining <= 0) return
    const id = setInterval(() => {
      setNotifyCooldownRemaining((s) => (s <= 1 ? 0 : s - 1))
    }, 1000)
    return () => clearInterval(id)
  }, [notifyCooldownRemaining])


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
        if (window.visualViewport) {
          window.visualViewport.scrollTop = 0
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
        peerUsernameRef.current = null
        gameTabHandlersRef.current?.reset?.()
        setGameInvitePending(null)
        setGameOnMainScreen(false)
        setActiveGameDescriptor(null)
        setGameEndChoiceVisible(false)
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

  function appendMessage(from, text, senderName = null) {
    setMessages((m) => [...m, { from, text, senderName, timestamp: new Date() }])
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
        video: true, 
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
        console.log('Processing pending signal:', pendingSignal.data.type)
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
        if (msg.type === 'gameInvite') {
          const game = msg.game === 'typingrace' ? 'typingrace' : msg.game === 'scribble' ? 'scribble' : msg.game === 'identifypicture' ? 'identifypicture' : msg.game === 'whackamole' ? 'whackamole' : msg.game === 'guessanimalsound' ? 'guessanimalsound' : 'tictactoe'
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
          } else {
            setGameInvitePending({ game, rounds: msg.rounds ?? 3 })
          }
          setSidePanelTab('game')
          setShowChat(true)
          return
        }
        if (msg.type === 'gameInviteAccept') {
          setGameInvitePending(null)
          gameTabHandlersRef.current?.onGameInviteAccept?.(msg)
          setSidePanelTab('game')
          return
        }
        if (msg.type === 'gameCountdownStart') {
          // Inviter: descriptor comes from message (accepter sent it). Fallback to ref for backwards compat.
          const desc = msg.descriptor ?? gameTabHandlersRef.current?.getActiveGameForMain?.() ?? null
          setActiveGameDescriptor(desc)
          setGameOnMainScreen(true)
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
        const gameEndTypes = ['gameEnd', 'identifyPictureEnd', 'guessAnimalSoundEnd', 'whackAMoleEndGame']
        if (gameEndTypes.includes(msg.type)) {
          appendSystem('Other user has stopped the game.')
          gameTabHandlersRef.current?.onGameEnd?.()
          setGameEndChoiceVisible(true)
          return
        }
        const gameMsgTypes = ['gameMove', 'gameOver', 'gameNextRound', 'scribbleRoundStart', 'scribbleStroke', 'scribbleClear', 'scribbleUndo', 'scribbleRedo', 'scribbleGuess', 'scribbleWrong', 'scribbleHint', 'scribbleCorrect', 'scribbleNextRound', 'typingRaceStart', 'typingRaceProgress', 'typingRaceFinish', 'typingRaceTimeout', 'identifyPictureStart', 'identifyPictureAnswer', 'identifyPictureNextRound', 'whackAMoleStart', 'whackAMoleWhack', 'guessAnimalSoundStart', 'guessAnimalSoundAnswer', 'guessAnimalSoundNextRound']
        if (gameMsgTypes.includes(msg.type)) {
          if (gameMessageHandlerRef.current) {
            gameMessageHandlerRef.current(msg)
          }
          return
        }
        const senderName = peerUsernameRef.current || 'Partner'
        appendMessage('partner', e.data, senderName)
      } catch {
        const senderName = peerUsernameRef.current || 'Partner'
        appendMessage('partner', e.data, senderName)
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
    peerUsernameRef.current = null
    setInitiator(false)
    setIsConnecting(true)
    setPeerAudioMuted(false)
    setPeerVideoEnabled(true)
gameTabHandlersRef.current?.reset?.()
        setGameInvitePending(null)
        setGameOnMainScreen(false)
        setActiveGameDescriptor(null)
        setGameEndChoiceVisible(false)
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
        dataChannelRef.current.send(text)
        appendMessage('you', text, userName || 'You')
      } catch (err) {
        console.error('Error sending chat message:', err)
        appendSystem('Failed to send message')
      }
    } else {
      console.warn('Data channel not ready. State:', dataChannelRef.current?.readyState)
    }
  }

  function sendVideoStatus(enabled) {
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

  function sendMuteStatus(muted) {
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

  const isConnected = matched && !isConnecting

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

  // Fullscreen toggle function with cross-browser and mobile support
  const _toggleFullscreen = async () => {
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

  // Reset video size when chat is hidden to allow video to expand fully
  useEffect(() => {
    if (!showChat) {
      setVideoSize({ width: null, height: null })
    }
  }, [showChat])

  // Adjust local video position when chatbox width changes to prevent overlap
  useEffect(() => {
    if (!showChat || !remoteVideoContainerRef.current || !localVideoContainerRef.current) return
    if (isDragging || isResizingLocal) return // Don't adjust while user is interacting
    
    // Use a small timeout to ensure DOM has updated after videoSize change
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
      
      // Constrain position to container bounds
      const maxX = Math.max(0, containerRect.width - currentWidth)
      const maxY = Math.max(0, containerRect.height - currentHeight)
      
      let newX = Math.max(0, Math.min(currentX, maxX))
      let newY = Math.max(0, Math.min(currentY, maxY))
      
      // Only update if position changed
      if (newX !== currentX || newY !== currentY) {
        setLocalVideoPosition({ x: newX, y: newY })
      }
    }, 10)
    
    return () => clearTimeout(timeoutId)
  }, [videoSize, showChat, localVideoSize, isDragging, isResizingLocal, localVideoPosition])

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
        onThemeChange={(newTheme) => setTheme(newTheme === 'light' ? 'light' : 'dark')}
        userName={userName}
        initialTab={initialSettingsTab}
      />
      <div
      ref={mainContainerRef}
      className={`${isLight ? 'bg-[#f0f0f5]' : 'bg-gradient-to-br from-[#050816] via-[#020617] to-black'} p-2 md:p-4`}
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
        className={`h-full flex flex-col rounded-2xl md:rounded-3xl overflow-hidden ${
          isLight ? 'bg-white shadow-md' : 'bg-[#020617] shadow-2xl border border-slate-800'
        }`}
      >
        {/* ── Navigation bar ── */}
        <DashboardNav
          onlineCount={onlineCount}
          theme={theme}
          onThemeChange={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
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

        {/* ── Body: video + self-view/chat (stacked on mobile, side-by-side on desktop) ── */}
        <div
          ref={containerRef}
          className="flex-1 flex flex-col md:flex-row gap-3 p-3 md:p-4 min-h-0 overflow-hidden relative"
        >
          {/* ── Game end: Another round? / Play later ── */}
          {gameEndChoiceVisible && (
            <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm rounded-2xl md:rounded-3xl p-4">
              <div
                className={`rounded-2xl p-6 shadow-xl max-w-sm w-full ${
                  isLight ? 'bg-white border border-gray-200' : 'bg-[#0f172a] border border-slate-700'
                }`}
              >
                <p className={`text-center font-semibold mb-4 ${isLight ? 'text-gray-800' : 'text-white'}`}>
                  Game ended
                </p>
                <div className="flex gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setGameEndChoiceVisible(false)
                      setGameOnMainScreen(false)
                      setActiveGameDescriptor(null)
                      gameTabHandlersRef.current?.reset?.()
                    }}
                    className="flex-1 py-2.5 rounded-xl bg-[#1337ec] hover:bg-[#0f2bb5] text-white font-medium text-sm transition-colors"
                  >
                    Another round
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setGameEndChoiceVisible(false)
                      setGameOnMainScreen(false)
                      setActiveGameDescriptor(null)
                      gameTabHandlersRef.current?.onGameEnd?.()
                    }}
                    className={`flex-1 py-2.5 rounded-xl font-medium text-sm transition-colors ${
                      isLight ? 'bg-gray-100 text-gray-700 hover:bg-gray-200' : 'bg-gray-700 text-gray-200 hover:bg-gray-600'
                    }`}
                  >
                    Play later
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ── Left: main area (remote video when no game on main; game rendered here when game on main) ── */}
          {(() => {
            const activeGameForMain = gameOnMainScreen ? activeGameDescriptor : null
            return (
          <div
            ref={leftColumnRef}
            className={`flex-1 relative min-h-0 ${gameOnMainScreen ? 'flex flex-col min-h-0' : ''}`}
            style={gameOnMainScreen ? { minHeight: '50vh' } : undefined}
          >
            {gameOnMainScreen && (
              <>
                <div
                  className={`flex-1 min-h-0 rounded-2xl md:rounded-3xl overflow-hidden flex flex-col ${isLight ? 'bg-gray-100' : 'bg-[#050816]'}`}
                >
                  {activeGameForMain?.type === 'tictactoe' && (
                    <TicTacToeInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      roundsTotal={activeGameForMain.roundsTotal}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                  {activeGameForMain?.type === 'scribble' && (
                    <ScribbleInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      roundsTotal={activeGameForMain.roundsTotal}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                  {activeGameForMain?.type === 'typingrace' && (
                    <TypingRaceInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      timeLimit={activeGameForMain.timeLimit}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                  {activeGameForMain?.type === 'identifypicture' && (
                    <IdentifyPictureInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      roundsTotal={activeGameForMain.pictureCount}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                  {activeGameForMain?.type === 'whackamole' && (
                    <WhackAMoleInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      durationSec={activeGameForMain.timeLimit}
                      gridSize={activeGameForMain.gridSize}
                      difficultyLevel={activeGameForMain.difficultyLevel}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                  {activeGameForMain?.type === 'guessanimalsound' && (
                    <GuessAnimalSoundInCall
                      sendGameMessage={sendGameMessage}
                      registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
                      initiator={activeGameForMain.initiator}
                      roundsTotal={activeGameForMain.rounds}
                      myName={userName}
                      peerName={peerUsername}
                      onClose={() => {
                        sendGameMessage({ type: 'gameEnd' })
                        gameTabHandlersRef.current?.onGameEnd?.()
                        setGameEndChoiceVisible(true)
                      }}
                      embedded
                    />
                  )}
                </div>
              </>
            )}
            {!gameOnMainScreen && (
              <div
                ref={remoteVideoContainerRef}
                className={`w-full h-full rounded-2xl md:rounded-3xl overflow-hidden relative ${
                  isLight ? 'bg-gray-200' : 'bg-[#050816]'
                }`}
              >
                {/* Remote video / connecting state */}
                {isConnected ? (
                  <>
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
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
                      className={`w-12 h-12 border-4 rounded-full animate-spin mx-auto mb-5 ${
                        isLight
                          ? 'border-gray-200 border-t-[#1337ec]'
                          : 'border-gray-700 border-t-blue-400'
                      }`}
                    />
                    <p
                      className={`text-xl font-semibold mb-2 ${
                        isLight ? 'text-gray-700' : 'text-gray-200'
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

              {/* ── Peer badge top-left ── */}
              {peerUsername && (
                <div className="absolute top-3 left-3 z-10 flex items-center gap-1.5 bg-white/90 backdrop-blur-sm rounded-full px-3 py-1.5 shadow-sm">
                  <span className="text-sm">🌐</span>
                  <span className="text-sm font-medium text-gray-800">{peerUsername}</span>
                </div>
              )}

              {/* ── More options top-right ── */}
              <button className="absolute top-3 right-3 z-10 w-9 h-9 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-sm hover:bg-white transition-colors cursor-pointer">
                <MoreVertical className="w-4 h-4 text-gray-700" />
              </button>

              {/* ── Peer muted indicator ── */}
              {peerAudioMuted && isConnected && (
                <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-1.5 bg-red-500/90 backdrop-blur-sm rounded-full px-3 py-1.5">
                  <MicOff className="w-3.5 h-3.5 text-white" />
                  <span className="text-xs text-white font-medium">Muted</span>
                </div>
              )}

              {/* ── Floating controls bar – bottom center (desktop only) ── */}
              <div className="hidden md:flex absolute bottom-5 left-1/2 -translate-x-1/2 z-10 items-center gap-2">
                {/* Report / Safety */}
                <button
                  onClick={() => setIsReportOpen(true)}
                  className="w-10 h-10 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md hover:bg-white transition-colors cursor-pointer"
                  title="Report & safety tips"
                >
                  <ShieldAlert className="w-4 h-4 text-red-500" />
                </button>

                {/* Mute toggle */}
                <button
                  onClick={toggleAudio}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${
                    !audioEnabled
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white'
                  }`}
                  title={audioEnabled ? 'Mute' : 'Unmute'}
                >
                  {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                </button>

                {/* Video toggle */}
                <button
                  onClick={toggleVideo}
                  className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${
                    !videoEnabled
                      ? 'bg-red-500 text-white hover:bg-red-600'
                      : 'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white'
                  }`}
                  title={videoEnabled ? 'Turn off video' : 'Turn on video'}
                >
                  {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                </button>

                {/* End Call */}
                <button
                  onClick={handleEndCall}
                  className="flex items-center gap-1.5 bg-red-500 hover:bg-red-600 text-white px-4 py-2.5 rounded-full shadow-md transition-colors font-semibold text-sm cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  End Call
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

              </div>
            )}
          </div>
            )
          })()}

          {/* ── Right column: remote+self when game on main, else self + tags + chat ── */}
          <div className="flex flex-1 md:flex-none w-full md:w-72 lg:w-80 flex-col gap-3 min-h-0 md:flex-shrink-0 md:ml-0 md:overflow-hidden">
            {/* When game on main: videos side-by-side on mobile, stacked on desktop; keep small on mobile */}
            {gameOnMainScreen ? (
              <div className="flex flex-row md:flex-col gap-2 md:gap-3 flex-shrink-0 md:flex-1 md:min-h-0 h-28 md:h-auto min-h-[120px]">
                <div
                  ref={remoteVideoContainerRef}
                  className={`flex-1 min-w-0 min-h-0 rounded-2xl overflow-hidden relative ${
                    isLight ? 'bg-gray-200' : 'bg-[#050816]'
                  }`}
                >
                  <video
                    ref={remoteVideoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  {!peerVideoEnabled && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-900/80">
                      <VideoOff className="w-8 h-8 text-gray-400" />
                    </div>
                  )}
                  {peerUsername && (
                    <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 bg-black/60 text-white text-[10px] md:text-xs font-medium px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm truncate max-w-[80%]">
                      {peerUsername}
                    </div>
                  )}
                </div>
                <div
                  className={`flex-1 min-w-0 min-h-0 rounded-2xl overflow-hidden relative ${
                    isLight ? 'bg-gray-200' : 'bg-[#050816]'
                  }`}
                >
                  <video
                    ref={localVideoRef}
                    autoPlay
                    muted
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  {!videoEnabled && (
                    <div className={`absolute inset-0 flex items-center justify-center ${isLight ? 'bg-gray-200' : 'bg-[#050816]'}`}>
                      <VideoOff className="w-8 h-8 text-gray-500" />
                    </div>
                  )}
                  <div className="absolute bottom-1 left-1 md:bottom-2 md:left-2 bg-black/60 text-white text-[10px] md:text-xs font-medium px-1.5 py-0.5 md:px-2.5 md:py-1 rounded-full backdrop-blur-sm truncate max-w-[80%]">
                    {userName ? `${userName} (You)` : 'You'}
                  </div>
                  <button className="absolute top-1 right-1 md:top-2 md:right-2 w-5 h-5 md:w-7 md:h-7 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center transition-colors cursor-pointer">
                    <Video className="w-2.5 h-2.5 md:w-3.5 md:h-3.5 text-white" />
                  </button>
                </div>
              </div>
            ) : (
            /* Self-view card when game not on main */
            <div
              className={`rounded-2xl overflow-hidden relative flex-1 min-h-0 md:h-36 md:flex-shrink-0 ${
                isLight ? 'bg-gray-200' : 'bg-[#050816]'
              }`}
            >
              <video
                ref={localVideoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
              />
              {!videoEnabled && (
                <div
                  className={`absolute inset-0 flex items-center justify-center ${
                    isLight ? 'bg-gray-200' : 'bg-[#050816]'
                  }`}
                >
                  <VideoOff className="w-10 h-10 text-gray-500" />
                </div>
              )}
              {/* "You" badge */}
              <div className="absolute bottom-2 left-2 bg-black/60 text-white text-xs font-medium px-2.5 py-1 rounded-full backdrop-blur-sm">
                {userName ? `${userName} (You)` : 'You'}
              </div>
              {/* Camera icon top-right */}
              <button className="absolute top-2 right-2 w-7 h-7 bg-black/50 hover:bg-black/70 rounded-full flex items-center justify-center transition-colors cursor-pointer">
                <Video className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
            )}

            {/* Interest / topic tags (desktop only) */}
            <div className="hidden md:flex items-center gap-2 flex-wrap flex-shrink-0">
              {['#connect', '#chat', '#games'].map((tag, i) => (
                <span
                  key={tag}
                  className={`text-xs font-medium px-3 py-1.5 rounded-full cursor-pointer select-none transition-colors ${
                    i === 0
                      ? 'bg-[#1337ec] text-white'
                      : isLight
                        ? 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                        : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                  }`}
                >
                  {tag}
                </span>
              ))}
              <button
                className={`w-7 h-7 rounded-full flex items-center justify-center text-base font-medium transition-colors cursor-pointer ${
                  isLight ? 'bg-gray-100 text-gray-600 hover:bg-gray-200' : 'bg-gray-700 text-gray-400 hover:bg-gray-600'
                }`}
              >
                +
              </button>
            </div>

            {/* Chat + Game panel (desktop only): flex-1 so it takes remaining space and input stays visible */}
            <div className="hidden md:flex flex-col flex-1 min-h-0 overflow-hidden">
              <ChatPanel
                messages={messages}
                onSend={sendChat}
                disabled={!matched}
                theme={theme}
                peerUsername={peerUsername}
                userName={userName}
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
                onAcceptGameCountdownStart={(descriptor) => { setActiveGameDescriptor(descriptor ?? null); setGameOnMainScreen(true) }}
                onGameEndByUser={() => setGameEndChoiceVisible(true)}
              />
            </div>
          </div>

          {/* ── Mobile: control bar at bottom ── */}
          <div className="md:hidden flex-shrink-0 flex items-center justify-center gap-2 py-3 px-2">
            <button
              onClick={() => setIsReportOpen(true)}
              className="w-10 h-10 bg-white/90 backdrop-blur-sm rounded-full flex items-center justify-center shadow-md hover:bg-white transition-colors cursor-pointer"
              title="Report & safety tips"
            >
              <ShieldAlert className="w-4 h-4 text-red-500" />
            </button>
            <button
              onClick={toggleAudio}
              className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${
                !audioEnabled
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white'
              }`}
              title={audioEnabled ? 'Mute' : 'Unmute'}
            >
              {audioEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>
            <button
              onClick={toggleVideo}
              className={`w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-colors cursor-pointer ${
                !videoEnabled
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white'
              }`}
              title={videoEnabled ? 'Turn off video' : 'Turn on video'}
            >
              {videoEnabled ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
            </button>
            <button
              onClick={handleEndCall}
              className="w-10 h-10 rounded-full flex items-center justify-center shadow-md bg-red-500 text-white hover:bg-red-600 transition-colors cursor-pointer"
              title="End Call"
            >
              <PhoneOff className="w-4 h-4" />
            </button>
            <button
              onClick={handleNext}
              disabled={isConnecting && !matched}
              className="flex items-center gap-1.5 bg-[#1337ec] hover:bg-[#0f2bb5] active:bg-[#0c228a] disabled:opacity-50 disabled:cursor-not-allowed text-white px-5 py-2.5 rounded-full shadow-md transition-colors font-semibold text-sm cursor-pointer"
            >
              Next
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {/* ── Mobile: bottom chat sheet (swipe down to close) ── */}
          <div
            className={`md:hidden absolute bottom-0 left-0 right-0 z-30 transition-transform ${
              showChat ? 'translate-y-0' : 'translate-y-full'
            }`}
            style={{ height: '55%' }}
          >
            <div
              className={`h-full flex flex-col rounded-t-3xl overflow-hidden shadow-2xl ${
                isLight ? 'bg-white border-t border-gray-200' : 'bg-[#050816] border-t border-slate-800'
              }`}
            >
              {/* Drag handle: tap or swipe down to close */}
              <div
                className="flex justify-center pt-2 pb-3 flex-shrink-0 cursor-pointer select-none"
                onClick={() => setShowChat(false)}
                onTouchStart={(e) => {
                  mobileChatTouchStartY.current = e.touches[0].clientY
                }}
                onTouchEnd={(e) => {
                  const startY = mobileChatTouchStartY.current
                  if (startY == null) return
                  const endY = e.changedTouches[0].clientY
                  if (endY - startY > 40) setShowChat(false)
                  mobileChatTouchStartY.current = null
                }}
              >
                <div className={`w-10 h-1 rounded-full ${isLight ? 'bg-gray-300' : 'bg-gray-600'}`} />
              </div>
              <ChatPanel
                messages={messages}
                onSend={sendChat}
                disabled={!matched}
                theme={theme}
                peerUsername={peerUsername}
                userName={userName}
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
                onAcceptGameCountdownStart={(descriptor) => { setActiveGameDescriptor(descriptor ?? null); setGameOnMainScreen(true) }}
                onGameEndByUser={() => setGameEndChoiceVisible(true)}
              />
            </div>
          </div>

          {/* Mobile: chat toggle button */}
          <button
            className={`md:hidden absolute bottom-5 left-3 z-20 flex items-center gap-1.5 px-3 py-2 rounded-full shadow-md text-xs font-semibold transition-colors cursor-pointer ${
              isLight
                ? 'bg-white/90 backdrop-blur-sm text-gray-700 hover:bg-white'
                : 'bg-gray-800/90 backdrop-blur-sm text-gray-200 hover:bg-gray-800'
            }`}
            onClick={() => setShowChat((v) => !v)}
          >
            💬 {showChat ? 'Hide' : 'Chat'}
          </button>
        </div>
      </div>
    </div>
    </>
  )
}
