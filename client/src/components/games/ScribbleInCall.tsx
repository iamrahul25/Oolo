import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X, Undo2, Redo2, Eraser, Trash2 } from 'lucide-react'

// ── Constants ──────────────────────────────────────────────────────────────
const CANVAS_BG = '#0f0e17'
const ERASER_SIZE = 28
const DEFAULT_BRUSH = 3
const BRUSH_SIZES = [2, 5, 10, 18]

const COLOR_PALETTE = [
  '#ffffff', '#a8b2d8', '#636e88', '#000000',
  '#ff4d6d', '#ff6b35', '#ffd166', '#06d6a0',
  '#118ab2', '#7b5ea7', '#c77dff', '#ff85a1',
]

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
const POINTS_PER_SECOND = 1
const POINTS_PER_ATTEMPT = 5

// ── Helpers ─────────────────────────────────────────────────────────────────
function pickRandomWord() {
  return WORD_LIST[Math.floor(Math.random() * WORD_LIST.length)]
}

function editDistance(a: string, b: string): number {
  const m = a.length, n = b.length
  const dp = Array(m + 1).fill(null).map(() => Array(n + 1).fill(0))
  for (let i = 0; i <= m; i++) dp[i][0] = i
  for (let j = 0; j <= n; j++) dp[0][j] = j
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost)
    }
  }
  return dp[m][n]
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

// ── Types ────────────────────────────────────────────────────────────────────
interface StrokePoint { x: number; y: number }
interface StrokeObject { points?: StrokePoint[]; color?: string; eraser?: boolean; width?: number }
type Stroke = StrokePoint[] | StrokeObject
type GuessAttempt = { text: string; correct: boolean }
type GameMsg = Record<string, unknown>

// ── Sound FX ────────────────────────────────────────────────────────────────
function playGameSound(type: 'correct' | 'wrong' | 'close') {
  try {
    const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const tone = (freq: number, delay: number, dur: number, vol = 0.22, waveType: OscillatorType = 'sine') => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.type = waveType
      osc.frequency.value = freq
      gain.gain.setValueAtTime(vol, ctx.currentTime + delay)
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + dur)
      osc.start(ctx.currentTime + delay)
      osc.stop(ctx.currentTime + delay + dur + 0.05)
    }
    if (type === 'correct') {
      tone(523, 0, 0.15)
      tone(659, 0.12, 0.15)
      tone(784, 0.24, 0.4)
      tone(1047, 0.36, 0.5, 0.15)
    } else if (type === 'wrong') {
      tone(250, 0, 0.12, 0.2, 'sawtooth')
      tone(200, 0.1, 0.25, 0.2, 'sawtooth')
    } else {
      tone(440, 0, 0.1, 0.18)
      tone(494, 0.1, 0.1, 0.18)
      tone(440, 0.2, 0.18, 0.14)
    }
  } catch { /* ignore */ }
}

// ── Toast Notification ───────────────────────────────────────────────────────
interface ToastItem { id: number; message: string; type: 'success' | 'error' | 'warning' | 'info' }

const TOAST_STYLES: Record<ToastItem['type'], string> = {
  success: 'bg-emerald-500 text-white shadow-emerald-500/40',
  error:   'bg-rose-500 text-white shadow-rose-500/40',
  warning: 'bg-amber-400 text-gray-900 shadow-amber-400/40',
  info:    'bg-sky-500 text-white shadow-sky-500/40',
}

const TOAST_ICONS: Record<ToastItem['type'], string> = {
  success: '✓', error: '✗', warning: '~', info: 'ℹ',
}

function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null
  return (
    <div className="absolute top-2 inset-x-0 z-50 flex flex-col items-center gap-1.5 pointer-events-none px-3">
      {toasts.map(t => (
        <div
          key={t.id}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl text-sm font-bold shadow-lg w-full max-w-xs ${TOAST_STYLES[t.type]}`}
          style={{ animation: 'scribble-toast-in 0.28s cubic-bezier(.22,1,.36,1)' }}
        >
          <span className="text-base leading-none">{TOAST_ICONS[t.type]}</span>
          <span>{t.message}</span>
        </div>
      ))}
    </div>
  )
}

// ── Brush Size Button ────────────────────────────────────────────────────────
function BrushDot({ size, active, onClick }: { size: number; active: boolean; onClick: () => void }) {
  const dim = Math.max(6, Math.min(size * 1.6, 20))
  return (
    <button
      type="button"
      onClick={onClick}
      title={`Brush size ${size}`}
      className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all ${
        active
          ? 'bg-white/20 ring-2 ring-white/50'
          : 'bg-white/5 hover:bg-white/15'
      }`}
    >
      <span
        className="rounded-full bg-white block"
        style={{ width: dim, height: dim }}
      />
    </button>
  )
}

// ── Guess Attempt Row ────────────────────────────────────────────────────────
function GuessRow({ text, correct }: { text: string; correct: boolean }) {
  return (
    <div className={`flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs font-medium ${
      correct
        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
        : 'bg-white/5 text-gray-300 border border-white/10'
    }`}>
      <span className="truncate">{text}</span>
      <span className={`text-sm shrink-0 ${correct ? 'text-emerald-400' : 'text-gray-500'}`}>
        {correct ? '✓' : '✗'}
      </span>
    </div>
  )
}

// ── Score Card ───────────────────────────────────────────────────────────────
function ScoreCard({ name, score, color, isDrawerNow }: { name: string; score: number; color: string; isDrawerNow: boolean }) {
  return (
    <div className="flex flex-col items-center min-w-0">
      <p className="text-[10px] uppercase tracking-wider text-gray-500 truncate max-w-[70px]">{name}</p>
      <p className={`font-mono font-bold text-base tabular-nums ${color}`}>{score}</p>
      {isDrawerNow && (
        <span className="text-[9px] text-amber-400 font-medium">✏️ drawing</span>
      )}
    </div>
  )
}

// ── Main Component ───────────────────────────────────────────────────────────
export default function ScribbleInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  roundsTotal,
  myName,
  peerName,
  onClose,
  embedded = false,
}: {
  sendGameMessage: (msg: GameMsg) => void
  registerMessageHandler: (handler: ((msg: GameMsg) => void) | null) => void
  initiator: boolean
  roundsTotal: number
  myName?: string
  peerName?: string
  onClose: () => void
  embedded?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const canvasWrapperRef = useRef<HTMLDivElement>(null)
  const canvasAspectRef = useRef<HTMLDivElement>(null)

  const [roundCurrent, setRoundCurrent] = useState(1)
  const [scores, setScores] = useState({ me: 0, opponent: 0 })
  const [status, setStatus] = useState<'waiting' | 'drawing' | 'guessing' | 'roundOver' | 'matchOver'>('waiting')
  const [wordLength, setWordLength] = useState(0)
  const [currentWord, setCurrentWord] = useState('')
  const [guessInput, setGuessInput] = useState('')
  const [roundStartTime, setRoundStartTime] = useState<number | null>(null)
  const [lastRoundScore, setLastRoundScore] = useState<number | null>(null)

  const strokesRef = useRef<Stroke[]>([])
  const redoStackRef = useRef<Stroke[]>([])
  const isDrawingRef = useRef(false)
  const currentPathRef = useRef<StrokePoint[]>([])
  const roundCurrentRef = useRef(1)
  const currentWordRef = useRef('')
  const roundStartTimeRef = useRef<number | null>(null)
  const wrongAttemptsRef = useRef(0)
  roundCurrentRef.current = roundCurrent
  currentWordRef.current = currentWord
  roundStartTimeRef.current = roundStartTime

  const [drawColor, setDrawColor] = useState('#ffffff')
  const [brushSize, setBrushSize] = useState(DEFAULT_BRUSH)
  const [isEraser, setIsEraser] = useState(false)
  const [elapsedSeconds, setElapsedSeconds] = useState(0)
  const [guessAttempts, setGuessAttempts] = useState<{ text: string; correct: boolean }[]>([])
  const [wrongAttemptCount, setWrongAttemptCount] = useState(0)
  const [partnerWrongAttempts, setPartnerWrongAttempts] = useState(0)
  const [, setToolbarTick] = useState(0)

  const [toasts, setToasts] = useState<ToastItem[]>([])
  const toastIdRef = useRef(0)

  const toolbarTickRef = useRef<() => void>(() => {})
  const setGuessAttemptsRef = useRef<React.Dispatch<React.SetStateAction<GuessAttempt[]>>>(() => {})
  const setWrongAttemptCountRef = useRef<React.Dispatch<React.SetStateAction<number>>>(() => {})
  const setPartnerWrongAttemptsRef = useRef<React.Dispatch<React.SetStateAction<number>>>(() => {})
  const guessesListRef = useRef<HTMLDivElement>(null)
  toolbarTickRef.current = () => setToolbarTick(t => t + 1)
  setGuessAttemptsRef.current = setGuessAttempts
  setWrongAttemptCountRef.current = setWrongAttemptCount
  setPartnerWrongAttemptsRef.current = setPartnerWrongAttempts

  const totalTurns = roundsTotal * 2
  const displayRound = Math.ceil(roundCurrent / 2)
  const isDrawer = initiator ? roundCurrent % 2 === 1 : roundCurrent % 2 === 0
  const ASPECT_RATIO = 16 / 10
  const [canvasSize, setCanvasSize] = useState({ w: 280, h: 175 })

  // ── Toast helper ─────────────────────────────────────────────────────────
  const addToast = useCallback((message: string, type: ToastItem['type']) => {
    const id = ++toastIdRef.current
    setToasts(prev => [...prev, { id, message, type }])
    setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 2800)
  }, [])

  // ── Canvas sizing ────────────────────────────────────────────────────────
  const updateCanvasSize = useCallback(() => {
    const el = canvasAspectRef.current || canvasWrapperRef.current || containerRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const parentW = Math.max(120, rect.width)
    const parentH = Math.max(75, rect.height)
    let width = parentW
    let height = width / ASPECT_RATIO
    if (height > parentH) { height = parentH; width = height * ASPECT_RATIO }
    setCanvasSize(prev => prev.w === width && prev.h === height ? prev : { w: width, h: height })
  }, [])

  useEffect(() => {
    updateCanvasSize()
    const el = canvasWrapperRef.current || containerRef.current
    if (!el) return
    const ro = new ResizeObserver(updateCanvasSize)
    ro.observe(el)
    return () => ro.disconnect()
  }, [updateCanvasSize])

  useEffect(() => {
    if (canvasWrapperRef.current) updateCanvasSize()
  }, [updateCanvasSize, status])

  // ── Canvas drawing helpers ───────────────────────────────────────────────
  const clearCanvas = useCallback((ctx: CanvasRenderingContext2D, w?: number, h?: number) => {
    if (!ctx) return
    const width = w ?? canvasSize.w
    const height = h ?? canvasSize.h
    ctx.fillStyle = CANVAS_BG
    ctx.fillRect(0, 0, width, height)
  }, [canvasSize])

  const drawStrokes = useCallback((
    ctx: CanvasRenderingContext2D,
    strokes: Stroke[],
    currentPath: StrokePoint[] | null = null,
    currentColor: string | null = null,
    currentErase = false,
    currentWidth = DEFAULT_BRUSH,
  ) => {
    if (!ctx) return
    const { w, h } = canvasSize
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const stroke of strokes) {
      const strokeObj = stroke as StrokeObject
      const path = Array.isArray(stroke) ? stroke : strokeObj.points
      const color = strokeObj.color ?? '#ffffff'
      const eraser = strokeObj.eraser ?? false
      const lw = eraser ? (strokeObj.width ?? ERASER_SIZE) : (strokeObj.width ?? DEFAULT_BRUSH)
      if (!path || path.length < 2) continue
      ctx.strokeStyle = eraser ? CANVAS_BG : color
      ctx.lineWidth = lw
      ctx.beginPath()
      ctx.moveTo(path[0].x * w, path[0].y * h)
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i].x * w, path[i].y * h)
      ctx.stroke()
    }
    if (currentPath && currentPath.length >= 2) {
      ctx.strokeStyle = currentErase ? CANVAS_BG : (currentColor ?? '#ffffff')
      ctx.lineWidth = currentErase ? ERASER_SIZE : currentWidth
      ctx.beginPath()
      ctx.moveTo(currentPath[0].x * w, currentPath[0].y * h)
      for (let i = 1; i < currentPath.length; i++) ctx.lineTo(currentPath[i].x * w, currentPath[i].y * h)
      ctx.stroke()
    }
  }, [canvasSize])

  const redrawCanvas = useCallback((
    ctx: CanvasRenderingContext2D,
    strokes: Stroke[],
    currentPath: StrokePoint[] | null = null,
    currentColor: string | null = null,
    currentErase = false,
    currentWidth = DEFAULT_BRUSH,
  ) => {
    if (!ctx) return
    clearCanvas(ctx, canvasSize.w, canvasSize.h)
    drawStrokes(ctx, strokes, currentPath, currentColor, currentErase, currentWidth)
  }, [clearCanvas, drawStrokes, canvasSize])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')!
    redrawCanvas(ctx, strokesRef.current, null, drawColor, isEraser, brushSize)
  }, [redrawCanvas, status, canvasSize, drawColor, isEraser, brushSize])

  // ── Message handler ──────────────────────────────────────────────────────
  useEffect(() => {
    const handler = (msg: GameMsg) => {
      if (msg.type === 'scribbleRoundStart') {
        const round = msg.round as number
        const len = msg.wordLength as number
        if (typeof round !== 'number' || round < 1 || round > totalTurns) return
        if (round < roundCurrentRef.current) return
        setRoundCurrent(round)
        setWordLength(len)
        setStatus((initiator ? round % 2 === 1 : round % 2 === 0) ? 'drawing' : 'guessing')
        const now = Date.now()
        setRoundStartTime(now)
        roundStartTimeRef.current = now
        strokesRef.current = []
        redoStackRef.current = []
        wrongAttemptsRef.current = 0
        setGuessInput('')
        setLastRoundScore(null)
        setElapsedSeconds(0)
        setGuessAttempts([])
        setWrongAttemptCount(0)
        setPartnerWrongAttempts(0)
      }
      if (msg.type === 'scribbleStroke') {
        const points = msg.points as StrokePoint[] | undefined
        const color = msg.color as string | undefined
        const eraser = msg.eraser as boolean | undefined
        const width = msg.width as number | undefined
        if (Array.isArray(points) && points.length > 0) {
          const stroke = { points, color: color ?? '#ffffff', eraser: eraser ?? false, width: width ?? DEFAULT_BRUSH }
          strokesRef.current = [...strokesRef.current, stroke]
          const canvas = canvasRef.current
          if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current)
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleUndo') {
        if (strokesRef.current.length > 0) {
          strokesRef.current = strokesRef.current.slice(0, -1)
          const canvas = canvasRef.current
          if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current)
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleRedo') {
        const points = msg.points as StrokePoint[] | undefined
        const color = msg.color as string | undefined
        const eraser = msg.eraser as boolean | undefined
        const width = msg.width as number | undefined
        if (Array.isArray(points) && points.length > 0) {
          const stroke = { points, color: color ?? '#ffffff', eraser: eraser ?? false, width: width ?? DEFAULT_BRUSH }
          strokesRef.current = [...strokesRef.current, stroke]
          const canvas = canvasRef.current
          if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current)
          toolbarTickRef.current()
        }
      }
      if (msg.type === 'scribbleClear') {
        strokesRef.current = []
        redoStackRef.current = []
        const canvas = canvasRef.current
        if (canvas) {
          const ctx = canvas.getContext('2d')!
          clearCanvas(ctx, canvas.width, canvas.height)
        }
        toolbarTickRef.current()
      }
      if (msg.type === 'scribbleGuess') {
        const drawerThisRound = initiator ? roundCurrentRef.current % 2 === 1 : roundCurrentRef.current % 2 === 0
        if (!drawerThisRound) return
        const guess = (String(msg.guess ?? '')).trim().toLowerCase()
        const word = currentWordRef.current
        const correct = guess === word
        setGuessAttemptsRef.current(prev => [...prev, { text: guess, correct }])
        if (!correct) {
          wrongAttemptsRef.current += 1
          setPartnerWrongAttemptsRef.current(wrongAttemptsRef.current)
          sendGameMessage({ type: 'scribbleWrong' })
          const dist = editDistance(guess, word)
          if (dist >= 1 && dist <= 2) {
            const hint = dist === 1
              ? `"${guess}" — so close! Just 1 letter off.`
              : `"${guess}" — very close! Only 2 letters different.`
            sendGameMessage({ type: 'scribbleHint', message: hint })
          }
          return
        }
        const start = roundStartTimeRef.current
        const elapsed = start ? (Date.now() - start) / 1000 : 0
        const score = Math.max(0, Math.floor(BASE_SCORE - POINTS_PER_SECOND * elapsed - POINTS_PER_ATTEMPT * wrongAttemptsRef.current))
        setLastRoundScore(score)
        setScores(s => ({ ...s, opponent: s.opponent + score }))
        setStatus('roundOver')
        sendGameMessage({ type: 'scribbleCorrect', score, round: roundCurrentRef.current })
      }
      if (msg.type === 'scribbleWrong') {
        playGameSound('wrong')
        addToast('Wrong guess — try again!', 'error')
        setWrongAttemptCountRef.current(c => c + 1)
      }
      if (msg.type === 'scribbleHint') {
        playGameSound('close')
        addToast((msg.message as string | undefined) || 'You are so close! 🔥', 'warning')
      }
      if (msg.type === 'scribbleCorrect') {
        const score = msg.score as number
        const round = msg.round as number
        if (round !== roundCurrentRef.current) return
        playGameSound('correct')
        setLastRoundScore(score)
        setScores(s => ({ ...s, me: s.me + score }))
        setStatus('roundOver')
      }
      if (msg.type === 'scribbleNextRound') {
        const nextRound = msg.round as number
        if (typeof nextRound !== 'number' || nextRound <= roundCurrentRef.current) return
        setRoundCurrent(nextRound)
        setLastRoundScore(null)
        if (nextRound > totalTurns) { setStatus('matchOver'); return }
        if (initiator ? nextRound % 2 === 1 : nextRound % 2 === 0) {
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
      if (msg.type === 'gameEnd') onClose()
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [initiator, roundsTotal, sendGameMessage, registerMessageHandler, onClose, roundCurrent, redrawCanvas, clearCanvas, addToast])

  // ── Init round ───────────────────────────────────────────────────────────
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

  // ── Timer ────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (status !== 'drawing' && status !== 'guessing') return
    const start = roundStartTimeRef.current ?? Date.now()
    const tick = () => setElapsedSeconds(Math.floor((Date.now() - start) / 1000))
    tick()
    const id = setInterval(tick, 1000)
    return () => clearInterval(id)
  }, [status, roundStartTime])

  // ── Auto-scroll guesses ──────────────────────────────────────────────────
  useEffect(() => {
    if (guessesListRef.current && guessAttempts.length > 0)
      guessesListRef.current.scrollTop = guessesListRef.current.scrollHeight
  }, [guessAttempts.length])

  // ── Drawing handlers ─────────────────────────────────────────────────────
  // Uses Pointer Events API so setPointerCapture keeps events flowing to the
  // canvas even when the pointer leaves its bounds — drawing never interrupts.
  const getRelativePoint = (e: React.PointerEvent) => {
    const canvas = canvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const { w, h } = canvasSize
    const scaleX = w / rect.width
    const scaleY = h / rect.height
    const x = (e.clientX - rect.left) * scaleX / w
    const y = (e.clientY - rect.top) * scaleY / h
    return { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }
  }

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawer || status !== 'drawing') return
    e.preventDefault()
    const p = getRelativePoint(e)
    if (p) {
      isDrawingRef.current = true
      currentPathRef.current = [p]
      // Capture pointer so move/up events keep firing even outside the canvas
      e.currentTarget.setPointerCapture(e.pointerId)
    }
  }

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDrawer || status !== 'drawing' || !isDrawingRef.current) return
    e.preventDefault()
    const p = getRelativePoint(e)
    if (p) {
      currentPathRef.current.push(p)
      const canvas = canvasRef.current
      if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current, currentPathRef.current, drawColor, isEraser, brushSize)
    }
  }

  const handlePointerUp = (e: React.PointerEvent) => {
    if (!isDrawer || status !== 'drawing' || !isDrawingRef.current) return
    e.preventDefault()
    isDrawingRef.current = false
    if (currentPathRef.current.length > 0) {
      const path = [...currentPathRef.current]
      const actualWidth = isEraser ? ERASER_SIZE : brushSize
      const stroke = { points: path, color: drawColor, eraser: isEraser, width: actualWidth }
      strokesRef.current = [...strokesRef.current, stroke]
      redoStackRef.current = []
      sendGameMessage({ type: 'scribbleStroke', points: path, color: drawColor, eraser: isEraser, width: actualWidth })
      toolbarTickRef.current()
      const canvas = canvasRef.current
      if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current, null, drawColor, isEraser, brushSize)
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
    if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current, null, drawColor, isEraser, brushSize)
  }

  const handleRedo = () => {
    if (!isDrawer || status !== 'drawing' || redoStackRef.current.length === 0) return
    const stroke = redoStackRef.current[redoStackRef.current.length - 1]
    redoStackRef.current = redoStackRef.current.slice(0, -1)
    strokesRef.current = [...strokesRef.current, stroke]
    const redoStroke = stroke as StrokeObject
    sendGameMessage({ type: 'scribbleRedo', points: redoStroke.points, color: redoStroke.color, eraser: redoStroke.eraser, width: redoStroke.width })
    toolbarTickRef.current()
    const canvas = canvasRef.current
    if (canvas) redrawCanvas(canvas.getContext('2d')!, strokesRef.current, null, drawColor, isEraser, brushSize)
  }

  const handleClear = () => {
    if (!isDrawer || status !== 'drawing') return
    strokesRef.current = []
    redoStackRef.current = []
    currentPathRef.current = []
    const canvas = canvasRef.current
    if (canvas) clearCanvas(canvas.getContext('2d')!, canvas.width, canvas.height)
    sendGameMessage({ type: 'scribbleClear' })
    toolbarTickRef.current()
  }

  const handleGuessSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const guess = guessInput.trim().toLowerCase()
    if (!guess || status !== 'guessing') return
    sendGameMessage({ type: 'scribbleGuess', guess })
    setGuessInput('')
  }

  const handleNextRound = () => {
    if (roundCurrent >= totalTurns) { setStatus('matchOver'); return }
    const nextRound = roundCurrent + 1
    setRoundCurrent(nextRound)
    setLastRoundScore(null)
    if (initiator ? nextRound % 2 === 1 : nextRound % 2 === 0) {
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

  const { w, h } = canvasSize
  const _blanks = wordLength > 0 ? Array.from({ length: wordLength }, (_, i) => (
    <span key={i} className="inline-flex flex-col items-center gap-0.5 mx-0.5">
      <span className="text-white font-mono font-bold text-xl tracking-widest">_</span>
    </span>
  )) : null

  const timerColor = elapsedSeconds < 30
    ? 'text-emerald-400'
    : elapsedSeconds < 60
    ? 'text-amber-400'
    : 'text-rose-400'

  return (
    <>
      {/* Keyframe animations injected once */}
      <style>{`
        @keyframes scribble-toast-in {
          from { opacity: 0; transform: translateY(-10px) scale(0.96); }
          to   { opacity: 1; transform: translateY(0)   scale(1); }
        }
        @keyframes scribble-pulse-ring {
          0%   { box-shadow: 0 0 0 0 rgba(139,92,246,0.5); }
          70%  { box-shadow: 0 0 0 8px rgba(139,92,246,0); }
          100% { box-shadow: 0 0 0 0 rgba(139,92,246,0); }
        }
        @keyframes scribble-pop {
          0%   { transform: scale(1); }
          50%  { transform: scale(1.12); }
          100% { transform: scale(1); }
        }
      `}</style>

      <div
        className={`flex flex-col min-h-0 overflow-hidden select-none ${
          embedded
            ? 'flex-1 bg-[#0a0a14] p-2'
            : 'absolute inset-0 z-30 bg-[#0a0a14] p-3'
        }`}
      >

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between gap-2 mb-2.5 flex-shrink-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-fuchsia-600 flex items-center justify-center text-sm shadow-lg shadow-violet-500/30">
              🎨
            </div>
            <h2 className="text-white font-extrabold text-sm tracking-tight">Scribble</h2>
          </div>
          {/* Round badge */}
          <div className="flex items-center gap-1 bg-white/8 border border-white/10 rounded-full px-3 py-1">
            <span className="text-gray-400 text-[10px] uppercase tracking-wider">Round</span>
            <span className="text-white font-bold text-xs tabular-nums">{displayRound}/{roundsTotal}</span>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="flex items-center gap-1 py-1 px-2.5 rounded-lg bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:bg-rose-500/30 text-xs font-semibold transition-colors"
          >
            <X className="w-3 h-3" />
            Stop
          </button>
        </div>

        {/* ── Score Bar ───────────────────────────────────────────────────── */}
        <div className="flex items-center justify-between bg-white/5 border border-white/8 rounded-2xl px-4 py-2 mb-2.5 flex-shrink-0">
          <ScoreCard
            name={myName || 'You'}
            score={scores.me}
            color="text-violet-400"
            isDrawerNow={isDrawer && status === 'drawing'}
          />
          <div className="flex flex-col items-center">
            <span className="text-gray-600 text-[10px] uppercase tracking-widest">vs</span>
          </div>
          <ScoreCard
            name={peerName || 'Opponent'}
            score={scores.opponent}
            color="text-pink-400"
            isDrawerNow={!isDrawer && status === 'drawing'}
          />
        </div>

        {/* ── Status / Word Info ───────────────────────────────────────────── */}
        {status === 'waiting' && (
          <div className="flex items-center justify-center gap-2 mb-2 py-1.5 flex-shrink-0">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" />
            <p className="text-gray-400 text-xs">Waiting for {peerName || 'partner'} to start the round…</p>
          </div>
        )}

        {(status === 'drawing' || status === 'guessing') && (
          <div className="flex items-center justify-between gap-2 mb-2 flex-shrink-0">
            {status === 'drawing' ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500 shrink-0">Draw:</span>
                <span className="text-violet-300 font-bold text-sm font-mono truncate">{currentWord}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-[10px] uppercase tracking-wider text-gray-500 shrink-0">Word:</span>
                <span className="flex items-center gap-1">
                  {Array.from({ length: wordLength }, (_, i) => (
                    <span key={i} className="text-white font-mono text-sm leading-none border-b border-white/40 w-3 text-center">_</span>
                  ))}
                  <span className="text-gray-500 text-[10px] ml-1">({wordLength})</span>
                </span>
              </div>
            )}
            {/* Timer pill */}
            <div className={`flex items-center gap-1 bg-white/5 border border-white/10 rounded-full px-2.5 py-1 shrink-0 ${timerColor}`}>
              <span className="text-[10px]">⏱</span>
              <span className="font-mono font-bold text-xs tabular-nums">{formatTime(elapsedSeconds)}</span>
            </div>
          </div>
        )}

        {/* ── Main canvas area ─────────────────────────────────────────────── */}
        <div ref={containerRef} className="flex-1 flex flex-col min-h-0 w-full min-w-0 overflow-hidden">
          <div
            ref={canvasWrapperRef}
            className="flex-1 min-h-0 min-w-0 flex justify-center items-center mb-2 w-full overflow-hidden"
            style={{ containerType: 'size' }}
          >
            <div
              ref={canvasAspectRef}
              className="relative flex justify-center items-center shrink-0"
              style={{ width: 'min(100cqw, 160cqh)', aspectRatio: ASPECT_RATIO, maxHeight: '100cqh' }}
            >
              {/* Toast overlay */}
              <ToastStack toasts={toasts} />

              {/* Round over / match over overlay */}
              {status === 'roundOver' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/70 backdrop-blur-sm rounded-xl gap-3">
                  <div className="text-4xl">
                    {lastRoundScore !== null && lastRoundScore > 0 ? '🎉' : '⏰'}
                  </div>
                  <p className="text-white font-extrabold text-lg">
                    {lastRoundScore !== null ? `+${lastRoundScore} pts!` : 'Round over'}
                  </p>
                  {lastRoundScore !== null && (
                    <p className="text-gray-400 text-xs text-center px-4">
                      {lastRoundScore >= 80 ? 'Lightning fast!' : lastRoundScore >= 50 ? 'Nice work!' : 'Keep practicing!'}
                    </p>
                  )}
                  {roundCurrent < totalTurns ? (
                    <button
                      type="button"
                      onClick={handleNextRound}
                      className="mt-1 px-6 py-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg hover:opacity-90 transition-opacity"
                    >
                      Next Round →
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setStatus('matchOver')}
                      className="mt-1 px-6 py-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg hover:opacity-90 transition-opacity"
                    >
                      See Results 🏆
                    </button>
                  )}
                </div>
              )}

              {status === 'matchOver' && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/80 backdrop-blur-sm rounded-xl gap-3 p-4">
                  <div className="text-5xl mb-1">
                    {scores.me > scores.opponent ? '🏆' : scores.me === scores.opponent ? '🤝' : '😅'}
                  </div>
                  <h3 className="text-white font-extrabold text-xl">
                    {scores.me > scores.opponent ? 'You Win!' : scores.me === scores.opponent ? "It's a Draw!" : 'You Lose'}
                  </h3>
                  <div className="flex items-center gap-4 bg-white/10 rounded-2xl px-5 py-3">
                    <div className="text-center">
                      <p className="text-[10px] text-gray-400 uppercase">{myName || 'You'}</p>
                      <p className="text-violet-400 font-bold text-xl font-mono">{scores.me}</p>
                    </div>
                    <span className="text-gray-600 text-lg font-bold">–</span>
                    <div className="text-center">
                      <p className="text-[10px] text-gray-400 uppercase">{peerName || 'Opponent'}</p>
                      <p className="text-pink-400 font-bold text-xl font-mono">{scores.opponent}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleClose}
                    className="mt-1 w-full max-w-[160px] py-2 rounded-2xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg hover:opacity-90 transition-opacity"
                  >
                    Done
                  </button>
                </div>
              )}

              {/* Canvas */}
              <canvas
                ref={canvasRef}
                width={w}
                height={h}
                className="rounded-xl touch-none block"
                style={{
                  width: '100%',
                  height: '100%',
                  cursor: !isDrawer || status !== 'drawing'
                    ? 'default'
                    : isEraser
                    ? 'cell'
                    : 'crosshair',
                  boxShadow: isDrawer && status === 'drawing'
                    ? '0 0 0 2px rgba(139,92,246,0.5), 0 8px 32px rgba(0,0,0,0.6)'
                    : '0 4px 24px rgba(0,0,0,0.5)',
                }}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
              />
            </div>
          </div>

          {/* ── Drawing Toolbar ─────────────────────────────────────────── */}
          {isDrawer && status === 'drawing' && (
            <div className="flex flex-col gap-2 mb-1 flex-shrink-0">
              {/* Color palette */}
              <div className="flex flex-wrap items-center justify-center gap-1.5 px-1">
                {COLOR_PALETTE.map(color => (
                  <button
                    key={color}
                    type="button"
                    title={color}
                    onClick={() => { setIsEraser(false); setDrawColor(color) }}
                    className="rounded-full shrink-0 transition-all"
                    style={{
                      width: 22,
                      height: 22,
                      backgroundColor: color,
                      border: !isEraser && drawColor === color
                        ? '2.5px solid white'
                        : '2px solid rgba(255,255,255,0.15)',
                      transform: !isEraser && drawColor === color ? 'scale(1.25)' : 'scale(1)',
                      boxShadow: !isEraser && drawColor === color ? `0 0 8px ${color}99` : 'none',
                    }}
                  />
                ))}
              </div>

              {/* Tools row */}
              <div className="flex items-center justify-center gap-1.5 flex-wrap">
                {/* Brush sizes */}
                <div className="flex items-center gap-1 bg-white/5 border border-white/10 rounded-xl p-1">
                  {BRUSH_SIZES.map(size => (
                    <BrushDot
                      key={size}
                      size={size}
                      active={!isEraser && brushSize === size}
                      onClick={() => { setIsEraser(false); setBrushSize(size) }}
                    />
                  ))}
                </div>

                {/* Divider */}
                <div className="w-px h-6 bg-white/15" />

                {/* Eraser */}
                <button
                  type="button"
                  onClick={() => setIsEraser(!isEraser)}
                  title="Eraser"
                  className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all ${
                    isEraser
                      ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40'
                      : 'bg-white/8 text-gray-300 hover:bg-white/15'
                  }`}
                >
                  <Eraser className="w-4 h-4" />
                </button>

                {/* Undo */}
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={strokesRef.current.length === 0}
                  title="Undo"
                  className="w-8 h-8 rounded-xl flex items-center justify-center bg-white/8 text-gray-300 hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Undo2 className="w-4 h-4" />
                </button>

                {/* Redo */}
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={redoStackRef.current.length === 0}
                  title="Redo"
                  className="w-8 h-8 rounded-xl flex items-center justify-center bg-white/8 text-gray-300 hover:bg-white/15 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <Redo2 className="w-4 h-4" />
                </button>

                {/* Clear */}
                <button
                  type="button"
                  onClick={handleClear}
                  title="Clear canvas"
                  className="w-8 h-8 rounded-xl flex items-center justify-center bg-white/8 text-gray-300 hover:bg-rose-500/50 hover:text-rose-300 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>

              {/* Guess attempts (drawer sees partner's guesses) */}
              {guessAttempts.length > 0 && (
                <div className="rounded-xl bg-white/5 border border-white/8 overflow-hidden flex-shrink-0 flex flex-col max-h-20">
                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-white/8 flex-shrink-0">
                    <p className="text-[10px] uppercase tracking-wider text-gray-500">
                      {peerName || 'Partner'}&apos;s guesses
                    </p>
                    <p className="text-[10px] text-gray-500 tabular-nums">
                      Wrong: <span className="text-white font-mono">{partnerWrongAttempts}</span>
                    </p>
                  </div>
                  <div ref={guessesListRef} className="min-h-0 overflow-y-auto overflow-x-hidden p-1.5 space-y-1">
                    {guessAttempts.map((a, i) => <GuessRow key={i} text={a.text} correct={a.correct} />)}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── Guess Input (guesser) ────────────────────────────────────── */}
          {status === 'guessing' && (
            <div className="mb-1 flex-shrink-0">
              {/* Wrong attempt counter */}
              {wrongAttemptCount > 0 && (
                <div className="flex items-center justify-end mb-1.5">
                  <span className="text-[10px] text-gray-500 tabular-nums">
                    Wrong guesses: <span className="text-rose-400 font-bold font-mono">{wrongAttemptCount}</span>
                  </span>
                </div>
              )}
              <form onSubmit={handleGuessSubmit} className="flex gap-2">
                <input
                  type="text"
                  value={guessInput}
                  onChange={e => setGuessInput(e.target.value)}
                  placeholder="Type your guess…"
                  autoComplete="off"
                  className="flex-1 px-3 py-2.5 rounded-xl bg-white/8 border border-white/12 text-white placeholder-gray-500 text-sm focus:outline-none focus:ring-2 focus:ring-violet-500/50 focus:border-violet-500/50 transition-all"
                />
                <button
                  type="submit"
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white font-bold text-sm shadow-lg shadow-violet-500/30 hover:opacity-90 transition-opacity shrink-0"
                >
                  Guess
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </>
  )
}
