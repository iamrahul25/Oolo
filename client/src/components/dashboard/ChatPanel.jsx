import React, { useRef, useEffect, useState } from 'react'
import { Send, Smile, Settings, Gamepad2, MessageSquare, Image } from 'lucide-react'
import GameTabContent from '../GameTabContent'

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
        <div className="max-w-[78%] bg-[#1337ec] text-white rounded-2xl rounded-br-sm px-3.5 py-2.5 shadow-sm">
          <p className="text-[13px] leading-relaxed break-words">{msg.text}</p>
          {msg.timestamp && (
            <p className="text-[10px] mt-0.5 text-blue-200 text-right">{fmt(msg.timestamp)}</p>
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
        <p className="text-[13px] leading-relaxed break-words">{msg.text}</p>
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
export default function ChatPanel({
  messages,
  onSend,
  disabled,
  theme,
  peerUsername,
  userName,
  showEmojiPicker,
  setShowEmojiPicker,
  emojis,
  sidePanelTab,
  setSidePanelTab,
  matched,
  sendGameMessage,
  gameMessageHandlerRef,
  gameInvitePending,
  setGameInvitePending,
  gameTabHandlersRef,
}) {
  const [value, setValue] = useState('')
  const messagesRef = useRef(null)
  const inputRef = useRef(null)
  const isLight = theme === 'light'

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (messagesRef.current) {
      messagesRef.current.scrollTo({ top: messagesRef.current.scrollHeight, behavior: 'smooth' })
    }
  }, [messages])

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
            onClick={() => setSidePanelTab('chat')}
            className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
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
        </div>

        <button
          className={`p-1.5 rounded-lg transition-colors ${
            isLight
              ? 'text-gray-400 hover:text-gray-600 hover:bg-gray-100'
              : 'text-gray-500 hover:text-gray-300 hover:bg-gray-700'
          }`}
          title="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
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
                key={i}
                msg={m}
                isMe={m.from === 'you'}
                senderName={m.from === 'you' ? userName : peerUsername}
                isLight={isLight}
              />
            ))}
          </div>

          {/* Emoji picker */}
          {showEmojiPicker && (
            <div
              className={`px-3 py-2.5 border-t flex-shrink-0 ${
                isLight ? 'bg-gray-50 border-gray-100' : 'bg-slate-900 border-slate-800'
              }`}
            >
              <div className="grid grid-cols-8 gap-1">
                {emojis.map((emoji, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setValue((v) => v + emoji)
                      setShowEmojiPicker(false)
                      inputRef.current?.focus()
                    }}
                    className={`text-xl p-0.5 rounded-lg transition-colors ${
                      isLight ? 'hover:bg-gray-200' : 'hover:bg-gray-600'
                    }`}
                    type="button"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input area */}
          <div
            className={`px-3 pt-2 pb-3 border-t flex-shrink-0 ${
              isLight ? 'border-gray-100' : 'border-slate-800'
            }`}
          >
            {/* Message input row */}
            <div
              className={`flex items-center gap-2 rounded-xl px-3 py-2 ${
                isLight ? 'bg-gray-100' : 'bg-slate-800'
              }`}
            >
              <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                onKeyPress={handleKey}
                placeholder={disabled ? 'Waiting for connection…' : 'Type a message…'}
                disabled={disabled}
                className={`flex-1 bg-transparent outline-none text-sm min-w-0 ${
                  isLight
                    ? 'text-gray-900 placeholder-gray-400'
                    : 'text-white placeholder-gray-500'
                }`}
              />
              <button
                onClick={submit}
                disabled={disabled || !value.trim()}
                className="w-8 h-8 bg-[#1337ec] hover:bg-[#0f2bb5] disabled:opacity-40 disabled:cursor-not-allowed rounded-xl flex items-center justify-center text-white transition-colors flex-shrink-0"
                type="button"
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Footer row: emoji, image, translate */}
            <div className="flex items-center justify-between mt-2 px-0.5">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => !disabled && setShowEmojiPicker(!showEmojiPicker)}
                  disabled={disabled}
                  className={`transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                    isLight
                      ? 'text-gray-400 hover:text-gray-600'
                      : 'text-gray-500 hover:text-gray-300'
                  }`}
                  type="button"
                  title="Emoji"
                >
                  <Smile className="w-4 h-4" />
                </button>
                <button
                  disabled
                  className={`transition-colors opacity-40 cursor-not-allowed ${
                    isLight ? 'text-gray-400' : 'text-gray-500'
                  }`}
                  type="button"
                  title="Image (coming soon)"
                >
                  <Image className="w-4 h-4" />
                </button>
              </div>
              <span className={`text-xs ${isLight ? 'text-gray-400' : 'text-gray-500'}`}>
                Translate
              </span>
            </div>
          </div>
        </>
      )}

      {/* ── Game tab content ── */}
      {sidePanelTab === 'game' && !matched && (
        <div className="flex-1 flex items-center justify-center p-6">
          <p className={`text-sm text-center ${isLight ? 'text-gray-500' : 'text-gray-400'}`}>
            Connect with a partner to play games together.
          </p>
        </div>
      )}

      {sidePanelTab === 'game' && matched && (
        <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
          <GameTabContent
            ref={gameTabHandlersRef}
            peerUsername={peerUsername}
            userName={userName}
            sendGameMessage={sendGameMessage}
            gameMessageHandlerRef={gameMessageHandlerRef}
            gameInvitePending={gameInvitePending}
            setGameInvitePending={setGameInvitePending}
          />
        </div>
      )}
    </div>
  )
}
