import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

const TIME_OPTIONS = [30, 45, 60, 120] // seconds

const PARAGRAPHS = [
  'The quick brown fox jumps over the lazy dog. Pack my box with five dozen liquor jugs. How vexingly quick daft zebras jump!',
  'Technology connects people across the world in ways we never imagined. From video calls to instant messages, staying in touch has never been easier.',
  'Learning to type quickly and accurately is a valuable skill. Practice every day and you will see your speed and confidence improve over time.',
  'Rain or shine, the mail must go through. Neither snow nor heat will stop these dedicated workers from delivering your packages on time.',
  'Coding is like learning a new language. Start with the basics, build small projects, and soon you will be creating amazing applications.',
]

// WPM: standard word = 5 characters. wpm = (chars/5) / (minutes)
function calcWPM(charCount, timeMs) {
  if (!timeMs || timeMs <= 0) return 0
  const words = charCount / 5
  const minutes = timeMs / 60000
  return Math.round(words / minutes)
}

export default function TypingRaceInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  timeLimit: timeLimitSec,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const [phase, setPhase] = useState('lobby') // lobby | countdown | racing | finished
  const [countdown, setCountdown] = useState(null) // 3, 2, 1, null
  const [paragraphIndex, setParagraphIndex] = useState(0)
  const [paragraph, setParagraph] = useState('')
  const [inputValue, setInputValue] = useState('')
  const [myIndex, setMyIndex] = useState(0)
  const [peerIndex, setPeerIndex] = useState(0)
  const [startTime, setStartTime] = useState(null) // Date.now() when race started
  const [elapsedMs, setElapsedMs] = useState(0)
  const [myWpm, setMyWpm] = useState(0)
  const [winner, setWinner] = useState(null) // 'me' | 'peer' | 'timeout_me' | 'timeout_peer' | 'tie'
  const [finishTimeMs, setFinishTimeMs] = useState(null) // winner's time when they finished
  const [winnerWpm, setWinnerWpm] = useState(null)
  const [myTimeoutIndex, setMyTimeoutIndex] = useState(null)
  const [peerTimeoutIndex, setPeerTimeoutIndex] = useState(null)
  const [mistakeAlertEnabled, setMistakeAlertEnabled] = useState(true)
  const [mistakeMessage, setMistakeMessage] = useState(null)

  const inputRef = useRef(null)
  const mistakeClearRef = useRef(null)
  const progressThrottleRef = useRef(null)
  const startTimeRef = useRef(null)
  const timerIntervalRef = useRef(null)
  const paragraphRef = useRef('')
  paragraphRef.current = paragraph

  const totalChars = paragraph.length
  const myProgress = totalChars ? Math.min(100, (myIndex / totalChars) * 100) : 0
  const peerProgress = totalChars ? Math.min(100, (peerIndex / totalChars) * 100) : 0
  const isLeading = myIndex > peerIndex
  const isTied = myIndex === peerIndex && myIndex > 0
  const peerWpm = phase === 'racing' && elapsedMs > 0 ? calcWPM(peerIndex, elapsedMs) : 0

  // Elapsed timer during race
  useEffect(() => {
    if (phase !== 'racing' || !startTime) return
    const tick = () => {
      const now = Date.now()
      const elapsed = now - startTime
      setElapsedMs(elapsed)
      if (myIndex > 0) setMyWpm(calcWPM(myIndex, elapsed))
      if (elapsed >= timeLimitSec * 1000) {
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
        timerIntervalRef.current = null
      }
    }
    timerIntervalRef.current = setInterval(tick, 100)
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }
  }, [phase, startTime, timeLimitSec, myIndex])

  // Message handler
  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'typingRaceStart') {
        const idx = typeof msg.paragraphIndex === 'number' ? msg.paragraphIndex : 0
        const safeIdx = Math.min(Math.max(0, idx), PARAGRAPHS.length - 1)
        setParagraphIndex(safeIdx)
        setParagraph(PARAGRAPHS[safeIdx])
        setPhase('countdown')
        setCountdown(3)
        setInputValue('')
        setMyIndex(0)
        setPeerIndex(0)
        setWinner(null)
        setFinishTimeMs(null)
        setWinnerWpm(null)
        setMyTimeoutIndex(null)
        setPeerTimeoutIndex(null)
        setMistakeMessage(null)
      }
      if (msg.type === 'typingRaceProgress') {
        const idx = typeof msg.index === 'number' ? msg.index : 0
        setPeerIndex((prev) => Math.max(prev, idx))
      }
      if (msg.type === 'typingRaceFinish') {
        const timeMs = msg.timeMs ?? 0
        const wpm = msg.wpm ?? 0
        setWinner('peer')
        setFinishTimeMs(timeMs)
        setWinnerWpm(wpm)
        setPhase('finished')
        if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
      }
      if (msg.type === 'typingRaceTimeout') {
        const peerIdx = typeof msg.index === 'number' ? msg.index : 0
        setPeerTimeoutIndex(peerIdx)
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler])

  // Clear mistake alert when leaving racing phase
  useEffect(() => {
    if (phase !== 'racing') {
      if (mistakeClearRef.current) {
        clearTimeout(mistakeClearRef.current)
        mistakeClearRef.current = null
      }
      setMistakeMessage(null)
    }
  }, [phase])

  // Countdown 3, 2, 1, Go
  useEffect(() => {
    if (phase !== 'countdown' || countdown === null) return
    if (countdown === 0) {
      setPhase('racing')
      setCountdown(null)
      const now = Date.now()
      setStartTime(now)
      startTimeRef.current = now
      return
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

  // Keep cursor in typing input when race starts (focus after textarea is mounted)
  useEffect(() => {
    if (phase !== 'racing' || !paragraph) return
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => cancelAnimationFrame(id)
  }, [phase, paragraph])

  // Throttled progress broadcast
  const sendProgress = useCallback(
    (index) => {
      if (progressThrottleRef.current) return
      progressThrottleRef.current = true
      sendGameMessage({ type: 'typingRaceProgress', index })
      setTimeout(() => {
        progressThrottleRef.current = false
      }, 80)
    },
    [sendGameMessage]
  )

  const handleInputChange = (e) => {
    if (phase !== 'racing') return
    const value = e.target.value
    setInputValue(value)
    const target = paragraphRef.current
    let correct = 0
    for (let i = 0; i < value.length && i < target.length; i++) {
      if (value[i] === target[i]) correct++
      else break
    }
    setMyIndex(correct)
    sendProgress(correct)

    // Mistake alert: user typed a wrong character
    if (mistakeClearRef.current) {
      clearTimeout(mistakeClearRef.current)
      mistakeClearRef.current = null
    }
    if (value.length > correct) {
      if (mistakeAlertEnabled) {
        const expected = target[correct] || ' (end of text)'
        setMistakeMessage(`Wrong character! Expected "${expected === ' ' ? 'space' : expected}".`)
        mistakeClearRef.current = setTimeout(() => {
          setMistakeMessage(null)
          mistakeClearRef.current = null
        }, 2500)
      }
    } else {
      setMistakeMessage(null)
    }

    if (correct >= target.length) {
      const timeMs = Date.now() - startTimeRef.current
      const wpm = calcWPM(target.length, timeMs)
      setWinner('me')
      setFinishTimeMs(timeMs)
      setWinnerWpm(wpm)
      setPhase('finished')
      sendGameMessage({ type: 'typingRaceFinish', timeMs, wpm })
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }
  }

  // When both timeout indices are set, determine winner (only while still racing)
  useEffect(() => {
    if (phase !== 'racing') return
    if (myTimeoutIndex == null || peerTimeoutIndex == null) return
    if (myTimeoutIndex > peerTimeoutIndex) setWinner('timeout_me')
    else if (peerTimeoutIndex > myTimeoutIndex) setWinner('timeout_peer')
    else setWinner('tie')
    setPhase('finished')
  }, [phase, myTimeoutIndex, peerTimeoutIndex])

  // Time limit reached: send our index
  const myIndexRef = useRef(myIndex)
  myIndexRef.current = myIndex
  useEffect(() => {
    if (phase !== 'racing' || !startTime) return
    const limitMs = timeLimitSec * 1000
    const t = setTimeout(() => {
      const elapsed = Date.now() - startTime
      if (elapsed < limitMs) return
      const myFinal = myIndexRef.current
      sendGameMessage({ type: 'typingRaceTimeout', index: myFinal })
      setMyTimeoutIndex(myFinal)
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current)
    }, limitMs - (Date.now() - startTime) + 50)
    return () => clearTimeout(t)
  }, [phase, startTime, timeLimitSec, sendGameMessage])

  const handleStartRace = () => {
    const idx = Math.floor(Math.random() * PARAGRAPHS.length)
    setParagraphIndex(idx)
    setParagraph(PARAGRAPHS[idx])
    setPhase('countdown')
    setCountdown(3)
    setMyIndex(0)
    setPeerIndex(0)
    sendGameMessage({ type: 'typingRaceStart', paragraphIndex: idx, timeLimit: timeLimitSec })
  }

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const formatMs = (ms) => {
    const s = Math.floor(ms / 1000)
    const m = Math.floor(s / 60)
    const sec = s % 60
    if (m > 0) return `${m}:${sec.toString().padStart(2, '0')}`
    return `${s}.${Math.floor((ms % 1000) / 100)}s`
  }

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Typing Race</h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors"
            title="Cancel and notify other player"
          >
            Stop Game
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors"
              title="Close game"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Time limit badge */}
      <div className="flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 mb-2">
        <span className="text-gray-400 text-xs">Time limit: {timeLimitSec}s</span>
        {phase === 'racing' && (
          <span className="text-white font-mono text-sm">
            {formatMs(elapsedMs)} / {timeLimitSec}s
          </span>
        )}
      </div>

      {/* Live comparison: You vs Peer with cursors */}
      <div className="rounded-lg bg-white/10 px-3 py-2 mb-2">
        <div className="flex justify-between text-xs mb-1">
          <span className={isLeading ? 'text-[#667eea] font-semibold' : 'text-gray-400'}>
            {myName || 'You'} {isLeading && '↑'}
          </span>
          <span className={!isLeading && peerIndex > 0 ? 'text-[#f5576c] font-semibold' : 'text-gray-400'}>
            {peerName || 'Opponent'} {!isLeading && peerIndex > 0 && '↑'}
          </span>
        </div>
        <div className="h-2 bg-gray-700 rounded-full overflow-hidden flex">
          <div
            className="h-full bg-[#667eea] transition-all duration-150 rounded-l-full"
            style={{ width: `${myProgress}%` }}
          />
          <div
            className="h-full bg-[#f5576c] transition-all duration-150 rounded-r-full"
            style={{ width: `${Math.max(0, peerProgress - myProgress)}%` }}
          />
        </div>
        <div className="flex justify-between text-[10px] text-gray-500 mt-0.5">
          <span>{myIndex} chars</span>
          <span>{peerIndex} chars</span>
        </div>
      </div>

      {/* Stats when racing: time + both users' live WPM */}
      {phase === 'racing' && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mb-2">
          <span className="text-gray-300">Time: <span className="font-mono text-white">{formatMs(elapsedMs)}</span></span>
          <span className="text-gray-300">{myName || 'You'}: <span className="font-mono text-[#667eea]">{myWpm}</span> WPM</span>
          <span className="text-gray-300">{peerName || 'Opponent'}: <span className="font-mono text-[#f5576c]">{peerWpm}</span> WPM</span>
        </div>
      )}

      {phase === 'lobby' && (
        <div className="flex flex-col gap-2">
          <p className="text-gray-400 text-sm">First to type the full paragraph wins. Select time, then start.</p>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={mistakeAlertEnabled}
              onChange={(e) => setMistakeAlertEnabled(e.target.checked)}
              className="rounded border-gray-500 bg-gray-700 text-amber-500 focus:ring-amber-500"
            />
            <span className="text-gray-300 text-sm">Show alert when I type a wrong character</span>
          </label>
          {initiator && (
            <button
              type="button"
              onClick={handleStartRace}
              className="py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
            >
              Start race ({timeLimitSec}s)
            </button>
          )}
          {!initiator && (
            <p className="text-gray-500 text-xs">Waiting for {peerName || 'partner'} to start the race...</p>
          )}
        </div>
      )}

      {phase === 'countdown' && (
        <div className="flex flex-col items-center justify-center py-4">
          <p className="text-4xl font-bold text-white tabular-nums">{countdown || 'Go!'}</p>
          <p className="text-gray-400 text-sm mt-1">Get ready to type</p>
        </div>
      )}

      {phase === 'racing' && paragraph && (
        <div className="flex-1 flex flex-col min-h-0">
          <p className="text-gray-400 text-xs mb-1">Type the paragraph below. Both cursors show live progress.</p>
          {mistakeMessage && (
            <div className="mb-2 px-3 py-2 rounded-lg bg-amber-500/20 border border-amber-500/50 text-amber-200 text-sm flex items-center gap-2 animate-pulse">
              <span className="font-medium">⚠</span>
              <span>{mistakeMessage}</span>
            </div>
          )}
          <div className="relative rounded-lg bg-gray-900 border border-gray-600 p-3 min-h-[120px]">
            {/* Paragraph with two cursors: yours and peer's */}
            <div className="relative text-gray-300 text-sm leading-relaxed select-none">
              <span className="text-green-400">{paragraph.slice(0, myIndex)}</span>
              <span className="inline-block w-0.5 h-4 bg-[#667eea] align-middle animate-pulse" title="Your cursor" />
              <span className="text-gray-500">{paragraph.slice(myIndex)}</span>
            </div>
            {/* Peer cursor as overlay indicator */}
            {peerIndex <= paragraph.length && peerIndex !== myIndex && (
              <div
                className="absolute top-3 left-3 text-sm leading-relaxed pointer-events-none"
                style={{ visibility: peerIndex > 0 ? 'visible' : 'hidden' }}
              >
                <span className="text-transparent">{paragraph.slice(0, peerIndex)}</span>
                <span className="inline-block w-0.5 h-4 bg-[#f5576c] align-middle" title={`${peerName || 'Opponent'}'s cursor`} />
              </div>
            )}
          </div>
          <textarea
            ref={inputRef}
            value={inputValue}
            onChange={handleInputChange}
            onKeyDown={(e) => e.stopPropagation()}
            className="mt-2 w-full h-20 p-2 rounded-lg bg-gray-800 border border-gray-600 text-white text-sm font-mono resize-none focus:outline-none focus:ring-2 focus:ring-[#667eea] opacity-90"
            placeholder="Type the paragraph above here..."
            spellCheck={false}
            autoComplete="off"
          />
        </div>
      )}

      {phase === 'finished' && (
        <div className="rounded-lg bg-white/10 p-3 space-y-2">
          <h3 className="text-white font-bold text-sm">Race over</h3>
          {winner === 'me' && (
            <p className="text-[#667eea] font-semibold">You won!</p>
          )}
          {winner === 'peer' && (
            <p className="text-[#f5576c] font-semibold">{peerName || 'Opponent'} won!</p>
          )}
          {(winner === 'timeout_me' || winner === 'timeout_peer') && (
            <p className="text-gray-300">
              Time's up. {winner === 'timeout_me' ? 'You' : peerName || 'Opponent'} had more characters.
            </p>
          )}
          {winner === 'tie' && <p className="text-gray-300">Time's up. It's a tie!</p>}
          {(finishTimeMs != null || winnerWpm != null) && (
            <p className="text-gray-400 text-xs">
              Time: {finishTimeMs != null ? formatMs(finishTimeMs) : '—'} · WPM: {winnerWpm ?? '—'}
            </p>
          )}
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
          >
            Close
          </button>
        </div>
      )}
    </div>
  )
}
