import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

/* ─── tap sound via Web Audio ─── */
function playTapSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    gain.gain.value = 0.06
    osc.frequency.value = 520
    osc.type = 'sine'
    gain.gain.setValueAtTime(0.06, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.06)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + 0.06)
  } catch { /* audio not available */ }
}

const TAP_RACE_DURATIONS = [
  { label: '15s', value: 15 },
  { label: '30s', value: 30 },
  { label: '1 min', value: 60 },
  { label: '2 min', value: 120 },
]

export default function TapRaceInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  durationSec,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const [phase, setPhase] = useState('lobby') // lobby | countdown | playing | finished
  const [countdown, setCountdown] = useState(null)
  const [myTaps, setMyTaps] = useState(0)
  const [peerTaps, setPeerTaps] = useState(0)
  const [timeLeft, setTimeLeft] = useState(durationSec)
  const [ripples, setRipples] = useState([])
  const [peerFinalScore, setPeerFinalScore] = useState(null)

  const startTimeRef = useRef(null)
  const timerRef = useRef(null)
  const gameEndedRef = useRef(false)
  const tapAreaRef = useRef(null)
  const myTapsRef = useRef(0)
  myTapsRef.current = myTaps

  // Timer during playing
  useEffect(() => {
    if (phase !== 'playing' || !startTimeRef.current) return
    const tick = () => {
      if (gameEndedRef.current) return
      const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000)
      const left = Math.max(0, durationSec - elapsed)
      setTimeLeft(left)
      if (left <= 0) {
        gameEndedRef.current = true
        if (timerRef.current) clearInterval(timerRef.current)
        sendGameMessage({ type: 'tapRaceFinish', score: myTapsRef.current })
        setPhase('finished')
      }
    }
    timerRef.current = setInterval(tick, 100)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [phase, durationSec, sendGameMessage])

  // Message handler
  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'tapRaceStart') {
        const dur = [15, 30, 60, 120].includes(msg.duration) ? msg.duration : 30
        setPhase('countdown')
        setCountdown(3)
        setMyTaps(0)
        setPeerTaps(0)
        setPeerFinalScore(null)
        setTimeLeft(dur)
        gameEndedRef.current = false
      }
      if (msg.type === 'tapRaceTap') {
        setPeerTaps((prev) => prev + 1)
      }
      if (msg.type === 'tapRaceFinish') {
        const score = typeof msg.score === 'number' ? msg.score : 0
        setPeerFinalScore(score)
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler])

  // Countdown 3, 2, 1, Go
  useEffect(() => {
    if (phase !== 'countdown' || countdown === null) return
    if (countdown === 0) {
      setPhase('playing')
      setCountdown(null)
      startTimeRef.current = Date.now()
      gameEndedRef.current = false
      return
    }
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000)
    return () => clearTimeout(t)
  }, [phase, countdown])

  const addRipple = useCallback((clientX, clientY) => {
    const rect = tapAreaRef.current?.getBoundingClientRect()
    if (!rect) return
    const x = clientX - rect.left
    const y = clientY - rect.top
    const id = Date.now() + Math.random()
    setRipples((prev) => [...prev.slice(-8), { id, x, y }])
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id))
    }, 700)
  }, [])

  const handleTap = useCallback(
    (e) => {
      if (phase !== 'playing' || gameEndedRef.current) return
      e.preventDefault()
      setMyTaps((prev) => prev + 1)
      sendGameMessage({ type: 'tapRaceTap' })
      playTapSound()
      addRipple(e.clientX, e.clientY)
    },
    [phase, sendGameMessage, addRipple]
  )

  const handleStartGame = () => {
    setPhase('countdown')
    setCountdown(3)
    setMyTaps(0)
    setPeerTaps(0)
    setPeerFinalScore(null)
    setTimeLeft(durationSec)
    gameEndedRef.current = false
    sendGameMessage({ type: 'tapRaceStart', duration: durationSec })
  }

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const displayPeerScore = phase === 'finished' && peerFinalScore !== null ? peerFinalScore : peerTaps
  const winner =
    phase === 'finished'
      ? myTaps > displayPeerScore
        ? 'me'
        : displayPeerScore > myTaps
          ? 'peer'
          : 'tie'
      : null

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-4'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  const formatDuration = (sec) => TAP_RACE_DURATIONS.find((d) => d.value === sec)?.label || `${sec}s`

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Tap Race</h2>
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

      {/* Stats: You vs Opponent */}
      <div className="flex justify-between items-center rounded-xl bg-gradient-to-r from-slate-800/80 to-slate-700/80 px-3 py-2.5 mb-3 border border-white/5 shadow-lg">
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.65rem] uppercase tracking-wider text-gray-400 truncate">{myName || 'You'}</p>
          <p className="text-emerald-400 font-mono font-bold text-lg md:text-xl tabular-nums">{myTaps}</p>
        </div>
        <div className="text-center px-2 flex-shrink-0">
          <p className="text-[0.6rem] uppercase text-gray-500">vs</p>
          {phase === 'playing' && (
            <p className="text-white font-mono text-xs font-medium">{timeLeft}s</p>
          )}
        </div>
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.65rem] uppercase tracking-wider text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className="text-rose-400 font-mono font-bold text-lg md:text-xl tabular-nums">{displayPeerScore}</p>
        </div>
      </div>

      {phase === 'lobby' && (
        <div className="flex flex-col gap-3">
          <p className="text-gray-400 text-sm">
            Tap the area as fast as you can. Most taps in <strong className="text-white">{formatDuration(durationSec)}</strong> wins.
          </p>
          {initiator && (
            <button
              type="button"
              onClick={handleStartGame}
              className="py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-white font-semibold hover:from-emerald-600 hover:to-teal-600 shadow-lg shadow-emerald-900/30 transition-all active:scale-[0.98]"
            >
              Start game ({formatDuration(durationSec)})
            </button>
          )}
          {!initiator && (
            <p className="text-gray-500 text-sm">Waiting for {peerName || 'partner'} to start…</p>
          )}
        </div>
      )}

      {phase === 'countdown' && (
        <div className="flex-1 flex flex-col items-center justify-center py-8">
          <p className="text-5xl md:text-6xl font-black text-white tabular-nums drop-shadow-lg">
            {countdown || 'Go!'}
          </p>
          <p className="text-gray-400 text-sm mt-2">Get ready to tap</p>
        </div>
      )}

      {phase === 'playing' && (
        <div className="flex-1 flex flex-col min-h-0 rounded-2xl overflow-hidden border-2 border-white/10 shadow-2xl bg-gradient-to-b from-slate-800/90 to-slate-900/90">
          <button
            ref={tapAreaRef}
            type="button"
            onClick={handleTap}
            className="flex-1 w-full min-h-[200px] md:min-h-[280px] relative overflow-hidden touch-none select-none focus:outline-none focus:ring-2 focus:ring-emerald-400/50 focus:ring-offset-2 focus:ring-offset-gray-900 active:bg-slate-800/50 transition-colors"
            style={{ touchAction: 'manipulation' }}
          >
            {/* Ripples */}
            {ripples.map(({ id, x, y }) => (
              <span
                key={id}
                className="tap-race-ripple absolute rounded-full bg-white/40 pointer-events-none"
                style={{
                  left: x,
                  top: y,
                  width: 20,
                  height: 20,
                  marginLeft: -10,
                  marginTop: -10,
                  animation: 'tapRaceRipple 0.7s ease-out forwards',
                }}
              />
            ))}
            <span className="absolute inset-0 flex items-center justify-center text-gray-500/60 text-sm md:text-base pointer-events-none">
              Tap here
            </span>
          </button>
        </div>
      )}

      {phase === 'finished' && (
        <div className="rounded-xl bg-white/5 border border-white/10 p-4 space-y-3">
          <h3 className="text-white font-bold text-lg">Time&apos;s up!</h3>
          <div className="flex justify-between items-center text-gray-300 text-sm">
            <span>{myName || 'You'}: <strong className="text-emerald-400">{myTaps}</strong> taps</span>
            <span>{peerName || 'Opponent'}: <strong className="text-rose-400">{displayPeerScore}</strong> taps</span>
          </div>
          <p className="text-center font-semibold">
            {winner === 'me' && <span className="text-emerald-400">You win!</span>}
            {winner === 'peer' && <span className="text-rose-400">{peerName || 'Opponent'} wins!</span>}
            {winner === 'tie' && <span className="text-gray-400">It&apos;s a tie!</span>}
          </p>
          <p className="text-center text-gray-400 text-sm">Final score: {myTaps} – {displayPeerScore}</p>
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-2.5 rounded-xl bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors"
          >
            Close
          </button>
        </div>
      )}

      <style>{`
        @keyframes tapRaceRipple {
          0% {
            transform: scale(1);
            opacity: 0.8;
          }
          100% {
            transform: scale(15);
            opacity: 0;
          }
        }
      `}</style>
    </div>
  )
}
