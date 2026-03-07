import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X, Undo2, Redo2, Eraser } from 'lucide-react'

const CANVAS_BG = '#1f2937'
const PEN_WIDTH = 2
const ERASER_WIDTH = 16

const COLOR_OPTIONS = [
  '#ffffff', '#000000', '#ef4444', '#3b82f6', '#22c55e', '#eab308',
  '#f97316', '#a855f7', '#ec4899', '#06b6d4', '#84cc16', '#78716c',
]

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
const POINTS_PER_SECOND = 1   // Deduct 1 point per second taken
const POINTS_PER_ATTEMPT = 5 // Deduct 5 points per wrong guess

function pickRandomWord() {
  return WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)]
}

// Levenshtein (edit) distance: min edits (insert, delete, substitute) to turn a into b
function editDistance(a, b) {
  const m = a.length
  const n = b.length
  const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      )
    }
  }
  return dp[m][n]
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
  const canvasWrapperRef = useRef(null)
  const canvasAspectRef = useRef(null)
  const [roundCurrent, setRoundCurrent] = useState(1)
  const [scores, setScores] = useState({ me: 0, opponent: 0 })
  const [status, setStatus] = useState('waiting') // waiting | drawing | guessing | roundOver | matchOver
  const [wordLength, setWordLength] = useState(0)
  const [currentWord, setCurrentWord] = useState('')
  const [guessInput, setGuessInput] = useState('')
  const [roundStartTime, setRoundStartTime] = useState(null)
  const [lastRoundScore, setLastRoundScore] = useState(null)
  const strokesRef = useRef([]) // each item: { points, color, eraser }
  const redoStackRef = useRef([])
  const isDrawingRef = useRef(false)
  const currentPathRef = useRef([])
  const roundCurrentRef = useRef(1)
  const currentWordRef = useRef('')
  const roundStartTimeRef = useRef(null)
  const wrongAttemptsRef = useRef(0)
  roundCurrentRef.current = roundCurrent
  currentWordRef.current = currentWord
  roundStartTimeRef.current = roundStartTime

  const [drawColor, setDrawColor] = useState('#ffffff')
  const [isEraser, setIsEraser] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [wrongMessage, setWrongMessage] = useState(null)
  const [hintMessage, setHintMessage] = useState(null) // "Close! Only 1 letter different." etc.
  const [guessAttempts, setGuessAttempts] = useState([]) // drawer sees guesser's attempts: { text, correct }
  const [wrongAttemptCount, setWrongAttemptCount] = useState(0) // guesser: my wrong guesses this round
  const [partnerWrongAttempts, setPartnerWrongAttempts] = useState(0) // drawer: partner's wrong count this round
  const [, setToolbarTick] = useState(0)
  const toolbarTickRef = useRef<() => void>(() => {})
  const setGuessAttemptsRef = useRef<((arg?: unknown) => void) | (() => void)>(() => {})
  const setWrongAttemptCountRef = useRef<((arg?: number | ((c: number) => number)) => void) | (() => void)>(() => {})
  const setPartnerWrongAttemptsRef = useRef<((arg?: number) => void) | (() => void)>(() => {})
  const guessesListRef = useRef<HTMLDivElement | null>(null)
  toolbarTickRef.current = () => setToolbarTick((t) => t + 1)
  setGuessAttemptsRef.current = setGuessAttempts
  setWrongAttemptCountRef.current = setWrongAttemptCount
  setPartnerWrongAttemptsRef.current = setPartnerWrongAttempts

  // roundsTotal = number of full rounds (each round = user1 draw+user2 guess, then user2 draw+user1 guess)
  const totalTurns = roundsTotal * 2
  const displayRound = Math.ceil(roundCurrent / 2) // 1-based "Round X of Y" for UI

  const isDrawer = initiator ? (roundCurrent % 2 === 1) : (roundCurrent % 2 === 0)

  const ASPECT_RATIO = 16 / 10 // width / height
  const [canvasSize, setCanvasSize] = useState({ w: 280, h: 175 })

  const updateCanvasSize = useCallback(() => {
    const el = canvasAspectRef.current || canvasWrapperRef.current || containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const parentW = Math.max(120, rect.width)
    const parentH = Math.max(75, rect.height)
    // Width = 100% of parent; height = width / aspect ratio (maintain 16:10)
    let width = parentW
    let height = width / ASPECT_RATIO
    if (height > parentH) {
      height = parentH
      width = height * ASPECT_RATIO
    }
    setCanvasSize((prev) => (prev.w === width && prev.h === height ? prev : { w: width, h: height }))
  }, [])

  useEffect(() => {
    updateCanvasSize()
    const el = canvasWrapperRef.current || containerRef.current
    if (!el) return
    const ro = new ResizeObserver(updateCanvasSize)
    ro.observe(el)
    return () => ro.disconnect()
  }, [updateCanvasSize])

  // Re-measure when canvas wrapper mounts (ref may not be set on first effect run)
  useEffect(() => {
    if (canvasWrapperRef.current) updateCanvasSize()
  }, [updateCanvasSize, status])

  const clearCanvas = useCallback((ctx, w, h) => {
    if (!ctx) return
    const width = w ?? canvasSize.w
    const height = h ?? canvasSize.h
    ctx.fillStyle = CANVAS_BG
    ctx.fillRect(0, 0, width, height)
  }, [canvasSize])

  const drawStrokes = useCallback((ctx, strokes, currentPath = null, currentColor = null, currentEraser = false) => {
    if (!ctx) return
    const { w, h } = canvasSize
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    strokes.forEach((stroke) => {
      const path = Array.isArray(stroke) ? stroke : stroke.points
      const color = stroke.color ?? '#ffffff'
      const eraser = stroke.eraser ?? false
      if (!path || path.length < 2) return
      ctx.strokeStyle = eraser ? CANVAS_BG : color
      ctx.lineWidth = eraser ? ERASER_WIDTH : PEN_WIDTH
      ctx.beginPath()
      ctx.moveTo(path[0].x * w, path[0].y * h)
      for (let i = 1; i < path.length; i++) {
        ctx.lineTo(path[i].x * w, path[i].y * h)
      }
      ctx.stroke()
    })
    if (currentPath && currentPath.length >= 2) {
      ctx.strokeStyle = currentEraser ? CANVAS_BG : (currentColor ?? '#ffffff')
      ctx.lineWidth = currentEraser ? ERASER_WIDTH : PEN_WIDTH
      ctx.beginPath()
      ctx.moveTo(currentPath[0].x * w, currentPath[0].y * h)
      for (let i = 1; i < currentPath.length; i++) {
        ctx.lineTo(currentPath[i].x * w, currentPath[i].y * h)
      }
      ctx.stroke()
    }
  }, [canvasSize])

  const redrawCanvas = useCallback((ctx, strokes, currentPath = null, currentColor = null, currentEraser = false) => {
    if (!ctx) return
    const { w, h } = canvasSize
    clearCanvas(ctx, w, h)
    drawStrokes(ctx, strokes, currentPath, currentColor, currentEraser)
  }, [clearCanvas, drawStrokes, canvasSize])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    redrawCanvas(ctx, strokesRef.current, null, drawColor, isEraser)
  }, [redrawCanvas, status, canvasSize, drawColor, isEraser])

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'scribbleRoundStart') {
        const { round, wordLength: len } = msg
        if (typeof round !== 'number' || round < 1 || round > totalTurns) return
        if (round < roundCurrentRef.current) return
        setRoundCurrent(round)
        setWordLength(len)
        setStatus((initiator ? (round % 2 === 1) : (round % 2 === 0)) ? 'drawing' : 'guessing')
        setRoundStartTime(Date.now())
        roundStartTimeRef.current = Date.now()
        strokesRef.current = []
        redoStackRef.current = []
        wrongAttemptsRef.current = 0
        setGuessInput('')
        setLastRoundScore(null)
        setWrongMessage(null)
        setHintMessage(null)
        setElapsedSeconds(0)
        setGuessAttempts([])
        setWrongAttemptCount(0)
        setPartnerWrongAttempts(0)
      }
      if (msg.type === 'scribbleStroke') {
        const { points, color, eraser } = msg
        if (Array.isArray(points) && points.length > 0) {
          const stroke = { points, color: color ?? '#ffffff', eraser: eraser ?? false }
          strokesRef.current = [...strokesRef.current, stroke]
          const canvas = canvasRef.current
          if (canvas) {
            const ctx = canvas.getContext('2d')
            redrawCanvas(ctx, strokesRef.current)
          }
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleUndo') {
        if (strokesRef.current.length > 0) {
          strokesRef.current = strokesRef.current.slice(0, -1)
          const canvas = canvasRef.current
          if (canvas) {
            const ctx = canvas.getContext('2d')
            redrawCanvas(ctx, strokesRef.current)
          }
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleRedo') {
        const { points, color, eraser } = msg
        if (Array.isArray(points) && points.length > 0) {
          const stroke = { points, color: color ?? '#ffffff', eraser: eraser ?? false }
          strokesRef.current = [...strokesRef.current, stroke]
          const canvas = canvasRef.current
          if (canvas) {
            const ctx = canvas.getContext('2d')
            redrawCanvas(ctx, strokesRef.current)
          }
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleClear') {
        strokesRef.current = []
        redoStackRef.current = []
        const canvas = canvasRef.current
        if (canvas) {
          const ctx = canvas.getContext('2d')
          clearCanvas(ctx, canvas.width, canvas.height)
        }
        toolbarTickRef.current()
      }
      if (msg.type === 'scribbleGuess') {
        const drawerThisRound = initiator ? (roundCurrentRef.current % 2 === 1) : (roundCurrentRef.current % 2 === 0)
        if (!drawerThisRound) return
        const guess = (msg.guess || '').trim().toLowerCase()
        const word = currentWordRef.current
        const correct = guess === word
        if (setGuessAttemptsRef.current) {
          setGuessAttemptsRef.current((prev) => [...prev, { text: guess, correct }])
        }
        if (!correct) {
          wrongAttemptsRef.current += 1
          if (setPartnerWrongAttemptsRef.current) setPartnerWrongAttemptsRef.current(wrongAttemptsRef.current)
          sendGameMessage({ type: 'scribbleWrong' })
          const distance = editDistance(guess, word)
          if (distance >= 1 && distance <= 2) {
            const hintMsg = distance === 1
              ? 'Close! Only 1 letter different.'
              : 'Close! Only 2 letters different.'
            sendGameMessage({ type: 'scribbleHint', message: hintMsg })
          }
          return
        }
        const start = roundStartTimeRef.current
        const elapsed = start ? (Date.now() - start) / 1000 : 0
        const wrongAttempts = wrongAttemptsRef.current
        const score = Math.max(0, Math.floor(BASE_SCORE - POINTS_PER_SECOND * elapsed - POINTS_PER_ATTEMPT * wrongAttempts))
        setLastRoundScore(score)
        setScores((s) => {
          const next = { ...s }
          // We're the drawer; the guesser (opponent) got the point
          next.opponent += score
          return next
        })
        setStatus('roundOver')
        sendGameMessage({ type: 'scribbleCorrect', score, round: roundCurrentRef.current })
      }
      if (msg.type === 'scribbleWrong') {
        setWrongMessage('Wrong! Try again.')
        setHintMessage(null)
        if (setWrongAttemptCountRef.current) setWrongAttemptCountRef.current((c) => c + 1)
      }
      if (msg.type === 'scribbleHint') {
        setHintMessage(msg.message || 'Close! Only 1–2 letters different.')
      }
      if (msg.type === 'scribbleCorrect') {
        const { score, round } = msg
        if (round !== roundCurrentRef.current) return
        setLastRoundScore(score)
        setScores((s) => {
          const next = { ...s }
          // We're the guesser who got it right; the point is ours
          next.me += score
          return next
        })
        setStatus('roundOver')
      }
      if (msg.type === 'scribbleNextRound') {
        const nextRound = msg.round
        if (typeof nextRound !== 'number' || nextRound <= roundCurrentRef.current) return
        setRoundCurrent(nextRound)
        setLastRoundScore(null)
        if (nextRound > totalTurns) {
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
          redoStackRef.current = []
          wrongAttemptsRef.current = 0
          setGuessAttempts([])
          setPartnerWrongAttempts(0)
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
    if (status !== 'waiting' || roundCurrent > totalTurns) return
    if (initiator && roundCurrent === 1) {
      const word = pickRandomWord()
      const now = Date.now()
      setCurrentWord(word)
      setWordLength(word.length)
      setStatus('drawing')
      setRoundStartTime(now)
      roundStartTimeRef.current = now
      wrongAttemptsRef.current = 0
      setGuessAttempts([])
      setPartnerWrongAttempts(0)
      sendGameMessage({ type: 'scribbleRoundStart', round: 1, wordLength: word.length })
    }
  }, [])

  // Timer: update elapsed seconds when drawing or guessing
  useEffect(() => {
    if (status !== 'drawing' && status !== 'guessing') return
    const start = roundStartTimeRef.current ?? Date.now()
    const tick = () => setElapsedSeconds(Math.floor((Date.now() - start) / 1000))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [status, roundStartTime])

  // Auto-scroll guesses list to newest when drawer receives a new guess
  useEffect(() => {
    if (!guessesListRef.current || guessAttempts.length === 0) return
    guessesListRef.current.scrollTop = guessesListRef.current.scrollHeight
  }, [guessAttempts.length])

  const getRelativePoint = (e) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const { w, h } = canvasSize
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
    if (p) {
      currentPathRef.current.push(p)
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        redrawCanvas(ctx, strokesRef.current, currentPathRef.current, drawColor, isEraser)
      }
    }
  }

  const handlePointerUp = (e) => {
    if (!isDrawer || status !== 'drawing' || !isDrawingRef.current) return
    e.preventDefault()
    isDrawingRef.current = false
    if (currentPathRef.current.length > 0) {
      const path = [...currentPathRef.current]
      const stroke = { points: path, color: drawColor, eraser: isEraser }
      strokesRef.current = [...strokesRef.current, stroke]
      redoStackRef.current = []
      sendGameMessage({ type: 'scribbleStroke', points: path, color: drawColor, eraser: isEraser })
      toolbarTickRef.current()
      const canvas = canvasRef.current
      if (canvas) {
        const ctx = canvas.getContext('2d')
        redrawCanvas(ctx, strokesRef.current, null, drawColor, isEraser)
      }
      currentPathRef.current = []
    }
  }

  const handleUndo = () => {
    if (!isDrawer || status !== 'drawing' || strokesRef.current.length === 0) return
    const removed = strokesRef.current[strokesRef.current.length - 1]
    strokesRef.current = strokesRef.current.slice(0, -1)
    redoStackRef.current = [...redoStackRef.current, removed]
    sendGameMessage({ type: 'scribbleUndo' })
    toolbarTickRef.current()
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      redrawCanvas(ctx, strokesRef.current, null, drawColor, isEraser)
    }
  }

  const handleRedo = () => {
    if (!isDrawer || status !== 'drawing' || redoStackRef.current.length === 0) return
    const stroke = redoStackRef.current[redoStackRef.current.length - 1]
    redoStackRef.current = redoStackRef.current.slice(0, -1)
    strokesRef.current = [...strokesRef.current, stroke]
    sendGameMessage({ type: 'scribbleRedo', points: stroke.points, color: stroke.color, eraser: stroke.eraser })
    toolbarTickRef.current()
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      redrawCanvas(ctx, strokesRef.current, null, drawColor, isEraser)
    }
  }

  const handleClear = () => {
    if (!isDrawer || status !== 'drawing') return
    strokesRef.current = []
    redoStackRef.current = []
    currentPathRef.current = []
    const canvas = canvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d')
      clearCanvas(ctx, canvas.width, canvas.height)
    }
    sendGameMessage({ type: 'scribbleClear' })
    toolbarTickRef.current()
  }

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${s.toString().padStart(2, '0')}`
  }

  const handleGuessSubmit = (e) => {
    e.preventDefault()
    const guess = guessInput.trim().toLowerCase()
    if (!guess || status !== 'guessing') return
    setWrongMessage(null)
    setHintMessage(null)
    sendGameMessage({ type: 'scribbleGuess', guess })
    setGuessInput('')
  }

  const handleNextRound = () => {
    if (roundCurrent >= totalTurns) {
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
      setGuessAttempts([])
      setPartnerWrongAttempts(0)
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

  const { w, h } = canvasSize
  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-hidden bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col min-h-0 overflow-hidden bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 flex-shrink-0 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Scribble</h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleClose} className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors" title="Cancel and notify other player">Stop game</button>
          {!embedded && (
            <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors" title="Close game">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className={`flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 flex-shrink-0 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{myName || 'You'}</p>
          <p className={`text-[#667eea] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.me}</p>
        </div>
        <div className="text-center">
          <p className="text-[0.6rem] uppercase text-gray-400">Round</p>
          <p className={`text-white font-mono font-bold ${embedded ? 'text-sm' : ''}`}>{displayRound} / {roundsTotal}</p>
        </div>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className={`text-[#f5576c] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.opponent}</p>
        </div>
      </div>

      {status === 'waiting' && (
        <p className="text-center text-gray-400 text-sm mb-2 flex-shrink-0">Waiting for {peerName} to start the round...</p>
      )}

      {status === 'drawing' && (
        <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm mb-2 flex-shrink-0">
          <p className="text-gray-400">
            <span className="text-[#667eea] font-medium">You&apos;re drawing:</span>{' '}
            <span className="text-white font-mono">{currentWord}</span>
          </p>
          <p className="text-white font-mono tabular-nums" title="Elapsed time">
            ⏱ {formatTime(elapsedSeconds)}
          </p>
        </div>
      )}

      {status === 'guessing' && (
        <div className="text-center mb-2 flex-shrink-0">
          <p className="text-gray-400 text-sm">Guess the word from the drawing!</p>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-0.5 mt-0.5">
            <p className="text-white font-mono text-sm tabular-nums" title="Elapsed time">
              ⏱ {formatTime(elapsedSeconds)}
            </p>
            <p className="text-gray-400 text-sm tabular-nums" title="Wrong guesses this round">
              Wrong attempts: <span className="text-white font-mono">{wrongAttemptCount}</span>
            </p>
          </div>
          {hintMessage && (
            <p className="text-amber-400 text-sm font-medium mt-1">{hintMessage}</p>
          )}
          {wrongMessage && !hintMessage && (
            <p className="text-red-400 text-sm font-medium mt-1">{wrongMessage}</p>
          )}
        </div>
      )}

      <div ref={containerRef} className="flex-1 flex flex-col min-h-0 w-full min-w-0 overflow-hidden">
        <div
          ref={canvasWrapperRef}
          className="flex-1 min-h-0 min-w-0 flex justify-center items-center mb-2 w-full overflow-hidden"
          style={{ containerType: 'size' }}
        >
          <div
            ref={canvasAspectRef}
            className="flex justify-center items-center shrink-0"
            style={{
              width: 'min(100cqw, 160cqh)',
              aspectRatio: ASPECT_RATIO,
              maxHeight: '100cqh',
            }}
          >
            <canvas
              ref={canvasRef}
              width={w}
              height={h}
              className="border border-white/20 rounded-lg bg-gray-800 touch-none block"
              style={{ width: '100%', height: '100%' }}
              onMouseDown={handlePointerDown}
              onMouseMove={handlePointerMove}
              onMouseUp={handlePointerUp}
              onMouseLeave={handlePointerUp}
              onTouchStart={handlePointerDown}
              onTouchMove={handlePointerMove}
              onTouchEnd={handlePointerUp}
            />
          </div>
        </div>

        {isDrawer && status === 'drawing' && (
          <div className="flex flex-col gap-2 mb-2 flex-shrink-0">
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              {COLOR_OPTIONS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  disabled={isEraser}
                  onClick={() => {
                    setIsEraser(false)
                    setDrawColor(color)
                  }}
                  className={`w-6 h-6 rounded-full border-2 transition-all shrink-0 ${
                    !isEraser && drawColor === color
                      ? 'border-white scale-110 ring-2 ring-white/50'
                      : 'border-gray-600 hover:border-gray-500'
                  } ${isEraser ? 'opacity-50' : ''}`}
                  style={{ backgroundColor: color }}
                />
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => setIsEraser(!isEraser)}
                className={`p-2 rounded-lg text-sm font-medium transition-colors ${
                  isEraser ? 'bg-[#e94560] text-white' : 'bg-gray-600 text-gray-200 hover:bg-gray-500'
                }`}
                title="Eraser"
              >
                <Eraser className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleUndo}
                disabled={strokesRef.current.length === 0}
                className="p-2 rounded-lg bg-gray-600 text-gray-200 hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-w-[36px]"
                title="Undo"
              >
                <Undo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleRedo}
                disabled={redoStackRef.current.length === 0}
                className="p-2 rounded-lg bg-gray-600 text-gray-200 hover:bg-gray-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors min-w-[36px]"
                title="Redo"
              >
                <Redo2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                className="px-3 py-2 rounded-lg bg-gray-600 text-white text-sm font-medium hover:bg-gray-500"
              >
                Clear
              </button>
            </div>
            {guessAttempts.length > 0 && (
              <div className="mt-2 rounded-lg bg-gray-700/80 border border-white/10 overflow-hidden flex-shrink-0 flex flex-col max-h-24">
                <div className="flex items-center justify-between gap-2 px-2 py-1 border-b border-white/10 flex-shrink-0">
                  <p className="text-[10px] uppercase text-gray-400 truncate">
                    Guesses from {peerName || 'partner'}
                  </p>
                  <p className="text-[10px] text-gray-400 shrink-0 tabular-nums" title="Partner's wrong guesses">
                    Wrong: <span className="text-white font-mono">{partnerWrongAttempts}</span>
                  </p>
                </div>
                <div ref={guessesListRef} className="min-h-0 overflow-y-auto overflow-x-hidden p-1.5 space-y-1">
                  {guessAttempts.map((a, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between gap-2 text-sm px-2 py-1 rounded ${
                        a.correct ? 'bg-green-900/40 text-green-200' : 'bg-gray-600/40 text-gray-200'
                      }`}
                    >
                      <span className="truncate">{a.text}</span>
                      <span className="shrink-0 text-xs" title={a.correct ? 'Correct' : 'Wrong'}>
                        {a.correct ? '✓' : '✗'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {status === 'guessing' && (
          <div className="mb-2 flex-shrink-0">
            <p className="text-center text-white font-mono text-lg tracking-widest mb-2">{blanks}</p>
            <form onSubmit={handleGuessSubmit} className="flex gap-2">
              <input
                type="text"
                value={guessInput}
                onChange={(e) => {
                  setGuessInput(e.target.value)
                  setWrongMessage(null)
                  setHintMessage(null)
                }}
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
          <div className={`text-center flex-shrink-0 ${embedded ? 'mt-2' : 'mt-4'}`}>
            <p className="text-white font-semibold text-sm mb-1">
              {lastRoundScore != null ? `Correct! +${lastRoundScore} points (less time & fewer tries = more points)` : 'Round over'}
            </p>
            {roundCurrent < totalTurns ? (
              <button
                type="button"
                onClick={handleNextRound}
                className="rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors px-5 py-2 text-sm"
              >
                Next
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
          <div className="text-center w-full rounded-lg bg-white/10 p-3 mt-2 flex-shrink-0 overflow-auto min-h-0">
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
