import React, { useRef, useEffect, useState, lazy, Suspense } from 'react'
import { Send, Smile, X, Gamepad2, MessageSquare, User, Settings2 } from 'lucide-react'
import type { EmojiClickData } from 'emoji-picker-react'

const LazyEmojiPicker = lazy(() => import('./LazyEmojiPicker'))
import GameTabContent from '../games/GameTabContent'
import PeerTab from './PeerTab'
import CallSettingsTab from './CallSettingsTab'
import type { GameInvitePending, GameTabContentRef } from '../../types'
import type { VideoLayout, VideoQuality } from './CallSettingsTab'

interface ChatMessage {
  id?: string
  from: string
  text: string
  timestamp?: number
  seen?: boolean
}

/* ── Avatar circle ── */
function Avatar({ name, size = 'sm' }) {
  const dim = size === 'sm' ? 'w-7 h-7 text-xs' : 'w-8 h-8 text-sm'
  const palette = [
    'bg-violet-500', 'bg-blue-500', 'bg-emerald-500',
    'bg-orange-500', 'bg-pink-500', 'bg-teal-500',
  ]
  const colorIdx = (name?.charCodeAt(0) ?? 65) % palette.length
  return (
    <div
      className={`${dim} ${palette[colorIdx]} rounded-full flex items-center justify-center text-white font-semibold flex-shrink-0`}
    >
      {name?.[0]?.toUpperCase() ?? '?'}
    </div>
  )
}

/* ── Single message bubble ── */
function Bubble({ msg, isMe, senderName, isLight }) {
  function renderMessageText(text: string) {
    if (!text) return null
    // Rough emoji range; good enough for sizing
    const emojiRegex = /([\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}])/gu
    const parts: React.ReactNode[] = []
    let lastIndex = 0
    let partKey = 0

    text.replace(emojiRegex, (match, emoji, offset) => {
      if (lastIndex < offset) {
        parts.push(
          <span key={`t-${partKey++}`}>{text.slice(lastIndex, offset)}</span>,
        )
      }
      parts.push(
        <span
          key={`e-${partKey++}`}
          className="inline-block align-middle text-[18px] leading-[1]"
        >
          {emoji}
        </span>,
      )
      lastIndex = offset + emoji.length
      return match
    })

    if (lastIndex < text.length) {
      parts.push(<span key={`t-${partKey++}`}>{text.slice(lastIndex)}</span>)
    }

    return parts
  }
  function fmt(ts) {
    if (!ts) return ''
    return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
  }

  if (msg.from === 'system') {
    return (
      <div className="flex justify-center py-1">
        <span
          className={`text-[10px] uppercase tracking-widest font-medium ${
            isLight ? 'text-gray-400' : 'text-gray-500'
          }`}
        >
          {msg.text}
        </span>
      </div>
    )
  }

  if (isMe) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[78%] bg-emerald-50 text-black rounded-2xl rounded-br-sm px-3.5 py-2.5 shadow-sm border border-emerald-100">
          <p className="text-[13px] leading-relaxed break-words">
            {renderMessageText(msg.text)}
          </p>
          {(msg.timestamp || msg.seen) && (
            <div className="mt-0.5 flex items-center justify-end gap-1">
              {msg.timestamp && (
                <p className="text-[10px] text-black">{fmt(msg.timestamp)}</p>
              )}
              {msg.seen && (
                <span className="text-[10px] font-semibold text-blue-600">
                  ✓✓
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="flex gap-2 items-end">
      <Avatar name={senderName} />
      <div
        className={`max-w-[78%] rounded-2xl rounded-bl-sm px-3.5 py-2.5 shadow-sm ${
          isLight ? 'bg-gray-100 text-gray-900' : 'bg-gray-700 text-gray-100'
        }`}
      >
        <p className="text-[13px] leading-relaxed break-words">
          {renderMessageText(msg.text)}
        </p>
        {msg.timestamp && (
          <p className={`text-[10px] mt-0.5 ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>
            {fmt(msg.timestamp)}
          </p>
        )}
      </div>
    </div>
  )
}

/* ── Main ChatPanel component ── */
interface ChatPanelProps {
  messages: ChatMessage[]
  onSend: (text: string) => void
  disabled: boolean
  theme: 'light' | 'dark'
  peerUsername: string | null
  userName: string
  showEmojiPicker: boolean
  setShowEmojiPicker: React.Dispatch<React.SetStateAction<boolean>>
  emojis: unknown
  sidePanelTab: string
  setSidePanelTab: React.Dispatch<React.SetStateAction<string>>
  matched: boolean
  peerCountry: string | null
  peerGender: string | null
  /** DB UUID for the connected peer (for ratings, reports, etc.) */
  peerDbId: string | null
  sendGameMessage: (msg: Record<string, unknown>) => void
  gameMessageHandlerRef: React.MutableRefObject<((msg: Record<string, unknown>) => void) | null>
  gameInvitePending: GameInvitePending | null
  setGameInvitePending: React.Dispatch<React.SetStateAction<GameInvitePending | null>>
  gameTabHandlersRef: React.RefObject<GameTabContentRef>
  gameOnMainScreen: boolean
  onAcceptGameCountdownStart: () => void
  onGameEndByUser: () => void
  onClose: () => void
  onSeenMessages?: (partnerMessageIds: string[]) => void
  unreadChatCount?: number
  onOpenChat?: () => void
  peerIsTyping?: boolean
  onTyping?: () => void
  // Call settings tab props
  videoLayout?: VideoLayout
  setVideoLayout?: (layout: VideoLayout) => void
  maintainAspectRatio?: boolean
  setMaintainAspectRatio?: (value: boolean) => void
  videoQuality?: VideoQuality
  changeVideoQuality?: (quality: VideoQuality) => void
  uploadSpeed?: number | null
  downloadSpeed?: number | null
  hideNavBar?: boolean
  setHideNavBar?: React.Dispatch<React.SetStateAction<boolean>>
  hideUserInfo?: boolean
  setHideUserInfo?: React.Dispatch<React.SetStateAction<boolean>>
  isFullscreen?: boolean
  onToggleBrowserFullscreen?: () => void
  onResetCallSettings?: () => void
  onReportPeer: () => void
}

export default function ChatPanel({
  messages,
  onSend,
  disabled,
  theme,
  peerUsername,
  userName,
  showEmojiPicker,
  setShowEmojiPicker,
  emojis: _emojis,
  sidePanelTab,
  setSidePanelTab,
  matched,
  peerCountry,
  peerGender,
  peerDbId,
  sendGameMessage,
  gameMessageHandlerRef,
  gameInvitePending,
  setGameInvitePending,
  gameTabHandlersRef,
  gameOnMainScreen,
  onAcceptGameCountdownStart,
  onGameEndByUser,
  onClose,
  onSeenMessages,
  unreadChatCount = 0,
  onOpenChat,
  peerIsTyping = false,
  onTyping,
  videoLayout = 'overlap',
  setVideoLayout,
  maintainAspectRatio = false,
  setMaintainAspectRatio,
  videoQuality = '720p',
  changeVideoQuality,
  uploadSpeed = null,
  downloadSpeed = null,
  hideNavBar = false,
  setHideNavBar,
  hideUserInfo = false,
  setHideUserInfo,
  isFullscreen = false,
  onToggleBrowserFullscreen,
  onResetCallSettings,
  onReportPeer,
}: ChatPanelProps) {
  const [value, setValue] = useState('')
  const messagesRef = useRef(null)
  const inputRef = useRef(null)
  const lastTypingSentRef = useRef(0)
  const isLight = theme === 'light'

  function handleEmojiClick(emojiData: EmojiClickData) {
    if (!emojiData) return
    const emoji = emojiData.emoji || ''
    if (!emoji) return
    setValue((v) => v + emoji)
    setTimeout(() => {
      const el = inputRef.current
      if (el) {
        el.scrollLeft = el.scrollWidth
      }
    }, 0)
  }

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' })
    }
  }, [messages])

  // Notify parent when user has scrolled to bottom (all partner messages considered seen)
  useEffect(() => {
    if (!messagesRef.current || !onSeenMessages) return

    const container = messagesRef.current

    const maybeNotifySeen = () => {
      const el = container
      if (!el) return
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight
      const atBottom = distanceFromBottom <= 8
      if (!atBottom) return

      const partnerMessageIds = messages
        .filter((m) => m.from === 'partner' && m.id)
        .map((m) => m.id)

      if (partnerMessageIds.length > 0) {
        onSeenMessages(partnerMessageIds)
      }
    }

    // Run once on mount/update in case we're already at bottom
    maybeNotifySeen()

    container.addEventListener('scroll', maybeNotifySeen)
    return () => {
      container.removeEventListener('scroll', maybeNotifySeen)
    }
  }, [messages, onSeenMessages])

  function submit() {
    if (!value.trim() || disabled) return
    onSend(value.trim())
    setValue('')
    setShowEmojiPicker(false)
    inputRef.current?.focus()
  }

  function handleKey(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submit()
    }
  }

  const connectedBanner = matched && messages.length === 0

  return (
    <div
      className={`flex-1 flex flex-col rounded-2xl overflow-hidden min-h-0 ${
        isLight ? 'bg-white border border-gray-200 shadow-sm' : 'bg-[#050816] border border-slate-800'
      }`}
    >
      {/* ── Header with tab switcher ── */}
      <div
        className={`flex items-center justify-between px-4 py-3 border-b flex-shrink-0 ${
          isLight ? 'border-gray-100' : 'border-slate-800'
        }`}
      >
        <div className="flex items-center gap-1">
          <button
            onClick={() => {
              onOpenChat?.()
              setSidePanelTab('chat')
            }}
            className={`relative flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              sidePanelTab === 'chat'
                ? isLight
                  ? 'text-gray-900 bg-gray-100'
                  : 'text-white bg-gray-700'
                : isLight
                  ? 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
            {unreadChatCount > 0 && (
              <span className="ml-0.5 min-w-[18px] h-[18px] px-1 flex items-center justify-center rounded-full bg-red-500 text-white text-[10px] font-bold">
                {unreadChatCount > 99 ? '99+' : unreadChatCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setSidePanelTab('game')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              sidePanelTab === 'game'
                ? isLight
                  ? 'text-gray-900 bg-gray-100'
                  : 'text-white bg-gray-700'
                : isLight
                  ? 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            Game
          </button>

          <button
            onClick={() => setSidePanelTab('peer')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              sidePanelTab === 'peer'
                ? isLight
                  ? 'text-gray-900 bg-gray-100'
                  : 'text-white bg-gray-700'
                : isLight
                  ? 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            Peer
          </button>

          <button
            onClick={() => setSidePanelTab('settings')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
              sidePanelTab === 'settings'
                ? isLight
                  ? 'text-gray-900 bg-gray-100'
                  : 'text-white bg-gray-700'
                : isLight
                  ? 'text-gray-400 hover:text-gray-700 hover:bg-gray-50'
                  : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700/50'
            }`}
          >
            <Settings2 className="w-3.5 h-3.5" />
            Settings
          </button>
        </div>

        {onClose && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              e.preventDefault()
              onClose()
            }}
            className={`ml-1 h-8 w-8 flex items-center justify-center rounded-md transition-colors ${
              isLight
                ? 'bg-red-50 text-red-500 hover:bg-red-100 hover:text-red-600'
                : 'bg-red-900/60 text-red-300 hover:bg-red-800/80 hover:text-red-200'
            }`}
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* ── Chat tab content ── */}
      {sidePanelTab === 'chat' && (
        <>
          {/* Messages list */}
          <div
            ref={messagesRef}
            className="flex-1 overflow-y-auto px-4 py-3 space-y-3 min-h-0"
            style={{ overscrollBehavior: 'contain' }}
          >
            {connectedBanner && (
              <div className="flex justify-center py-1">
                <span
                  className={`text-[10px] uppercase tracking-widest font-medium ${
                    isLight ? 'text-gray-400' : 'text-gray-500'
                  }`}
                >
                  Connected to Stranger
                </span>
              </div>
            )}

            {!matched && messages.length === 0 && (
              <div className="flex items-center justify-center h-full">
                <p className={`text-sm text-center ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>
                  Waiting for a connection…
                </p>
              </div>
            )}

            {messages.map((m, i) => (
              <Bubble
                key={`msg-${i}-${m.id ?? 'noid'}`}
                msg={m}
                isMe={m.from === 'you'}
                senderName={m.from === 'you' ? userName : peerUsername}
                isLight={isLight}
              />
            ))}
          </div>

          {/* Typing indicator */}
            {peerIsTyping && (
              <div
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium ${
                  isLight ? 'bg-gray-100 text-gray-600' : 'bg-slate-800/80 text-gray-400'
                }`}
              >
                <span className="flex gap-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce" style={{ animationDelay: '0ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce" style={{ animationDelay: '150ms' }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-current opacity-60 animate-bounce" style={{ animationDelay: '300ms' }} />
                </span>
                <span>{peerUsername || 'Partner'} is typing...</span>
              </div>
            )}

          {/* Input area */}
          <div
            className={`px-3 pt-2 pb-3 border-t flex-shrink-0 ${
              isLight ? 'border-gray-100' : 'border-slate-800'
            }`}
          >
            {/* Message input row with inline emoji + send */}
            <div
              className={`relative flex items-center gap-2 rounded-xl px-3 py-2 ${
                isLight ? 'bg-gray-100' : 'bg-slate-800'
              }`}
            >
              {showEmojiPicker && (
                <div
                  className={`absolute bottom-12 right-0 z-20 rounded-xl shadow-xl border ${
                    isLight ? 'bg-white border-gray-200' : 'bg-slate-900 border-slate-700'
                  }`}
                >
                  <div
                    className={`flex items-center justify-between px-3 py-2 border-b text-xs font-medium ${
                      isLight ? 'border-gray-100 text-gray-600' : 'border-slate-800 text-gray-300'
                    }`}
                  >
                    <span>Emoji</span>
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker(false)}
                      className={`p-1 rounded-md transition-colors ${
                        isLight
                          ? 'hover:bg-gray-100 text-gray-500 hover:text-gray-700'
                          : 'hover:bg-slate-800 text-gray-400 hover:text-gray-200'
                      }`}
                      aria-label="Close emoji picker"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <Suspense
                    fallback={
                      <div
                        className={`flex h-[352px] w-[320px] items-center justify-center text-xs ${
                          isLight ? 'text-gray-500' : 'text-gray-400'
                        }`}
                      >
                        Loading emoji picker…
                      </div>
                    }
                  >
                    <LazyEmojiPicker isLight={isLight} onEmojiClick={handleEmojiClick} />
                  </Suspense>
                </div>
              )}
              <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => {
                  const el = e.target
                  const newVal = el.value
                  setValue(newVal)
                  if (onTyping && newVal.trim()) {
                    const now = Date.now()
                    if (now - lastTypingSentRef.current > 1500) {
                      lastTypingSentRef.current = now
                      onTyping()
                    }
                  }
                  requestAnimationFrame(() => {
                    if (el.selectionStart === el.value.length) {
                      el.scrollLeft = el.scrollWidth
                    }
                  })
                }}
                onFocus={() => setShowEmojiPicker(false)}
                onKeyPress={handleKey}
                placeholder={disabled ? 'Waiting for connection…' : 'Type a message…'}
                disabled={disabled}
                className={`flex-1 bg-transparent outline-none text-sm min-w-0 pr-2 ${
                  isLight
                    ? 'text-gray-900 placeholder-gray-400'
                    : 'text-white placeholder-gray-500'
                }`}
              />
              <button
                onClick={() => !disabled && setShowEmojiPicker(!showEmojiPicker)}
                disabled={disabled}
                className={`h-9 w-9 min-w-[2.25rem] rounded-xl flex items-center justify-center transition-colors flex-shrink-0 disabled:opacity-40 disabled:cursor-not-allowed ${
                  isLight
                    ? 'text-amber-600 hover:text-amber-700 bg-amber-100 hover:bg-amber-200'
                    : 'text-amber-400 hover:text-amber-300 bg-amber-900/50 hover:bg-amber-800/50'
                }`}
                type="button"
                title="Emoji"
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                onClick={submit}
                disabled={disabled || !value.trim()}
                className="h-9 min-w-[2.25rem] px-3 bg-[#1337ec] hover:bg-[#0f2bb5] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center justify-center gap-1.5 text-white transition-colors flex-shrink-0 text-sm font-medium"
                type="button"
              >
                <Send className="w-3.5 h-3.5" />
                Send
              </button>
            </div>
          </div>
        </>
      )}

      {/* ── Peer tab content ── */}
      {sidePanelTab === 'peer' && (
        <PeerTab
          peerUsername={peerUsername}
          peerCountry={peerCountry}
          peerGender={peerGender}
          peerDbId={peerDbId}
          matched={matched}
          theme={theme}
          onReportPeer={onReportPeer}
        />
      )}

      {/* ── Settings tab content ── */}
      {sidePanelTab === 'settings' &&
        setVideoLayout &&
        setMaintainAspectRatio &&
        changeVideoQuality &&
        setHideNavBar &&
        setHideUserInfo &&
        onToggleBrowserFullscreen && (
        <CallSettingsTab
          theme={theme}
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
          onToggleBrowserFullscreen={onToggleBrowserFullscreen}
          onResetCallSettings={onResetCallSettings}
        />
      )}

      {/* ── Game tab content: always mounted so switching to Chat and back does not close the game ── */}
      <div
        className={`flex-1 flex flex-col min-h-0 overflow-y-auto ${sidePanelTab !== 'game' ? 'hidden' : ''}`}
        style={{ overscrollBehavior: 'contain' }}
        aria-hidden={sidePanelTab !== 'game'}
      >
        {!matched ? (
          <div className="flex items-center justify-center p-6">
            <p className={`text-sm text-center ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
              Connect with a partner to play games together.
            </p>
          </div>
        ) : (
          <GameTabContent
            ref={gameTabHandlersRef}
            peerUsername={peerUsername}
            userName={userName}
            sendGameMessage={sendGameMessage}
            gameMessageHandlerRef={gameMessageHandlerRef}
            gameInvitePending={gameInvitePending}
            setGameInvitePending={setGameInvitePending}
            gameOnMainScreen={gameOnMainScreen}
            onAcceptGameCountdownStart={onAcceptGameCountdownStart}
            onGameEndByUser={onGameEndByUser}
          />
        )}
      </div>
    </div>
  )
}
