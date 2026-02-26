import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

// Words for the drawer (single word, no spaces)
const WORD_LIST = [
  'apple', 'ball', 'boat', 'book', 'car', 'cat', 'dog', 'fish', 'house', 'sun',
  'tree', 'bird', 'star', 'moon', 'hand', 'foot', 'face', 'heart', 'cloud', 'rain',
  'snow', 'fire', 'key', 'door', 'cake', 'hat', 'shoe', 'bell', 'ring', 'king',
  'queen', 'lion', 'bear', 'frog', 'duck', 'horse', 'mouse', 'snake', 'bee', 'ant',
  'pen', 'cup', 'box', 'bag', 'bed', 'chair', 'table', 'lamp', 'phone', 'clock',
  'flower', 'leaf', 'grass', 'water', 'milk', 'bread', 'egg', 'cheese', 'pizza',
  'banana', 'grape', 'orange', 'lemon', 'carrot', 'tomato', 'umbrella', 'glasses',
  'brush', 'hammer', 'scissors', 'rope', 'balloon', 'kite', 'drum', 'guitar',
  'camera', 'computer', 'rocket', 'castle', 'bridge', 'mountain', 'river', 'ocean',
]

const BASE_SCORE = 100
const POINTS_PER_SECOND = 1 // Deduct 1 point per second taken

function pickRandomWord() {
  return WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)]
}

export default function ScribbleInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  roundsTotal,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [roundCurrent, setRoundCurrent] = useState(1)
  const [scores, setScores] = useState({ me: 0, opponent: 0 })
  const [status, setStatus] = useState('waiting') // waiting | drawing | guessing | roundOver | matchOver
  const [wordLength, setWordLength] = useState(0)
  const [currentWord, setCurrentWord] = useState('')
  const [guessInput, setGuessInput] = useState('')
  const [roundStartTime, setRoundStartTime] = useState(null)
  const [lastRoundScore, setLastRoundScore] = useState(null)
  const strokesRef = useRef([])
  const isDrawingRef = useRef(false)
  const currentPathRef = useRef([])
  const roundCurrentRef = useRef(1)
  const currentWordRef = useRef('')
  const roundStartTimeRef = useRef(null)
  roundCurrentRef.current = roundCurrent
  currentWordRef.current = currentWord
  roundStartTimeRef.current = roundStartTime

  const isDrawer = initiator ? (roundCurrent % 2 === 1) : (roundCurrent % 2 === 0)

  const getCanvasSize = useCallback(() => {
    if (!containerRef.current) return { w: 280, h: 180 }
    const rect = containerRef.current.getBoundingClientRect()
    return { w: Math.min(rect.width, 320), h: Math.min(rect.height, 200) }
  }, [])

  const clearCanvas = useCallback((ctx) => {
    if (!ctx) return
    const { w, h } = getCanvasSize()
    ctx.fillStyle = '#1f2937'
    ctx.fillRect(0, 0, w, h)
  }, [getCanvasSize])

  const redrawCanvas = useCallback((ctx, strokes) => {
    if (!ctx) return
    clearCanvas(ctx)
    const { w, h } = getCanvasSize()
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    strokes.forEach((path) => {
      if (path.length < 2) return
      ctx.beginPath()
      ctx.moveTo(path[0].x * w, path[0].y * h)
      for (let i = 1; i < path.length; i++) {
        ctx.lineTo(path[i].x * w, path[i].y * h)
      }
      ctx.stroke()
    })
  }, [clearCanvas, getCanvasSize])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    redrawCanvas(ctx, strokesRef.current)
  }, [redrawCanvas, status])

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'scribbleRoundStart') {
        const { round, wordLength: len } = msg
        if (typeof round !== 'number' || round < 1 || round > roundsTotal) return
        if (round < roundCurrentRef.current) return
        setRoundCurrent(round)
        setWordLength(len)
        setStatus((initiator ? (round % 2 === 1) : (round % 2 === 0)) ? 'drawing' : 'guessing')
        setRoundStartTime(Date.now())
        roundStartTimeRef.current = Date.now()
        strokesRef.current = []
        setGuessInput('')
        setLastRoundScore(null)
      }
      if (msg.type === 'scribbleStroke') {
        const { points } = msg
        if (Array.isArray(points) && points.length > 0) {
          strokesRef.current = [...strokesRef.current, points]
          const canvas = canvasRef.current
          if (canvas) {
            const ctx = canvas.getContext('2d')
            redrawCanvas(ctx, strokesRef.current)
          }
        }
      }
      if (msg.type === 'scribbleClear') {
        strokesRef.current = []
        const canvas = canvasRef.current
        if (canvas) {
          const ctx = canvas.getContext('2d')
          clearCanvas(ctx)
        }
      }
      if (msg.type === 'scribbleGuess') {
        const drawerThisRound = initiator ? (roundCurrentRef.current % 2 === 1) : (roundCurrentRef.current % 2 === 0)
        if (!drawerThisRound) return
        const guess = (msg.guess || '').trim().toLowerCase()
        const word = currentWordRef.current
        if (guess !== word) return
        const start = roundStartTimeRef.current
        const elapsed = start ? (Date.now() - start) / 1000 : 0
        const score = Math.max(0, Math.floor(BASE_SCORE - POINTS_PER_SECOND * elapsed))
        setLastRoundScore(score)
        setScores((s) => {
          const next = { ...s }
          if (initiator) next.me += score
          else next.opponent += score
          return next
        })
        setStatus('roundOver')
        sendGameMessage({ type: 'scribbleCorrect', score, round: roundCurrentRef.current })
      }
      if (msg.type === 'scribbleCorrect') {
        const { score, round } = msg
        if (round !== roundCurrentRef.current) return
        setLastRoundScore(score)
        setScores((s) => {
          const next = { ...s }
          if (initiator) next.opponent += score
          else next.me += score
          return next
        })
        setStatus('roundOver')
      }
      if (msg.type === 'scribbleNextRound') {
        const nextRound = msg.round
        if (typeof nextRound !== 'number' || nextRound <= roundCurrentRef.current) return
        setRoundCurrent(nextRound)
        setLastRoundScore(null)
        if (nextRound > roundsTotal) {
          setStatus('matchOver')
          return
        }
        if (initiator ? (nextRound % 2 === 1) : (nextRound % 2 === 0)) {
          const word = pickRandomWord()
          const now = Date.now()
          setCurrentWord(word)
          setWordLength(word.length)
          setStatus('drawing')
          setRoundStartTime(now)
          roundStartTimeRef.current = now
          strokesRef.current = []
          sendGameMessage({ type: 'scribbleRoundStart', round: nextRound, wordLength: word.length })
        } else {
          setStatus('waiting')
          setWordLength(0)
        }
      }
      if (msg.type === 'gameEnd') {
        onClose()
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [initiator, roundsTotal, sendGameMessage, registerMessageHandler, onClose, roundCurrent, redrawCanvas, clearCanvas])

  useEffect(() => {
    if (status !== 'waiting' || roundCurrent > roundsTotal) return
    if (initiator && roundCurrent === 1) {
      const word = pickRandomWord()
      const now = Date.now()
      setCurrentWord(word)
      setWordLength(word.length)
      setStatus('drawing')
      setRoundStartTime(now)
      roundStartTimeRef.current = now
      sendGameMessage({ type: 'scribbleRoundStart', round: 1, wordLength: word.length })
    }
  }, [])

  const getRelativePoint = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const { w, h } = getCanvasSize()
    const scaleX = w / rect.width
    const scaleY = h / rect.height
    const clientX = e.touches ? e.touches[0].clientX : e.clientX
    const clientY = e.touches ? e.touches[0].clientY : e.clientY
    const x = (clientX - rect.left) * scaleX / w
    const y = (clientY - rect.top) * scaleY / h
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }
  }

  const handlePointerDown = (e) => {
    if (!isDrawer || status !== 'drawing') return
    e.preventDefault()
    const p = getRelativePoint(e)
    if (p) {
      isDrawingRef.current = true
      currentPathRef.current = [p]
    }
  }

  const handlePointerMove = (e) => {
    if (!isDrawer || status !== 'drawing' || !isDrawingRef.current) return
    e.preventDefault()
    const p = getRelativePoint(e)
    if (p) currentPathRef.current.push(p)
  }

  const handlePointerUp = (e) => {
    if (!isDrawer || status !== 'drawing' || !isDrawingRef.current) return
    e.preventDefault()
    isDrawingRef.current = false
    if (currentPathRef.current.length > 0) {
      const path = [...currentPathRef.current]
      strokesRef.current = [...strokesRef.current, path]
      sendGameMessage({ type: 'scribbleStroke', points: path })
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        redrawCanvas(ctx, strokesRef.current)
      }
      currentPathRef.current = []
    }
  }

  const handleClear = () => {
    if (!isDrawer || status !== 'drawing') return
    strokesRef.current = []
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      clearCanvas(ctx)
    }
    sendGameMessage({ type: 'scribbleClear' })
  }

  const handleGuessSubmit = (e) => {
    e.preventDefault()
    const guess = guessInput.trim().toLowerCase()
    if (!guess || status !== 'guessing') return
    sendGameMessage({ type: 'scribbleGuess', guess })
    setGuessInput('')
  }

  const handleNextRound = () => {
    if (roundCurrent >= roundsTotal) {
      setStatus('matchOver')
      return
    }
    const nextRound = roundCurrent + 1
    setRoundCurrent(nextRound)
    setLastRoundScore(null)
    if (initiator ? (nextRound % 2 === 1) : (nextRound % 2 === 0)) {
      const word = pickRandomWord()
      const now = Date.now()
      setCurrentWord(word)
      setWordLength(word.length)
      setStatus('drawing')
      setRoundStartTime(now)
      roundStartTimeRef.current = now
      strokesRef.current = []
      sendGameMessage({ type: 'scribbleRoundStart', round: nextRound, wordLength: word.length })
    } else {
      setStatus('waiting')
      setWordLength(0)
      setCurrentWord('')
      sendGameMessage({ type: 'scribbleNextRound', round: nextRound })
    }
  }

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const blanks = wordLength > 0 ? Array(wordLength).fill('_').join(' ') : ''

  const { w, h } = getCanvasSize()
  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Scribble</h2>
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

      <div className={`flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{myName || 'You'}</p>
          <p className={`text-[#667eea] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.me}</p>
        </div>
        <div className="text-center">
          <p className="text-[0.6rem] uppercase text-gray-400">Round</p>
          <p className={`text-white font-mono font-bold ${embedded ? 'text-sm' : ''}`}>{roundCurrent} / {roundsTotal}</p>
        </div>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className={`text-[#f5576c] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.opponent}</p>
        </div>
      </div>

      {status === 'waiting' && (
        <p className="text-center text-gray-400 text-sm mb-2">Waiting for {peerName} to start the round...</p>
      )}

      {status === 'drawing' && (
        <p className="text-center text-gray-400 text-sm mb-2">
          <span className="text-[#667eea] font-medium">You&apos;re drawing:</span> <span className="text-white font-mono">{currentWord}</span>
        </p>
      )}

      {status === 'guessing' && (
        <p className="text-center text-gray-400 text-sm mb-2">Guess the word from the drawing!</p>
      )}

      <div ref={containerRef} className="flex-1 flex flex-col min-h-0">
        <div className="flex justify-center mb-2">
          <canvas
            ref={canvasRef}
            width={w}
            height={h}
            className="border border-white/20 rounded-lg bg-gray-800 touch-none max-w-full"
            style={{ width: '100%', maxWidth: w, aspectRatio: `${w}/${h}` }}
            onMouseDown={handlePointerDown}
            onMouseMove={handlePointerMove}
            onMouseUp={handlePointerUp}
            onMouseLeave={handlePointerUp}
            onTouchStart={handlePointerDown}
            onTouchMove={handlePointerMove}
            onTouchEnd={handlePointerUp}
          />
        </div>

        {isDrawer && status === 'drawing' && (
          <div className="flex justify-center gap-2 mb-2">
            <button
              type="button"
              onClick={handleClear}
              className="px-3 py-1.5 rounded-lg bg-gray-600 text-white text-sm font-medium hover:bg-gray-500"
            >
              Clear
            </button>
          </div>
        )}

        {status === 'guessing' && (
          <div className="mb-2">
            <p className="text-center text-white font-mono text-lg tracking-widest mb-2">{blanks}</p>
            <form onSubmit={handleGuessSubmit} className="flex gap-2">
              <input
                type="text"
                value={guessInput}
                onChange={(e) => setGuessInput(e.target.value)}
                placeholder="Type your guess..."
                className="flex-1 px-3 py-2 rounded-lg bg-gray-700 text-white placeholder-gray-400 border border-white/20 focus:outline-none focus:ring-2 focus:ring-[#e94560] text-sm"
                autoComplete="off"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
              >
                Guess
              </button>
            </form>
          </div>
        )}

        {status === 'roundOver' && (
          <div className={`text-center ${embedded ? 'mt-2' : 'mt-4'}`}>
            <p className="text-white font-semibold text-sm mb-1">
              {lastRoundScore != null ? `Correct! +${lastRoundScore} points (faster = more points)` : 'Round over'}
            </p>
            {roundCurrent < roundsTotal ? (
              <button
                type="button"
                onClick={handleNextRound}
                className="rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors px-5 py-2 text-sm"
              >
                Next round
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStatus('matchOver')}
                className="rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors px-5 py-2 text-sm"
              >
                See final score
              </button>
            )}
          </div>
        )}

        {status === 'matchOver' && (
          <div className="text-center w-full rounded-lg bg-white/10 p-3 mt-2">
            <h3 className="text-white font-bold text-sm mb-2">Match over</h3>
            <p className="text-gray-300 text-sm mb-3">
              You {scores.me} – {scores.opponent} {peerName}
            </p>
            <p className="text-white font-semibold text-sm mb-3">
              {scores.me > scores.opponent ? 'You win!' : scores.opponent > scores.me ? 'You lose' : 'Draw'}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="w-full rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors px-4 py-2 text-sm"
            >
              {embedded ? 'Done' : 'Close'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
