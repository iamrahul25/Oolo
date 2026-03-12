import React, { useEffect, useRef, useState, useCallback } from 'react'

/* ─── Types ─── */
type Phase = 'playing' | 'gameOver'
type PieceColor = 'white' | 'black' | 'red'
type Turn = 'me' | 'peer'

interface Vec2 { x: number; y: number }

interface Piece {
  id: string
  x: number
  y: number
  vx: number
  vy: number
  color: PieceColor
  pocketed: boolean
  radius: number
}

interface Striker {
  x: number
  y: number
  vx: number
  vy: number
  radius: number
  visible: boolean
}

/* ─── Constants ─── */
const BOARD_LOGICAL = 600
const POCKET_RADIUS = 22
const PIECE_RADIUS = 12
const STRIKER_RADIUS = 16
const FRICTION = 0.985
const RESTITUTION = 0.75
const MIN_SPEED = 0.15
const MAX_POWER = 32
const RED_PIECE_ID = 'red-0'

const POCKETS: Vec2[] = [
  { x: 38, y: 38 },
  { x: BOARD_LOGICAL - 38, y: 38 },
  { x: 38, y: BOARD_LOGICAL - 38 },
  { x: BOARD_LOGICAL - 38, y: BOARD_LOGICAL - 38 },
]

const BOARD_INNER_MIN = 30
const BOARD_INNER_MAX = BOARD_LOGICAL - 30

function createInitialPieces(): Piece[] {
  const pieces: Piece[] = []
  const cx = BOARD_LOGICAL / 2
  const cy = BOARD_LOGICAL / 2
  const ringRadius = 38

  pieces.push({ id: RED_PIECE_ID, x: cx, y: cy, vx: 0, vy: 0, color: 'red', pocketed: false, radius: PIECE_RADIUS })

  const innerRing = 6
  const outerRing = 12
  let whiteCount = 0
  let blackCount = 0

  for (let i = 0; i < innerRing; i++) {
    const angle = (Math.PI * 2 * i) / innerRing
    const color: PieceColor = i % 2 === 0 ? 'white' : 'black'
    const id = color === 'white' ? `white-${whiteCount++}` : `black-${blackCount++}`
    pieces.push({
      id, x: cx + Math.cos(angle) * ringRadius * 0.55, y: cy + Math.sin(angle) * ringRadius * 0.55,
      vx: 0, vy: 0, color, pocketed: false, radius: PIECE_RADIUS,
    })
  }

  for (let i = 0; i < outerRing; i++) {
    const angle = (Math.PI * 2 * i) / outerRing + Math.PI / outerRing
    const color: PieceColor = i % 2 === 0 ? 'black' : 'white'
    const id = color === 'white' ? `white-${whiteCount++}` : `black-${blackCount++}`
    pieces.push({
      id, x: cx + Math.cos(angle) * ringRadius, y: cy + Math.sin(angle) * ringRadius,
      vx: 0, vy: 0, color, pocketed: false, radius: PIECE_RADIUS,
    })
  }

  return pieces
}

/* ─── Web Audio Sounds ─── */
const audioCtxRef: { current: AudioContext | null } = { current: null }
function getAudioCtx(): AudioContext {
  if (!audioCtxRef.current) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
  }
  return audioCtxRef.current
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.1) {
  try {
    const ctx = getAudioCtx()
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.connect(g); g.connect(ctx.destination)
    osc.frequency.value = freq; osc.type = type
    g.gain.setValueAtTime(gain, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    osc.start(ctx.currentTime); osc.stop(ctx.currentTime + duration)
  } catch { /* audio unavailable */ }
}

function playNoise(duration: number, gain = 0.06) {
  try {
    const ctx = getAudioCtx()
    const bufferSize = ctx.sampleRate * duration
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.5
    const src = ctx.createBufferSource()
    src.buffer = buffer
    const g = ctx.createGain()
    src.connect(g); g.connect(ctx.destination)
    g.gain.setValueAtTime(gain, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    src.start(); src.stop(ctx.currentTime + duration)
  } catch { /* audio unavailable */ }
}

function playStrike() {
  playTone(220, 0.12, 'triangle', 0.15)
  playNoise(0.08, 0.1)
}
function playCollision() {
  playTone(600, 0.06, 'sine', 0.08)
}
function playPocket() {
  playTone(880, 0.1, 'sine', 0.12)
  setTimeout(() => playTone(1100, 0.08, 'sine', 0.1), 80)
}
function playWallBounce() {
  playTone(300, 0.04, 'triangle', 0.05)
}
function playVictory() {
  ;[523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.2, 'square', 0.1), i * 150))
}
function playDefeat() {
  playTone(330, 0.3, 'sine', 0.1)
  setTimeout(() => playTone(262, 0.4, 'sine', 0.08), 200)
  setTimeout(() => playTone(196, 0.5, 'sine', 0.06), 450)
}
function playTurnChange() {
  playTone(520, 0.08, 'sine', 0.06)
}
function playRedPocket() {
  playTone(1200, 0.15, 'sine', 0.14)
  setTimeout(() => playTone(1500, 0.12, 'sine', 0.12), 100)
  setTimeout(() => playTone(1800, 0.1, 'sine', 0.1), 200)
}
function playFoul() {
  playTone(150, 0.3, 'sawtooth', 0.1)
  setTimeout(() => playTone(100, 0.3, 'sawtooth', 0.08), 200)
}

/* ─── Physics helpers ─── */
function dist(a: Vec2, b: Vec2): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

function resolveCollision(
  a: { x: number; y: number; vx: number; vy: number; radius: number },
  b: { x: number; y: number; vx: number; vy: number; radius: number },
) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.sqrt(dx * dx + dy * dy)
  if (d === 0) return false
  const overlap = a.radius + b.radius - d
  if (overlap <= 0) return false

  const nx = dx / d
  const ny = dy / d

  const sep = overlap / 2 + 0.5
  a.x -= nx * sep
  a.y -= ny * sep
  b.x += nx * sep
  b.y += ny * sep

  const dvx = a.vx - b.vx
  const dvy = a.vy - b.vy
  const dvn = dvx * nx + dvy * ny
  if (dvn <= 0) return true

  const j = dvn * RESTITUTION
  a.vx -= j * nx
  a.vy -= j * ny
  b.vx += j * nx
  b.vy += j * ny

  return true
}

function wallBounce(p: { x: number; y: number; vx: number; vy: number; radius: number }): boolean {
  let bounced = false
  if (p.x - p.radius < BOARD_INNER_MIN) { p.x = BOARD_INNER_MIN + p.radius; p.vx = Math.abs(p.vx) * RESTITUTION; bounced = true }
  if (p.x + p.radius > BOARD_INNER_MAX) { p.x = BOARD_INNER_MAX - p.radius; p.vx = -Math.abs(p.vx) * RESTITUTION; bounced = true }
  if (p.y - p.radius < BOARD_INNER_MIN) { p.y = BOARD_INNER_MIN + p.radius; p.vy = Math.abs(p.vy) * RESTITUTION; bounced = true }
  if (p.y + p.radius > BOARD_INNER_MAX) { p.y = BOARD_INNER_MAX - p.radius; p.vy = -Math.abs(p.vy) * RESTITUTION; bounced = true }
  return bounced
}

function checkPocket(p: Vec2): boolean {
  return POCKETS.some(pk => dist(p, pk) < POCKET_RADIUS)
}

// eslint-disable-next-line @typescript-eslint/no-unused-vars
function allStopped(pieces: Piece[], striker: Striker): boolean {
  if (striker.visible && (Math.abs(striker.vx) > MIN_SPEED || Math.abs(striker.vy) > MIN_SPEED)) return false
  return pieces.filter(p => !p.pocketed).every(p => Math.abs(p.vx) < MIN_SPEED && Math.abs(p.vy) < MIN_SPEED)
}

/* ─── Component ─── */
export default function CarromBoardInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  myName,
  peerName,
  onClose,
  embedded = false,
}: {
  sendGameMessage: (msg: Record<string, unknown>) => void
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  registerMessageHandler: (cb: ((msg: any) => void) | null) => void
  initiator: boolean
  myName: string
  peerName: string | null
  onClose: () => void
  embedded?: boolean
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const [canvasSize, setCanvasSize] = useState(400)

  const [phase, setPhase] = useState<Phase>('playing')
  const [pieces, setPieces] = useState<Piece[]>(createInitialPieces)
  const [striker, setStriker] = useState<Striker>({ x: BOARD_LOGICAL / 2, y: BOARD_LOGICAL - 80, vx: 0, vy: 0, radius: STRIKER_RADIUS, visible: true })
  const [turn, setTurn] = useState<Turn>(initiator ? 'me' : 'peer')
  const [myScore, setMyScore] = useState(0)
  const [peerScore, setPeerScore] = useState(0)
  const [myColor] = useState<PieceColor>(initiator ? 'white' : 'black')
  const peerColor: PieceColor = myColor === 'white' ? 'black' : 'white'
  const [redClaimed, setRedClaimed] = useState<'me' | 'peer' | null>(null)
  const [winner, setWinner] = useState<'me' | 'peer' | null>(null)
  const [statusMsg, setStatusMsg] = useState('')
  const [aiming, setAiming] = useState(false)
  const [aimStart, setAimStart] = useState<Vec2 | null>(null)
  const [aimEnd, setAimEnd] = useState<Vec2 | null>(null)
  const [strikerX, setStrikerX] = useState(BOARD_LOGICAL / 2)
  const [animating, setAnimating] = useState(false)
  const [showScoreboard, setShowScoreboard] = useState(false)
  const [foulMsg, setFoulMsg] = useState<string | null>(null)

  const piecesRef = useRef(pieces)
  piecesRef.current = pieces
  const strikerRef = useRef(striker)
  strikerRef.current = striker
  const turnRef = useRef(turn)
  turnRef.current = turn
  const animatingRef = useRef(animating)
  animatingRef.current = animating
  const myScoreRef = useRef(myScore)
  myScoreRef.current = myScore
  const peerScoreRef = useRef(peerScore)
  peerScoreRef.current = peerScore
  const redClaimedRef = useRef(redClaimed)
  redClaimedRef.current = redClaimed
  const phaseRef = useRef(phase)
  phaseRef.current = phase

  const myStrikerY = BOARD_LOGICAL - 80
  const peerStrikerY = 80

  const scale = canvasSize / BOARD_LOGICAL

  useEffect(() => {
    const updateSize = () => {
      if (!containerRef.current) return
      const rect = containerRef.current.getBoundingClientRect()
      const maxSize = Math.min(rect.width - 16, rect.height - 16, 600)
      setCanvasSize(Math.max(280, maxSize))
    }
    updateSize()
    const ro = new ResizeObserver(updateSize)
    if (containerRef.current) ro.observe(containerRef.current)
    window.addEventListener('resize', updateSize)
    return () => { ro.disconnect(); window.removeEventListener('resize', updateSize) }
  }, [])

  const toCanvas = useCallback((logicalX: number, logicalY: number): Vec2 => ({
    x: logicalX * scale,
    y: logicalY * scale,
  }), [scale])

  const fromCanvas = useCallback((canvasX: number, canvasY: number): Vec2 => ({
    x: canvasX / scale,
    y: canvasY / scale,
  }), [scale])

  /* ─── Drawing ─── */
  const draw = useCallback(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const s = canvasSize
    ctx.clearRect(0, 0, s, s)

    const sc = (v: number) => v * scale

    // Board background
    const grad = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s * 0.7)
    grad.addColorStop(0, '#F5DEB3')
    grad.addColorStop(1, '#D2B48C')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, s, s)

    // Border
    ctx.strokeStyle = '#5D3A1A'
    ctx.lineWidth = sc(30)
    ctx.strokeRect(sc(15), sc(15), s - sc(30), s - sc(30))

    ctx.strokeStyle = '#8B6914'
    ctx.lineWidth = sc(2)
    ctx.strokeRect(sc(30), sc(30), s - sc(60), s - sc(60))

    // Decorative lines
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.3)'
    ctx.lineWidth = sc(1.5)
    const center = s / 2
    // Diagonal lines to corners
    ctx.beginPath()
    ctx.moveTo(sc(30), sc(30)); ctx.lineTo(sc(BOARD_LOGICAL - 30), sc(BOARD_LOGICAL - 30))
    ctx.moveTo(sc(BOARD_LOGICAL - 30), sc(30)); ctx.lineTo(sc(30), sc(BOARD_LOGICAL - 30))
    ctx.stroke()

    // Center circles
    ctx.strokeStyle = '#8B6914'
    ctx.lineWidth = sc(2)
    ctx.beginPath()
    ctx.arc(center, center, sc(44), 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(center, center, sc(18), 0, Math.PI * 2)
    ctx.stroke()

    // Baseline indicators
    ctx.strokeStyle = 'rgba(139, 105, 20, 0.5)'
    ctx.lineWidth = sc(1.5)
    const blMinX = sc(BOARD_LOGICAL * 0.25)
    const blMaxX = sc(BOARD_LOGICAL * 0.75)

    // Player baseline (bottom)
    ctx.beginPath()
    ctx.moveTo(blMinX, sc(myStrikerY))
    ctx.lineTo(blMaxX, sc(myStrikerY))
    ctx.stroke()
    // Peer baseline (top)
    ctx.beginPath()
    ctx.moveTo(blMinX, sc(peerStrikerY))
    ctx.lineTo(blMaxX, sc(peerStrikerY))
    ctx.stroke()

    // Small circles at baseline intersections
    for (const bx of [blMinX, blMaxX]) {
      for (const by of [sc(myStrikerY), sc(peerStrikerY)]) {
        ctx.beginPath()
        ctx.arc(bx, by, sc(4), 0, Math.PI * 2)
        ctx.fillStyle = 'rgba(139, 105, 20, 0.5)'
        ctx.fill()
      }
    }

    // Pockets
    POCKETS.forEach(pk => {
      const p = toCanvas(pk.x, pk.y)
      ctx.beginPath()
      ctx.arc(p.x, p.y, sc(POCKET_RADIUS), 0, Math.PI * 2)
      ctx.fillStyle = '#1a0f00'
      ctx.fill()
      ctx.strokeStyle = '#3d2a0f'
      ctx.lineWidth = sc(2)
      ctx.stroke()
    })

    // Pieces
    piecesRef.current.filter(p => !p.pocketed).forEach(p => {
      const pos = toCanvas(p.x, p.y)
      const r = sc(p.radius)

      ctx.save()
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, r + sc(1), 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0,0,0,0.2)'
      ctx.fill()

      const pieceGrad = ctx.createRadialGradient(pos.x - r * 0.3, pos.y - r * 0.3, 0, pos.x, pos.y, r)
      if (p.color === 'white') {
        pieceGrad.addColorStop(0, '#FFFFFF')
        pieceGrad.addColorStop(1, '#D4D4D4')
      } else if (p.color === 'black') {
        pieceGrad.addColorStop(0, '#4A4A4A')
        pieceGrad.addColorStop(1, '#1A1A1A')
      } else {
        pieceGrad.addColorStop(0, '#FF4444')
        pieceGrad.addColorStop(1, '#CC0000')
      }

      ctx.beginPath()
      ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2)
      ctx.fillStyle = pieceGrad
      ctx.fill()
      ctx.strokeStyle = p.color === 'white' ? '#BBB' : p.color === 'black' ? '#333' : '#990000'
      ctx.lineWidth = sc(1)
      ctx.stroke()

      // Inner ring decoration
      ctx.beginPath()
      ctx.arc(pos.x, pos.y, r * 0.6, 0, Math.PI * 2)
      ctx.strokeStyle = p.color === 'white' ? 'rgba(0,0,0,0.1)' : p.color === 'black' ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.2)'
      ctx.lineWidth = sc(0.5)
      ctx.stroke()

      ctx.restore()
    })

    // Striker
    if (strikerRef.current.visible) {
      const sp = toCanvas(strikerRef.current.x, strikerRef.current.y)
      const sr = sc(strikerRef.current.radius)

      ctx.save()
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sr + sc(1), 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(0,0,0,0.2)'
      ctx.fill()

      const strikerGrad = ctx.createRadialGradient(sp.x - sr * 0.3, sp.y - sr * 0.3, 0, sp.x, sp.y, sr)
      strikerGrad.addColorStop(0, '#FFD700')
      strikerGrad.addColorStop(1, '#B8860B')
      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sr, 0, Math.PI * 2)
      ctx.fillStyle = strikerGrad
      ctx.fill()
      ctx.strokeStyle = '#8B6914'
      ctx.lineWidth = sc(2)
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(sp.x, sp.y, sr * 0.5, 0, Math.PI * 2)
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'
      ctx.lineWidth = sc(1)
      ctx.stroke()

      ctx.restore()
    }

    // Aiming line
    if (aiming && aimStart && aimEnd && turnRef.current === 'me' && !animatingRef.current) {
      const start = toCanvas(strikerRef.current.x, strikerRef.current.y)
      const dx = aimStart.x - aimEnd.x
      const dy = aimStart.y - aimEnd.y
      const power = Math.min(Math.sqrt(dx * dx + dy * dy) / scale, MAX_POWER * 8)
      const angle = Math.atan2(dy, dx)
      const lineLen = Math.min(power * 2, 160)

      const endX = start.x + Math.cos(angle) * sc(lineLen)
      const endY = start.y + Math.sin(angle) * sc(lineLen)

      ctx.save()
      ctx.setLineDash([sc(4), sc(4)])
      ctx.strokeStyle = 'rgba(255, 50, 50, 0.7)'
      ctx.lineWidth = sc(2)
      ctx.beginPath()
      ctx.moveTo(start.x, start.y)
      ctx.lineTo(endX, endY)
      ctx.stroke()

      ctx.beginPath()
      ctx.arc(endX, endY, sc(4), 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(255, 50, 50, 0.7)'
      ctx.fill()
      ctx.setLineDash([])

      // Power bar
      const powerFrac = Math.min(power / (MAX_POWER * 6), 1)
      const barW = sc(80)
      const barH = sc(8)
      const barX = start.x - barW / 2
      const barY = start.y + sc(strikerRef.current.radius + 12)
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillRect(barX, barY, barW, barH)
      const barGrad = ctx.createLinearGradient(barX, barY, barX + barW, barY)
      barGrad.addColorStop(0, '#22c55e')
      barGrad.addColorStop(0.5, '#eab308')
      barGrad.addColorStop(1, '#ef4444')
      ctx.fillStyle = barGrad
      ctx.fillRect(barX, barY, barW * powerFrac, barH)
      ctx.strokeStyle = 'rgba(255,255,255,0.3)'
      ctx.lineWidth = 1
      ctx.strokeRect(barX, barY, barW, barH)

      ctx.restore()
    }

    // Turn indicator arrows on baselines
    if (!animatingRef.current && phaseRef.current === 'playing') {
      ctx.save()
      ctx.font = `${sc(14)}px sans-serif`
      ctx.textAlign = 'center'
      if (turnRef.current === 'me') {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.8)'
        ctx.fillText('▼ Your turn', center, sc(myStrikerY + 25))
      } else {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.6)'
        ctx.fillText('▲ Opponent\'s turn', center, sc(peerStrikerY - 14))
      }
      ctx.restore()
    }
  }, [canvasSize, scale, toCanvas, aiming, aimStart, aimEnd, myStrikerY, peerStrikerY])

  /* ─── Animation loop ─── */
  const animFrameRef = useRef<number>(0)
  const collisionSoundsThisFrame = useRef(0)
  const simPocketedRef = useRef<string[]>([])
  const simStrikerPocketedRef = useRef(false)
  const isLocalStrikeRef = useRef(false)

  const simulate = useCallback(() => {
    const pcs = [...piecesRef.current.map(p => ({ ...p }))]
    const stk = { ...strikerRef.current }
    let anyMoving = false
    collisionSoundsThisFrame.current = 0

    for (const p of pcs) {
      if (p.pocketed) continue
      p.vx *= FRICTION
      p.vy *= FRICTION
      if (Math.abs(p.vx) < MIN_SPEED) p.vx = 0
      if (Math.abs(p.vy) < MIN_SPEED) p.vy = 0
      p.x += p.vx
      p.y += p.vy
      if (p.vx !== 0 || p.vy !== 0) anyMoving = true
    }

    if (stk.visible) {
      stk.vx *= FRICTION
      stk.vy *= FRICTION
      if (Math.abs(stk.vx) < MIN_SPEED) stk.vx = 0
      if (Math.abs(stk.vy) < MIN_SPEED) stk.vy = 0
      stk.x += stk.vx
      stk.y += stk.vy
      if (stk.vx !== 0 || stk.vy !== 0) anyMoving = true
    }

    for (let i = 0; i < pcs.length; i++) {
      if (pcs[i].pocketed) continue
      for (let j = i + 1; j < pcs.length; j++) {
        if (pcs[j].pocketed) continue
        if (resolveCollision(pcs[i], pcs[j]) && collisionSoundsThisFrame.current < 2) {
          playCollision()
          collisionSoundsThisFrame.current++
        }
      }
    }

    if (stk.visible) {
      for (const p of pcs) {
        if (p.pocketed) continue
        if (resolveCollision(stk, p) && collisionSoundsThisFrame.current < 2) {
          playCollision()
          collisionSoundsThisFrame.current++
        }
      }
    }

    for (const p of pcs) {
      if (p.pocketed) continue
      if (wallBounce(p)) playWallBounce()
    }
    if (stk.visible) {
      if (wallBounce(stk)) playWallBounce()
    }

    for (const p of pcs) {
      if (p.pocketed) continue
      if (checkPocket(p)) {
        p.pocketed = true
        p.vx = 0; p.vy = 0
        simPocketedRef.current.push(p.id)
        if (p.color === 'red') playRedPocket()
        else playPocket()
      }
    }
    if (stk.visible && checkPocket(stk)) {
      simStrikerPocketedRef.current = true
      stk.visible = false
      stk.vx = 0; stk.vy = 0
      playFoul()
    }

    setPieces(pcs)
    piecesRef.current = pcs
    setStriker(stk)
    strikerRef.current = stk

    if (!anyMoving && animatingRef.current) {
      setAnimating(false)
      animatingRef.current = false
      if (isLocalStrikeRef.current) {
        handleTurnResult(simPocketedRef.current, simStrikerPocketedRef.current, pcs)
      }
      return
    }

    if (anyMoving) {
      animFrameRef.current = requestAnimationFrame(simulate)
    }
  }, [])

  const handleTurnResult = useCallback((pocketedIds: string[], strikerPocketed: boolean, currentPieces: Piece[]) => {
    const isMyTurn = turnRef.current === 'me'
    const myPieceColor = myColor
    const theirPieceColor = peerColor

    const pocketedPieces = pocketedIds.map(id => currentPieces.find(p => p.id === id)!).filter(Boolean)
    const myPocketed = pocketedPieces.filter(p => p.color === myPieceColor)
    const theirPocketed = pocketedPieces.filter(p => p.color === theirPieceColor)
    const redPocketed = pocketedPieces.some(p => p.color === 'red')

    let newMyScore = myScoreRef.current
    let newPeerScore = peerScoreRef.current
    let newRedClaimed = redClaimedRef.current
    let nextTurn: Turn = isMyTurn ? 'peer' : 'me'
    let foul = false
    let foulMessage: string | null = null

    if (strikerPocketed) {
      foul = true
      foulMessage = isMyTurn ? 'Foul! Striker pocketed' : 'Opponent fouled! Striker pocketed'
      if (isMyTurn) {
        newMyScore = Math.max(0, newMyScore - 1)
      } else {
        newPeerScore = Math.max(0, newPeerScore - 1)
      }
      nextTurn = isMyTurn ? 'peer' : 'me'
    } else if (isMyTurn) {
      if (theirPocketed.length > 0 && myPocketed.length === 0 && !redPocketed) {
        foulMessage = 'Foul! Pocketed opponent\'s piece'
        newMyScore = Math.max(0, newMyScore - 1)
        foul = true
      } else {
        newMyScore += myPocketed.length
        if (myPocketed.length > 0) nextTurn = 'me'
      }
      if (redPocketed && !foul) {
        newRedClaimed = 'me'
        newMyScore += 3
      }
    } else {
      if (myPocketed.length > 0 && theirPocketed.length === 0 && !redPocketed) {
        newPeerScore = Math.max(0, newPeerScore - 1)
      } else {
        newPeerScore += theirPocketed.length
        if (theirPocketed.length > 0) nextTurn = 'peer'
      }
      if (redPocketed && !foul) {
        newRedClaimed = 'peer'
        newPeerScore += 3
      }
    }

    setMyScore(newMyScore)
    myScoreRef.current = newMyScore
    setPeerScore(newPeerScore)
    peerScoreRef.current = newPeerScore
    setRedClaimed(newRedClaimed)
    redClaimedRef.current = newRedClaimed
    setFoulMsg(foulMessage)
    if (foulMessage) {
      setTimeout(() => setFoulMsg(null), 2000)
    }

    // Check win conditions
    const whiteLeft = currentPieces.filter(p => p.color === 'white' && !p.pocketed).length
    const blackLeft = currentPieces.filter(p => p.color === 'black' && !p.pocketed).length

    const myLeft = myColor === 'white' ? whiteLeft : blackLeft
    const peerLeft = myColor === 'white' ? blackLeft : whiteLeft

    if (myLeft === 0) {
      setWinner('me')
      setPhase('gameOver')
      phaseRef.current = 'gameOver'
      setStatusMsg(`${myName} wins!`)
      playVictory()
      if (isMyTurn) {
        sendGameMessage({
          type: 'carromTurnResult',
          pocketedIds,
          strikerPocketed,
          pieces: currentPieces.map(p => ({ id: p.id, x: p.x, y: p.y, pocketed: p.pocketed })),
          myScore: newMyScore,
          peerScore: newPeerScore,
          gameOver: true,
          winner: 'striker',
        })
      }
      return
    }
    if (peerLeft === 0) {
      setWinner('peer')
      setPhase('gameOver')
      phaseRef.current = 'gameOver'
      setStatusMsg(`${peerName || 'Opponent'} wins!`)
      playDefeat()
      if (isMyTurn) {
        sendGameMessage({
          type: 'carromTurnResult',
          pocketedIds,
          strikerPocketed,
          pieces: currentPieces.map(p => ({ id: p.id, x: p.x, y: p.y, pocketed: p.pocketed })),
          myScore: newMyScore,
          peerScore: newPeerScore,
          gameOver: true,
          winner: 'peer',
        })
      }
      return
    }

    setTurn(nextTurn)
    turnRef.current = nextTurn

    if (nextTurn !== turnRef.current || nextTurn === 'me') {
      playTurnChange()
    }

    // Reset striker position for the next player
    const newStrikerY = nextTurn === 'me' ? myStrikerY : peerStrikerY
    const newStriker = { x: BOARD_LOGICAL / 2, y: newStrikerY, vx: 0, vy: 0, radius: STRIKER_RADIUS, visible: true }
    setStriker(newStriker)
    strikerRef.current = newStriker
    setStrikerX(BOARD_LOGICAL / 2)

    if (isMyTurn) {
      sendGameMessage({
        type: 'carromTurnResult',
        pocketedIds,
        strikerPocketed,
        pieces: currentPieces.map(p => ({ id: p.id, x: p.x, y: p.y, pocketed: p.pocketed })),
        myScore: newMyScore,
        peerScore: newPeerScore,
        nextTurn,
        gameOver: false,
      })
    }
  }, [myColor, peerColor, myName, peerName, sendGameMessage, myStrikerY, peerStrikerY])

  /* ─── Redraw ─── */
  useEffect(() => {
    const loop = () => {
      draw()
      requestAnimationFrame(loop)
    }
    const id = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(id)
  }, [draw])

  /* ─── Message handler ─── */
  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = (msg: any) => {
      if (msg.type === 'carromStrike') {
        const { strikerX: sx, vx, vy } = msg
        const stk = { x: sx, y: peerStrikerY, vx, vy: -vy, radius: STRIKER_RADIUS, visible: true }
        setStriker(stk)
        strikerRef.current = stk
        setAnimating(true)
        animatingRef.current = true
        isLocalStrikeRef.current = false
        simPocketedRef.current = []
        simStrikerPocketedRef.current = false
        playStrike()
        animFrameRef.current = requestAnimationFrame(simulate)
      } else if (msg.type === 'carromTurnResult') {
        const { pieces: piecesData, myScore: theirScore, peerScore: theirPeerScore, nextTurn, gameOver, winner: w } = msg
        const currentPcs = [...piecesRef.current]
        for (const pd of piecesData) {
          const p = currentPcs.find(pp => pp.id === pd.id)
          if (p) {
            p.x = BOARD_LOGICAL - pd.x
            p.y = BOARD_LOGICAL - pd.y
            p.pocketed = pd.pocketed
            p.vx = 0; p.vy = 0
          }
        }
        setPieces(currentPcs)
        piecesRef.current = currentPcs
        setPeerScore(theirScore)
        peerScoreRef.current = theirScore
        setMyScore(theirPeerScore)
        myScoreRef.current = theirPeerScore

        if (gameOver) {
          const iWon = w === 'peer'
          setWinner(iWon ? 'me' : 'peer')
          setPhase('gameOver')
          phaseRef.current = 'gameOver'
          setStatusMsg(iWon ? `${myName} wins!` : `${peerName || 'Opponent'} wins!`)
          if (iWon) playVictory(); else playDefeat()
        } else {
          const myNextTurn: Turn = nextTurn === 'me' ? 'peer' : 'me'
          setTurn(myNextTurn)
          turnRef.current = myNextTurn
          const newStrikerY = myNextTurn === 'me' ? myStrikerY : peerStrikerY
          const newStriker = { x: BOARD_LOGICAL / 2, y: newStrikerY, vx: 0, vy: 0, radius: STRIKER_RADIUS, visible: true }
          setStriker(newStriker)
          strikerRef.current = newStriker
          setStrikerX(BOARD_LOGICAL / 2)
          playTurnChange()
        }
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler, simulate, myName, peerName, myStrikerY, peerStrikerY])

  /* ─── Input handlers ─── */
  const aimingRef = useRef(false)
  const aimStartRef = useRef<Vec2 | null>(null)
  const aimEndRef = useRef<Vec2 | null>(null)

  const getCanvasPosFromNative = useCallback((clientX: number, clientY: number): Vec2 => {
    const canvas = canvasRef.current
    if (!canvas) return { x: 0, y: 0 }
    const rect = canvas.getBoundingClientRect()
    return { x: clientX - rect.left, y: clientY - rect.top }
  }, [])

  const fireStrike = useCallback(() => {
    const as = aimStartRef.current
    const ae = aimEndRef.current
    if (!as || !ae) { setAiming(false); aimingRef.current = false; return }

    const dx = (as.x - ae.x) / scale
    const dy = (as.y - ae.y) / scale
    const power = Math.sqrt(dx * dx + dy * dy)
    if (power < 3) { setAiming(false); aimingRef.current = false; return }

    const angle = Math.atan2(dy, dx)
    const clampedPower = Math.min(power, MAX_POWER * 8)
    const vx = Math.cos(angle) * clampedPower * 0.20
    const vy = Math.sin(angle) * clampedPower * 0.20

    const stk = { ...strikerRef.current, vx, vy }
    setStriker(stk)
    strikerRef.current = stk
    setAiming(false)
    aimingRef.current = false
    setAimStart(null)
    setAimEnd(null)
    aimStartRef.current = null
    aimEndRef.current = null
    setAnimating(true)
    animatingRef.current = true
    isLocalStrikeRef.current = true
    simPocketedRef.current = []
    simStrikerPocketedRef.current = false
    playStrike()

    sendGameMessage({
      type: 'carromStrike',
      strikerX: stk.x,
      vx: vx,
      vy: -vy,
    })

    animFrameRef.current = requestAnimationFrame(simulate)
  }, [scale, sendGameMessage, simulate])

  useEffect(() => {
    const onWindowMouseMove = (e: MouseEvent) => {
      if (!aimingRef.current) return
      const pos = getCanvasPosFromNative(e.clientX, e.clientY)
      setAimEnd(pos)
      aimEndRef.current = pos
    }
    const onWindowMouseUp = (e: MouseEvent) => {
      if (!aimingRef.current) return
      const pos = getCanvasPosFromNative(e.clientX, e.clientY)
      aimEndRef.current = pos
      setAimEnd(pos)
      fireStrike()
    }
    window.addEventListener('mousemove', onWindowMouseMove)
    window.addEventListener('mouseup', onWindowMouseUp)
    return () => {
      window.removeEventListener('mousemove', onWindowMouseMove)
      window.removeEventListener('mouseup', onWindowMouseUp)
    }
  }, [getCanvasPosFromNative, fireStrike])

  const handlePointerDown = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (turn !== 'me' || animating || phase !== 'playing') return
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    let clientX: number, clientY: number
    if ('touches' in e) {
      const touch = e.touches[0]
      clientX = touch.clientX; clientY = touch.clientY
    } else {
      clientX = (e as React.MouseEvent).clientX; clientY = (e as React.MouseEvent).clientY
    }
    const pos = { x: clientX - rect.left, y: clientY - rect.top }
    const logical = fromCanvas(pos.x, pos.y)
    const strikerPos = { x: strikerRef.current.x, y: strikerRef.current.y }
    if (dist(logical, strikerPos) < STRIKER_RADIUS * 2) {
      setAiming(true)
      aimingRef.current = true
      setAimStart(pos)
      setAimEnd(pos)
      aimStartRef.current = pos
      aimEndRef.current = pos
    }
  }, [turn, animating, phase, fromCanvas])

  const handleTouchMove = useCallback((e: React.TouchEvent) => {
    if (!aimingRef.current) return
    e.preventDefault()
    const canvas = canvasRef.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const touch = e.touches[0]
    const pos = { x: touch.clientX - rect.left, y: touch.clientY - rect.top }
    setAimEnd(pos)
    aimEndRef.current = pos
  }, [])

  const handleTouchEnd = useCallback((e: React.TouchEvent) => {
    if (!aimingRef.current) return
    e.preventDefault()
    fireStrike()
  }, [fireStrike])

  const handleStrikerSlide = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    if (turn !== 'me' || animating) return
    const val = parseFloat(e.target.value)
    setStrikerX(val)
    const stk = { ...strikerRef.current, x: val }
    setStriker(stk)
    strikerRef.current = stk
  }, [turn, animating])

  useEffect(() => {
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current)
    }
  }, [])

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      {/* Header */}
      <div className="flex items-center justify-between mb-2 flex-shrink-0">
        <div className="flex items-center gap-2">
          <span className="text-white font-bold text-sm md:text-base">Carrom Board</span>
          <button
            type="button"
            onClick={() => setShowScoreboard(!showScoreboard)}
            className="text-xs px-2 py-0.5 rounded bg-gray-700 text-gray-300 hover:bg-gray-600 transition"
          >
            {showScoreboard ? 'Hide Score' : 'Score'}
          </button>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="py-1 px-3 rounded-xl bg-amber-500 text-gray-900 hover:bg-amber-400 text-xs font-medium transition-all active:scale-[0.98]"
        >
          Stop game
        </button>
      </div>

      {/* Scoreboard */}
      {showScoreboard && (
        <div className="flex items-center justify-center gap-4 mb-2 flex-shrink-0">
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${turn === 'me' ? 'bg-green-900/60 ring-1 ring-green-500' : 'bg-gray-700/60'}`}>
            <div className={`w-3 h-3 rounded-full ${myColor === 'white' ? 'bg-white border border-gray-400' : 'bg-gray-900 border border-gray-500'}`} />
            <span className="text-white text-xs md:text-sm font-medium">{myName}</span>
            <span className="text-white font-bold text-sm md:text-base">{myScore}</span>
          </div>
          <span className="text-gray-500 text-xs">vs</span>
          <div className={`flex items-center gap-2 px-3 py-1.5 rounded-lg ${turn === 'peer' ? 'bg-red-900/60 ring-1 ring-red-500' : 'bg-gray-700/60'}`}>
            <div className={`w-3 h-3 rounded-full ${peerColor === 'white' ? 'bg-white border border-gray-400' : 'bg-gray-900 border border-gray-500'}`} />
            <span className="text-white text-xs md:text-sm font-medium">{peerName || 'Opponent'}</span>
            <span className="text-white font-bold text-sm md:text-base">{peerScore}</span>
          </div>
        </div>
      )}

      {/* Status */}
      <div className="text-center mb-1 flex-shrink-0 min-h-[20px]">
        {foulMsg && (
          <span className="text-red-400 text-xs md:text-sm font-medium animate-pulse">{foulMsg}</span>
        )}
        {phase === 'gameOver' && (
          <span className={`text-sm md:text-base font-bold ${winner === 'me' ? 'text-green-400' : 'text-red-400'}`}>
            {statusMsg}
          </span>
        )}
        {phase === 'playing' && !foulMsg && (
          <span className={`text-xs md:text-sm ${turn === 'me' ? 'text-green-400' : 'text-yellow-400'}`}>
            {turn === 'me' ? 'Your turn — drag striker to shoot' : "Opponent's turn..."}
          </span>
        )}
      </div>

      {/* Board */}
      <div ref={containerRef} className="flex-1 flex flex-col items-center justify-center min-h-0">
        <canvas
          ref={canvasRef}
          width={canvasSize}
          height={canvasSize}
          className="rounded-lg shadow-2xl cursor-crosshair touch-none"
          style={{ maxWidth: '100%', maxHeight: '100%', width: canvasSize, height: canvasSize }}
          onMouseDown={handlePointerDown}
          onTouchStart={handlePointerDown}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
        />

        {/* Striker position slider */}
        {turn === 'me' && !animating && phase === 'playing' && (
          <div className="w-full max-w-[300px] mt-2 flex items-center gap-2">
            <span className="text-gray-400 text-xs">◀</span>
            <input
              type="range"
              min={BOARD_LOGICAL * 0.25}
              max={BOARD_LOGICAL * 0.75}
              step={1}
              value={strikerX}
              onChange={handleStrikerSlide}
              className="flex-1 h-2 rounded-lg appearance-none bg-gray-600 accent-yellow-500"
            />
            <span className="text-gray-400 text-xs">▶</span>
          </div>
        )}
      </div>

      {/* Game over actions */}
      {phase === 'gameOver' && (
        <div className="flex flex-col items-center gap-2 mt-2 flex-shrink-0">
          <div className="text-center">
            <p className="text-gray-300 text-xs md:text-sm">
              Final Score: {myName} <span className="font-bold text-white">{myScore}</span> — {peerName || 'Opponent'} <span className="font-bold text-white">{peerScore}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-6 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm transition"
          >
            Close
          </button>
        </div>
      )}

      {/* Pocketed pieces display */}
      <div className="flex justify-between mt-1 flex-shrink-0 px-1">
        <div className="flex items-center gap-1">
          <span className="text-gray-500 text-[10px]">Pocketed:</span>
          {pieces.filter(p => p.pocketed && p.color === myColor).map(p => (
            <div key={p.id} className={`w-3 h-3 rounded-full ${myColor === 'white' ? 'bg-white' : 'bg-gray-900 border border-gray-600'}`} />
          ))}
          {pieces.filter(p => p.pocketed && p.color === 'red').length > 0 && redClaimed === 'me' && (
            <div className="w-3 h-3 rounded-full bg-red-500" />
          )}
        </div>
        <div className="flex items-center gap-1">
          {pieces.filter(p => p.pocketed && p.color === 'red').length > 0 && redClaimed === 'peer' && (
            <div className="w-3 h-3 rounded-full bg-red-500" />
          )}
          {pieces.filter(p => p.pocketed && p.color === peerColor).map(p => (
            <div key={p.id} className={`w-3 h-3 rounded-full ${peerColor === 'white' ? 'bg-white' : 'bg-gray-900 border border-gray-600'}`} />
          ))}
          <span className="text-gray-500 text-[10px]">:Pocketed</span>
        </div>
      </div>
    </div>
  )
}
