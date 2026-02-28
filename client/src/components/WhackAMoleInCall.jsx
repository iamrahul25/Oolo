import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

// Mole visible time: level 1 = long (1200ms), level 10 = short (500ms); speed increases with level
function getMoleVisibleMs(difficultyLevel) {
  const minMs = 500
  const maxMs = 1200
  return Math.round(maxMs - ((difficultyLevel - 1) / 9) * (maxMs - minMs))
}

// Level 1 = 1 mole at a time, level 10 = up to 5 moles (capped by grid)
function getMaxMolesAtOnce(difficultyLevel, totalHoles) {
  const maxMoles = 1 + Math.floor((difficultyLevel / 10) * 4) // 1..5
  return Math.min(totalHoles, Math.max(1, maxMoles))
}

// Random spawn: level 1 = slow (900ms between spawns), level 10 = fast (350ms); scales with difficulty
function getSpawnIntervalMs(difficultyLevel) {
  const minMs = 350
  const maxMs = 900
  return Math.round(maxMs - ((difficultyLevel - 1) / 9) * (maxMs - minMs))
}

export default function WhackAMoleInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  durationSec,
  gridSize = 5,
  difficultyLevel = 6,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const totalHoles = gridSize * gridSize
  const moleVisibleMs = getMoleVisibleMs(difficultyLevel)
  const maxMolesAtOnce = getMaxMolesAtOnce(difficultyLevel, totalHoles)
  const spawnIntervalMs = getSpawnIntervalMs(difficultyLevel)

  const [phase, setPhase] = useState('lobby') // lobby | countdown | playing | finished | endedByMe | endedByPeer
  const [countdown, setCountdown] = useState(null) // 3, 2, 1, null
  const [myScore, setMyScore] = useState(0)
  const [peerScore, setPeerScore] = useState(0)
  const [timeLeft, setTimeLeft] = useState(durationSec)
  const [moleIndices, setMoleIndices] = useState([]) // array of indices where mole is visible
  const [hitIndex, setHitIndex] = useState(null) // brief highlight on whack

  const startTimeRef = useRef(null)
  const timerRef = useRef(null)
  const moleIntervalRef = useRef(null)
  const moleTimeoutsRef = useRef([]) // for random mode: timeouts that hide individual moles
  const gameEndedRef = useRef(false)

  // Elapsed / time left during game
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
        if (moleIntervalRef.current) clearInterval(moleIntervalRef.current)
        moleIntervalRef.current = null
        moleTimeoutsRef.current.forEach((t) => clearTimeout(t))
        moleTimeoutsRef.current = []
        setPhase('finished')
        setMoleIndices([])
      }
    }
    timerRef.current = setInterval(tick, 100)
    return () => {
      if (timerRef.current) clearInterval(timerRef.current)
    }
  }, [phase, durationSec])

  // Mole appear/hide: random timing (staggered spawns, scales with difficulty level)
  useEffect(() => {
    if (phase !== 'playing' || gameEndedRef.current) return

    const trySpawn = () => {
      if (gameEndedRef.current) return
      setMoleIndices((prev) => {
        if (prev.length >= maxMolesAtOnce) return prev
        const taken = new Set(prev)
        const empty = []
        for (let i = 0; i < totalHoles; i++) if (!taken.has(i)) empty.push(i)
        if (empty.length === 0) return prev
        const idx = empty[Math.floor(Math.random() * empty.length)]
        const hideTimer = setTimeout(() => {
          setMoleIndices((p) => p.filter((i) => i !== idx))
          moleTimeoutsRef.current = moleTimeoutsRef.current.filter((t) => t !== hideTimer)
        }, moleVisibleMs)
        moleTimeoutsRef.current.push(hideTimer)
        return [...prev, idx]
      })
    }
    trySpawn()
    moleIntervalRef.current = setInterval(trySpawn, spawnIntervalMs)
    return () => {
      if (moleIntervalRef.current) clearInterval(moleIntervalRef.current)
      moleTimeoutsRef.current.forEach((t) => clearTimeout(t))
      moleTimeoutsRef.current = []
    }
  }, [phase, totalHoles, maxMolesAtOnce, moleVisibleMs, spawnIntervalMs])

  // Message handler
  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'whackAMoleStart') {
        const dur = [30, 60, 120].includes(msg.duration) ? msg.duration : 60
        setPhase('countdown')
        setCountdown(3)
        setMyScore(0)
        setPeerScore(0)
        setTimeLeft(dur)
        gameEndedRef.current = false
        setMoleIndices([])
      }
      if (msg.type === 'whackAMoleWhack') {
        setPeerScore((prev) => prev + 1)
      }
      if (msg.type === 'whackAMoleEndGame') {
        gameEndedRef.current = true
        if (timerRef.current) clearInterval(timerRef.current)
        timerRef.current = null
        if (moleIntervalRef.current) clearInterval(moleIntervalRef.current)
        moleIntervalRef.current = null
        moleTimeoutsRef.current.forEach((t) => clearTimeout(t))
        moleTimeoutsRef.current = []
        setMoleIndices([])
        setPhase('endedByPeer')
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

  const handleWhack = useCallback(
    (index) => {
      if (phase !== 'playing' || gameEndedRef.current || !moleIndices.includes(index)) return
      setMyScore((prev) => prev + 1)
      setMoleIndices((prev) => prev.filter((i) => i !== index))
      setHitIndex(index)
      sendGameMessage({ type: 'whackAMoleWhack' })
      setTimeout(() => setHitIndex(null), 200)
    },
    [phase, moleIndices, sendGameMessage]
  )

  const handleStartGame = () => {
    setPhase('countdown')
    setCountdown(3)
    setMyScore(0)
    setPeerScore(0)
    setTimeLeft(durationSec)
    gameEndedRef.current = false
    setMoleIndices([])
    sendGameMessage({
      type: 'whackAMoleStart',
      duration: durationSec,
      gridSize,
      difficultyLevel,
    })
  }

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const handleEndGame = () => {
    gameEndedRef.current = true
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
    if (moleIntervalRef.current) clearInterval(moleIntervalRef.current)
    moleIntervalRef.current = null
    moleTimeoutsRef.current.forEach((t) => clearTimeout(t))
    moleTimeoutsRef.current = []
    setMoleIndices([])
    sendGameMessage({ type: 'whackAMoleEndGame' })
    setPhase('endedByMe')
  }

  const winner =
    phase === 'finished'
      ? myScore > peerScore
        ? 'me'
        : peerScore > myScore
          ? 'peer'
          : 'tie'
      : null

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Whack-a-Mole</h2>
        <div className="flex items-center gap-1">
          {(phase === 'lobby' || phase === 'countdown' || phase === 'playing') && (
            <button
              type="button"
              onClick={handleEndGame}
              className="py-1.5 px-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-medium transition-colors"
              title="End game for both players"
            >
              End game
            </button>
          )}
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

      {/* Real-time stats: You vs Peer */}
      <div
        className={`flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 ${embedded ? 'mb-2' : 'mb-3'}`}
      >
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{myName || 'You'}</p>
          <p className={`text-[#667eea] font-mono font-bold ${embedded ? 'text-sm' : 'text-base'}`}>{myScore}</p>
        </div>
        <div className="text-center">
          <p className="text-[0.6rem] uppercase text-gray-400">Moles</p>
          {phase === 'playing' && (
            <p className="text-white font-mono text-xs">{timeLeft}s</p>
          )}
        </div>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className={`text-[#f5576c] font-mono font-bold ${embedded ? 'text-sm' : 'text-base'}`}>{peerScore}</p>
        </div>
      </div>

      {phase === 'lobby' && (
        <div className="flex flex-col gap-2">
          <p className="text-gray-400 text-sm">
            Grid {gridSize}×{gridSize} · Level {difficultyLevel} (speed & moles increase with level). Whack as many as you can in {durationSec}s.
          </p>
          {initiator && (
            <button
              type="button"
              onClick={handleStartGame}
              className="py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
            >
              Start game ({durationSec}s)
            </button>
          )}
          {!initiator && (
            <p className="text-gray-500 text-xs">Waiting for {peerName || 'partner'} to start...</p>
          )}
        </div>
      )}

      {phase === 'countdown' && (
        <div className="flex flex-col items-center justify-center py-6">
          <p className="text-4xl font-bold text-white tabular-nums">{countdown || 'Go!'}</p>
          <p className="text-gray-400 text-sm mt-1">Get ready to whack</p>
        </div>
      )}

      {phase === 'playing' && (
        <div className="flex-1 flex flex-col items-center min-h-0 overflow-hidden">
          <div className="w-full max-w-[280px] aspect-square min-w-0 shrink-0">
            <div
              className="grid gap-1 md:gap-2 w-full h-full"
              style={{
                gridTemplateColumns: `repeat(${gridSize}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${gridSize}, minmax(0, 1fr))`,
              }}
            >
              {Array.from({ length: totalHoles }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleWhack(i)}
                  className={`min-w-0 min-h-0 rounded-lg border-2 flex items-center justify-center transition-all select-none overflow-hidden ${
                    hitIndex === i
                      ? 'bg-green-600 border-green-400 scale-95'
                      : moleIndices.includes(i)
                        ? 'bg-amber-700/90 border-amber-500 shadow-lg shadow-amber-900/50 hover:scale-105 active:scale-95'
                        : 'bg-gray-700 border-gray-600 hover:bg-gray-600'
                  }`}
                >
                  {moleIndices.includes(i) && (
                    <span className="text-lg md:text-xl shrink-0" role="img" aria-label="mole">
                      🐹
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {phase === 'finished' && (
        <div className="rounded-lg bg-white/10 p-3 space-y-2">
          <h3 className="text-white font-bold text-sm">Time&apos;s up!</h3>
          <p className="text-gray-300 text-sm">
            {myName || 'You'} {myScore} – {peerScore} {peerName || 'Opponent'}
          </p>
          {winner === 'me' && <p className="text-[#667eea] font-semibold">You win!</p>}
          {winner === 'peer' && (
            <p className="text-[#f5576c] font-semibold">{peerName || 'Opponent'} wins!</p>
          )}
          {winner === 'tie' && <p className="text-gray-400">It&apos;s a tie!</p>}
          <button
            type="button"
            onClick={handleClose}
            className="w-full py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
          >
            Close
          </button>
        </div>
      )}

      {(phase === 'endedByMe' || phase === 'endedByPeer') && (
        <div className="rounded-lg bg-white/10 p-3 space-y-2">
          <h3 className="text-white font-bold text-sm">
            {phase === 'endedByMe' ? 'You ended the game' : `${peerName || 'Partner'} ended the game`}
          </h3>
          <p className="text-gray-300 text-sm">
            Final score: {myName || 'You'} {myScore} – {peerScore} {peerName || 'Opponent'}
          </p>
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
