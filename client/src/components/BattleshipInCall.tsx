import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { X } from 'lucide-react'

/* ─── Constants ─── */
const GRID = 10
const SHIPS = [
  { name: 'Carrier', size: 5, icon: '🚢' },
  { name: 'Battleship', size: 4, icon: '⛴️' },
  { name: 'Cruiser', size: 3, icon: '🛥️' },
  { name: 'Submarine', size: 3, icon: '🛟' },
  { name: 'Destroyer', size: 2, icon: '🚤' },
]

type Orientation = 'h' | 'v'
type Phase = 'placement' | 'waiting' | 'battle' | 'gameOver'
type WeaponId = 'shot' | 'cross' | 'radar' | 'torpedo'
interface PlacedShip { name: string; size: number; icon: string; cells: [number, number][]; orientation: Orientation }
interface BoardCell { ship: string | null; hit: boolean; miss: boolean; revealed: boolean }
interface EnemyCell { hit: boolean; miss: boolean; revealed: boolean; shipDetected: boolean; sunkShip: string | null }
interface WeaponDef { id: WeaponId; label: string; icon: string; desc: string; unlockAt: number; uses: number | null }

const WEAPONS: WeaponDef[] = [
  { id: 'shot', label: 'Single Shot', icon: '🎯', desc: 'Hit 1 cell', unlockAt: 0, uses: null },
  { id: 'cross', label: 'Cross Bomb', icon: '💣', desc: 'Hit + pattern (5 cells)', unlockAt: 1, uses: 1 },
  { id: 'radar', label: 'Radar Scan', icon: '📡', desc: 'Reveal 3×3 area', unlockAt: 2, uses: 2 },
  { id: 'torpedo', label: 'Torpedo', icon: '🚀', desc: 'Hit entire row', unlockAt: 3, uses: 1 },
]

const COL_LABELS = 'ABCDEFGHIJ'.split('')

function createEmptyBoard(): BoardCell[][] {
  return Array.from({ length: GRID }, () =>
    Array.from({ length: GRID }, () => ({ ship: null, hit: false, miss: false, revealed: false }))
  )
}
function createEmptyEnemyBoard(): EnemyCell[][] {
  return Array.from({ length: GRID }, () =>
    Array.from({ length: GRID }, () => ({ hit: false, miss: false, revealed: false, shipDetected: false, sunkShip: null }))
  )
}

/* ─── Web Audio sounds ─── */
const audioCtxRef: { current: AudioContext | null } = { current: null }
function getAudioCtx(): AudioContext {
  if (!audioCtxRef.current) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)()
  }
  return audioCtxRef.current
}
function playTone(freq: number, duration: number, type: OscillatorType = 'sine', gain = 0.12) {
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
function playNoise(duration: number, gain = 0.08) {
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

function playSplash() { playNoise(0.3, 0.06); playTone(200, 0.15, 'sine', 0.04) }
function playExplosion() { playNoise(0.5, 0.15); playTone(80, 0.4, 'sawtooth', 0.1) }
function playSink() {
  playExplosion()
  setTimeout(() => playTone(523, 0.15, 'square', 0.08), 200)
  setTimeout(() => playTone(392, 0.2, 'square', 0.08), 350)
  setTimeout(() => playTone(262, 0.4, 'square', 0.06), 500)
}
function playSelect() { playTone(660, 0.06); setTimeout(() => playTone(880, 0.06), 60) }
function playPlace() { playTone(440, 0.08); setTimeout(() => playTone(554, 0.08), 80) }
function playReady() { playTone(523, 0.1); setTimeout(() => playTone(659, 0.1), 100); setTimeout(() => playTone(784, 0.15), 220) }
function playVictory() {
  [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => playTone(f, 0.2, 'square', 0.1), i * 150))
}
function playDefeat() {
  playTone(330, 0.3, 'sine', 0.1)
  setTimeout(() => playTone(262, 0.4, 'sine', 0.08), 200)
  setTimeout(() => playTone(196, 0.5, 'sine', 0.06), 450)
}
function playRadar() {
  playTone(1200, 0.15, 'sine', 0.06)
  setTimeout(() => playTone(1600, 0.1, 'sine', 0.05), 150)
  setTimeout(() => playTone(1200, 0.15, 'sine', 0.06), 300)
}
function playTorpedo() {
  playTone(100, 0.1, 'sawtooth', 0.1)
  setTimeout(() => playTone(150, 0.1, 'sawtooth', 0.1), 80)
  setTimeout(() => playTone(200, 0.1, 'sawtooth', 0.1), 160)
  setTimeout(() => playNoise(0.4, 0.12), 300)
}

function getCellsForWeapon(x: number, y: number, weapon: WeaponId): [number, number][] {
  const cells: [number, number][] = []
  if (weapon === 'shot') {
    cells.push([x, y])
  } else if (weapon === 'cross') {
    cells.push([x, y])
    if (x > 0) cells.push([x - 1, y])
    if (x < GRID - 1) cells.push([x + 1, y])
    if (y > 0) cells.push([x, y - 1])
    if (y < GRID - 1) cells.push([x, y + 1])
  } else if (weapon === 'radar') {
    for (let dx = -1; dx <= 1; dx++)
      for (let dy = -1; dy <= 1; dy++) {
        const nx = x + dx, ny = y + dy
        if (nx >= 0 && nx < GRID && ny >= 0 && ny < GRID) cells.push([nx, ny])
      }
  } else if (weapon === 'torpedo') {
    for (let col = 0; col < GRID; col++) cells.push([x, col])
  }
  return cells
}

/* ─── Component ─── */
export default function BattleshipInCall({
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
  const [phase, setPhase] = useState<Phase>('placement')
  const [myBoard, setMyBoard] = useState<BoardCell[][]>(createEmptyBoard)
  const [enemyBoard, setEnemyBoard] = useState<EnemyCell[][]>(createEmptyEnemyBoard)
  const [placedShips, setPlacedShips] = useState<PlacedShip[]>([])
  const [currentShipIdx, setCurrentShipIdx] = useState(0)
  const [orientation, setOrientation] = useState<Orientation>('h')
  const [hoverCells, setHoverCells] = useState<[number, number][]>([])
  const [hoverValid, setHoverValid] = useState(true)
  const [myTurn, setMyTurn] = useState(false)
  const [selectedWeapon, setSelectedWeapon] = useState<WeaponId>('shot')
  const [weaponUses, setWeaponUses] = useState<Record<string, number>>({ cross: 1, radar: 2, torpedo: 1 })
  const [mySunken, setMySunken] = useState(0)
  const [enemySunken, setEnemySunken] = useState(0)
  const [shotsFired, setShotsFired] = useState(0)
  const [shotsHit, setShotsHit] = useState(0)
  const [lastHitCells, setLastHitCells] = useState<[number, number][]>([])
  const [lastMissCells, setLastMissCells] = useState<[number, number][]>([])
  const [statusMsg, setStatusMsg] = useState('')
  const [winner, setWinner] = useState<'me' | 'peer' | null>(null)
  const [attackPreview, setAttackPreview] = useState<[number, number][]>([])
  const [peerShipsData, setPeerShipsData] = useState<PlacedShip[] | null>(null)

  const phaseRef = useRef(phase)
  phaseRef.current = phase
  const myBoardRef = useRef(myBoard)
  myBoardRef.current = myBoard
  const placedShipsRef = useRef(placedShips)
  placedShipsRef.current = placedShips
  const peerShipsRef = useRef(peerShipsData)
  peerShipsRef.current = peerShipsData
  const enemySunkenRef = useRef(enemySunken)
  enemySunkenRef.current = enemySunken

  const myShipsRemaining = SHIPS.length - mySunken
  const enemyShipsRemaining = SHIPS.length - enemySunken
  const accuracy = shotsFired > 0 ? Math.round((shotsHit / shotsFired) * 100) : 0

  const unlockedWeapons = useMemo(() => {
    return WEAPONS.filter(w => enemySunken >= w.unlockAt)
  }, [enemySunken])

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const handler = (msg: any) => {
      if (msg.type === 'battleshipReady') {
        setPeerShipsData(msg.ships)
        if (phaseRef.current === 'waiting') {
          setPhase('battle')
          setMyTurn(initiator)
          setStatusMsg(initiator ? 'Your turn — fire!' : `Waiting for ${peerName || 'opponent'}...`)
          playReady()
        }
      }
      if (msg.type === 'battleshipShot') {
        const { cells: targetCells, weapon } = msg as { cells: [number, number][]; weapon: WeaponId }
        const board = myBoardRef.current
        const ships = placedShipsRef.current
        const resultCells: { x: number; y: number; hit: boolean; sunk: boolean; shipName: string | null }[] = []
        const newBoard = board.map(row => row.map(c => ({ ...c })))
        const hitShipNames = new Set<string>()

        if (weapon === 'radar') {
          for (const [cx, cy] of targetCells) {
            const cell = newBoard[cx][cy]
            resultCells.push({ x: cx, y: cy, hit: !!cell.ship, sunk: false, shipName: cell.ship })
          }
          sendGameMessage({ type: 'battleshipResult', cells: resultCells, weapon: 'radar' })
          setMyTurn(true)
          setStatusMsg('Your turn — fire!')
          return
        }

        for (const [cx, cy] of targetCells) {
          const cell = newBoard[cx][cy]
          if (cell.hit || cell.miss) {
            resultCells.push({ x: cx, y: cy, hit: false, sunk: false, shipName: null })
            continue
          }
          if (cell.ship) {
            cell.hit = true
            hitShipNames.add(cell.ship)
            resultCells.push({ x: cx, y: cy, hit: true, sunk: false, shipName: cell.ship })
          } else {
            cell.miss = true
            resultCells.push({ x: cx, y: cy, hit: false, sunk: false, shipName: null })
          }
        }

        for (const sName of hitShipNames) {
          const ship = ships.find(s => s.name === sName)
          if (ship) {
            const allHit = ship.cells.every(([sx, sy]) => newBoard[sx][sy].hit)
            if (allHit) {
              resultCells.filter(c => c.shipName === sName).forEach(c => { c.sunk = true })
            }
          }
        }

        setMyBoard(newBoard)

        const totalSunk = ships.filter(s => s.cells.every(([sx, sy]) => newBoard[sx][sy].hit)).length
        setMySunken(totalSunk)

        sendGameMessage({ type: 'battleshipResult', cells: resultCells, weapon })

        if (totalSunk >= SHIPS.length) {
          sendGameMessage({ type: 'battleshipSunkAll' })
          setPhase('gameOver')
          setWinner('peer')
          setStatusMsg(`${peerName || 'Opponent'} sunk all your ships!`)
          playDefeat()
          return
        }
        setMyTurn(true)
        setStatusMsg('Your turn — fire!')
      }

      if (msg.type === 'battleshipResult') {
        const { cells: resultCells, weapon } = msg as { cells: { x: number; y: number; hit: boolean; sunk: boolean; shipName: string | null }[]; weapon: WeaponId }
        setEnemyBoard(prev => {
          const nb = prev.map(row => row.map(c => ({ ...c })))
          const hitC: [number, number][] = []
          const missC: [number, number][] = []
          for (const c of resultCells) {
            if (weapon === 'radar') {
              nb[c.x][c.y].revealed = true
              if (c.hit) nb[c.x][c.y].shipDetected = true
            } else {
              if (c.hit) { nb[c.x][c.y].hit = true; hitC.push([c.x, c.y]) }
              else if (!nb[c.x][c.y].hit) { nb[c.x][c.y].miss = true; missC.push([c.x, c.y]) }
              if (c.sunk && c.shipName) nb[c.x][c.y].sunkShip = c.shipName
            }
          }
          setLastHitCells(hitC)
          setLastMissCells(missC)
          setTimeout(() => { setLastHitCells([]); setLastMissCells([]) }, 1200)
          return nb
        })

        const sunkShipNames = new Set(resultCells.filter(c => c.sunk && c.shipName).map(c => c.shipName))
        const sunkCount = sunkShipNames.size
        const anyHit = resultCells.some(c => c.hit)

        if (weapon === 'radar') {
          playRadar()
          setShotsFired(p => p + 1)
        } else {
          if (sunkCount > 0) { playSink(); setEnemySunken(p => p + sunkCount) }
          else if (anyHit) playExplosion()
          else playSplash()

          const hitCount = resultCells.filter(c => c.hit).length
          setShotsFired(p => p + 1)
          setShotsHit(p => p + hitCount)
        }

        setMyTurn(false)
        setStatusMsg(`Waiting for ${peerName || 'opponent'}...`)
      }

      if (msg.type === 'battleshipSunkAll') {
        setPhase('gameOver')
        setWinner('me')
        setStatusMsg('You sunk all enemy ships!')
        playVictory()
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler, sendGameMessage, initiator, peerName])

  /* ─── Placement logic ─── */
  const shipToBePlaced = currentShipIdx < SHIPS.length ? SHIPS[currentShipIdx] : null

  const canPlace = useCallback((row: number, col: number, size: number, ori: Orientation, board: BoardCell[][]): boolean => {
    for (let i = 0; i < size; i++) {
      const r = ori === 'h' ? row : row + i
      const c = ori === 'h' ? col + i : col
      if (r >= GRID || c >= GRID) return false
      if (board[r][c].ship) return false
    }
    return true
  }, [])

  const getShipCells = useCallback((row: number, col: number, size: number, ori: Orientation): [number, number][] => {
    const cells: [number, number][] = []
    for (let i = 0; i < size; i++) {
      const r = ori === 'h' ? row : row + i
      const c = ori === 'h' ? col + i : col
      cells.push([r, c])
    }
    return cells
  }, [])

  const handlePlacementHover = useCallback((row: number, col: number) => {
    if (!shipToBePlaced) return
    const cells = getShipCells(row, col, shipToBePlaced.size, orientation)
    const valid = canPlace(row, col, shipToBePlaced.size, orientation, myBoard)
    setHoverCells(cells)
    setHoverValid(valid)
  }, [shipToBePlaced, orientation, myBoard, canPlace, getShipCells])

  const handlePlaceShip = useCallback((row: number, col: number) => {
    if (!shipToBePlaced) return
    if (!canPlace(row, col, shipToBePlaced.size, orientation, myBoard)) return
    const cells = getShipCells(row, col, shipToBePlaced.size, orientation)
    const newBoard = myBoard.map(r => r.map(c => ({ ...c })))
    for (const [r, c] of cells) newBoard[r][c].ship = shipToBePlaced.name
    setMyBoard(newBoard)
    setPlacedShips(prev => [...prev, { ...shipToBePlaced, cells, orientation }])
    setCurrentShipIdx(prev => prev + 1)
    setHoverCells([])
    playPlace()
  }, [shipToBePlaced, orientation, myBoard, canPlace, getShipCells])

  const handleRandomPlace = useCallback(() => {
    const board = createEmptyBoard()
    const ships: PlacedShip[] = []
    for (const ship of SHIPS) {
      let placed = false
      let attempts = 0
      while (!placed && attempts < 500) {
        attempts++
        const ori: Orientation = Math.random() > 0.5 ? 'h' : 'v'
        const maxR = ori === 'h' ? GRID : GRID - ship.size
        const maxC = ori === 'h' ? GRID - ship.size : GRID
        const r = Math.floor(Math.random() * maxR)
        const c = Math.floor(Math.random() * maxC)
        if (canPlace(r, c, ship.size, ori, board)) {
          const cells: [number, number][] = []
          for (let i = 0; i < ship.size; i++) {
            const cr = ori === 'h' ? r : r + i
            const cc = ori === 'h' ? c + i : c
            board[cr][cc].ship = ship.name
            cells.push([cr, cc])
          }
          ships.push({ ...ship, cells, orientation: ori })
          placed = true
        }
      }
    }
    setMyBoard(board)
    setPlacedShips(ships)
    setCurrentShipIdx(SHIPS.length)
    playPlace()
  }, [canPlace])

  const handleResetPlacement = useCallback(() => {
    setMyBoard(createEmptyBoard())
    setPlacedShips([])
    setCurrentShipIdx(0)
    setHoverCells([])
  }, [])

  const handleConfirmPlacement = useCallback(() => {
    if (placedShips.length < SHIPS.length) return
    sendGameMessage({ type: 'battleshipReady', ships: placedShips })
    if (peerShipsRef.current) {
      setPhase('battle')
      setMyTurn(initiator)
      setStatusMsg(initiator ? 'Your turn — fire!' : `Waiting for ${peerName || 'opponent'}...`)
      playReady()
    } else {
      setPhase('waiting')
      setStatusMsg('Waiting for opponent to place ships...')
    }
  }, [placedShips, sendGameMessage, initiator, peerName])

  /* ─── Battle logic ─── */
  const handleAttackHover = useCallback((row: number, col: number) => {
    const cells = getCellsForWeapon(row, col, selectedWeapon)
    setAttackPreview(cells)
  }, [selectedWeapon])

  const handleFire = useCallback((row: number, col: number) => {
    if (!myTurn || phase !== 'battle') return
    if (selectedWeapon !== 'shot' && selectedWeapon !== 'radar') {
      if ((weaponUses[selectedWeapon] ?? 0) <= 0) return
    }
    if (selectedWeapon === 'radar' && (weaponUses.radar ?? 0) <= 0) return

    const cells = getCellsForWeapon(row, col, selectedWeapon)
    if (selectedWeapon === 'shot') {
      if (enemyBoard[row][col].hit || enemyBoard[row][col].miss) return
    }

    if (selectedWeapon !== 'shot') {
      setWeaponUses(prev => ({ ...prev, [selectedWeapon]: (prev[selectedWeapon] ?? 1) - 1 }))
    }

    sendGameMessage({ type: 'battleshipShot', cells, weapon: selectedWeapon })

    if (selectedWeapon === 'torpedo') playTorpedo()
    else if (selectedWeapon === 'cross') { playExplosion() }
    else if (selectedWeapon === 'radar') playRadar()

    setMyTurn(false)
    setStatusMsg('Waiting for result...')
    setAttackPreview([])
    if (selectedWeapon !== 'shot') setSelectedWeapon('shot')
  }, [myTurn, phase, selectedWeapon, weaponUses, enemyBoard, sendGameMessage])

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gradient-to-b from-slate-900 to-cyan-950 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gradient-to-b from-slate-900 to-cyan-950 backdrop-blur-sm p-3'

  return (
    <div className={panelClass}>
      {/* Header */}
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-1' : 'mb-2'} flex-shrink-0`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-base'} tracking-tight flex items-center gap-1.5`}>
          <span className="text-lg">⚓</span> Battleship
        </h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleClose}
            className="py-1 px-3 rounded-xl bg-amber-500 text-gray-900 hover:bg-amber-400 text-xs font-medium transition-all active:scale-[0.98]">
            Stop game
          </button>
          {!embedded && (
            <button type="button" onClick={handleClose}
              className="p-1.5 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Score bar */}
      {phase !== 'placement' && (
        <div className="flex justify-between items-center rounded-xl bg-black/30 border border-cyan-400/20 px-3 py-2 mb-2 shadow-inner flex-shrink-0">
          <div className="text-center min-w-0 flex-1">
            <p className="text-[0.6rem] uppercase tracking-wider text-cyan-200/80 truncate">{myName || 'You'}</p>
            <p className="text-lg font-bold text-cyan-400 tabular-nums">{myShipsRemaining} <span className="text-[0.6rem] text-cyan-300/60">ships</span></p>
          </div>
          <div className="text-center px-2 flex-shrink-0 space-y-0.5">
            <p className="text-[0.55rem] uppercase text-white/40">shots</p>
            <p className="text-white font-bold tabular-nums text-sm">{shotsFired}</p>
            <p className="text-white/40 text-[0.55rem]">{accuracy}% acc</p>
          </div>
          <div className="text-center min-w-0 flex-1">
            <p className="text-[0.6rem] uppercase tracking-wider text-rose-300/80 truncate">{peerName || 'Opponent'}</p>
            <p className="text-lg font-bold text-rose-400 tabular-nums">{enemyShipsRemaining} <span className="text-[0.6rem] text-rose-300/60">ships</span></p>
          </div>
        </div>
      )}

      {/* Status */}
      {statusMsg && phase !== 'placement' && phase !== 'gameOver' && (
        <div className={`text-center text-xs font-medium mb-1.5 flex-shrink-0 py-1 rounded-lg ${myTurn ? 'text-cyan-200 bg-cyan-500/10 animate-pulse' : 'text-gray-400 bg-white/5'}`}>
          {statusMsg}
        </div>
      )}

      {/* ─── PLACEMENT PHASE ─── */}
      {phase === 'placement' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto min-h-0">
            <div className="text-center mb-2">
              <p className="text-cyan-200 text-xs font-medium">
                {shipToBePlaced
                  ? <>Place your <span className="text-cyan-400 font-bold">{shipToBePlaced.icon} {shipToBePlaced.name}</span> ({shipToBePlaced.size} cells)</>
                  : 'All ships placed! Confirm when ready.'}
              </p>
              <div className="flex justify-center gap-2 mt-1.5">
                {shipToBePlaced && (
                  <button type="button" onClick={() => setOrientation(o => o === 'h' ? 'v' : 'h')}
                    className="py-1 px-3 rounded-lg bg-cyan-600/40 text-cyan-200 text-xs hover:bg-cyan-600/60 transition-all border border-cyan-500/30">
                    🔄 {orientation === 'h' ? 'Horizontal' : 'Vertical'}
                  </button>
                )}
                <button type="button" onClick={handleRandomPlace}
                  className="py-1 px-3 rounded-lg bg-indigo-600/40 text-indigo-200 text-xs hover:bg-indigo-600/60 transition-all border border-indigo-500/30">
                  🎲 Random
                </button>
                {placedShips.length > 0 && (
                  <button type="button" onClick={handleResetPlacement}
                    className="py-1 px-3 rounded-lg bg-rose-600/30 text-rose-200 text-xs hover:bg-rose-600/50 transition-all border border-rose-500/30">
                    ↩ Reset
                  </button>
                )}
              </div>
            </div>

            {/* Ship list */}
            <div className="flex justify-center gap-1 mb-2 flex-wrap">
              {SHIPS.map((s, i) => (
                <div key={s.name} className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[0.6rem] border ${
                  i < placedShips.length ? 'bg-cyan-800/40 border-cyan-500/40 text-cyan-300' :
                  i === currentShipIdx ? 'bg-yellow-600/30 border-yellow-400/50 text-yellow-200 animate-pulse' :
                  'bg-gray-800/40 border-gray-600/30 text-gray-500'
                }`}>
                  <span>{s.icon}</span>
                  <span>{s.name}</span>
                  <span className="opacity-60">({s.size})</span>
                </div>
              ))}
            </div>

            {/* Placement grid */}
            <div className="flex justify-center">
              <div className="bs-grid-wrap">
                <div className="bs-grid" onMouseLeave={() => setHoverCells([])}>
                  <div className="bs-corner" />
                  {COL_LABELS.map(l => <div key={l} className="bs-col-label">{l}</div>)}
                  {Array.from({ length: GRID }, (_, row) => (
                    <React.Fragment key={row}>
                      <div className="bs-row-label">{row + 1}</div>
                      {Array.from({ length: GRID }, (_, col) => {
                        const cell = myBoard[row][col]
                        const isHover = hoverCells.some(([r, c]) => r === row && c === col)
                        const isShip = !!cell.ship
                        return (
                          <button
                            key={col}
                            type="button"
                            className={`bs-cell ${isShip ? 'bs-cell-ship' : 'bs-cell-water'} ${isHover ? (hoverValid ? 'bs-cell-hover-ok' : 'bs-cell-hover-bad') : ''}`}
                            onMouseEnter={() => handlePlacementHover(row, col)}
                            onClick={() => handlePlaceShip(row, col)}
                          />
                        )
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Confirm - always pinned below the grid */}
          {placedShips.length >= SHIPS.length && (
            <div className="flex justify-center py-3 flex-shrink-0 border-t border-cyan-400/10">
              <button type="button" onClick={handleConfirmPlacement}
                className="py-2 px-6 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold text-sm hover:from-cyan-400 hover:to-blue-500 transition-all active:scale-[0.97] shadow-lg shadow-cyan-500/30">
                ✅ Ready for Battle!
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─── WAITING PHASE ─── */}
      {phase === 'waiting' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-3 min-h-0">
          <div className="bs-waiting-radar" />
          <p className="text-cyan-200/90 text-sm animate-pulse">Waiting for {peerName || 'opponent'} to place ships...</p>
        </div>
      )}

      {/* ─── BATTLE PHASE ─── */}
      {phase === 'battle' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-auto min-h-0">
            <div className="bs-battle-grids">
              {/* My fleet */}
              <div className="bs-board-section">
                <p className="text-[0.6rem] uppercase tracking-wider text-cyan-300/70 text-center mb-1 font-semibold">🛡️ Your Fleet</p>
                <div className="bs-grid bs-grid-small">
                  <div className="bs-corner" />
                  {COL_LABELS.map(l => <div key={l} className="bs-col-label">{l}</div>)}
                  {Array.from({ length: GRID }, (_, row) => (
                    <React.Fragment key={row}>
                      <div className="bs-row-label">{row + 1}</div>
                      {Array.from({ length: GRID }, (_, col) => {
                        const cell = myBoard[row][col]
                        return (
                          <div key={col} className={`bs-cell-battle ${cell.ship ? 'bs-cell-ship-battle' : 'bs-cell-water-battle'} ${cell.hit ? 'bs-cell-hit' : ''} ${cell.miss ? 'bs-cell-miss' : ''}`}>
                            {cell.hit && <span className="bs-fire">🔥</span>}
                            {cell.miss && <span className="bs-splash">💧</span>}
                          </div>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Enemy waters */}
              <div className="bs-board-section">
                <p className="text-[0.6rem] uppercase tracking-wider text-rose-300/70 text-center mb-1 font-semibold">🎯 Enemy Waters</p>
                <div className="bs-grid bs-grid-small" onMouseLeave={() => setAttackPreview([])}>
                  <div className="bs-corner" />
                  {COL_LABELS.map(l => <div key={l} className="bs-col-label">{l}</div>)}
                  {Array.from({ length: GRID }, (_, row) => (
                    <React.Fragment key={row}>
                      <div className="bs-row-label">{row + 1}</div>
                      {Array.from({ length: GRID }, (_, col) => {
                        const cell = enemyBoard[row][col]
                        const isPreview = attackPreview.some(([r, c]) => r === row && c === col)
                        const isLastHit = lastHitCells.some(([r, c]) => r === row && c === col)
                        const isLastMiss = lastMissCells.some(([r, c]) => r === row && c === col)
                        return (
                          <button
                            key={col}
                            type="button"
                            disabled={!myTurn}
                            className={`bs-cell-battle bs-cell-water-battle ${cell.hit ? 'bs-cell-hit' : ''} ${cell.miss ? 'bs-cell-miss' : ''} ${cell.revealed && !cell.hit && !cell.miss ? (cell.shipDetected ? 'bs-cell-detected' : 'bs-cell-revealed') : ''} ${isPreview && myTurn ? 'bs-cell-aim' : ''} ${isLastHit ? 'bs-cell-boom' : ''} ${isLastMiss ? 'bs-cell-splash-anim' : ''} ${myTurn ? 'cursor-crosshair' : 'cursor-not-allowed opacity-80'}`}
                            onMouseEnter={() => myTurn && handleAttackHover(row, col)}
                            onClick={() => handleFire(row, col)}
                          >
                            {cell.hit && <span className="bs-fire">🔥</span>}
                            {cell.miss && <span className="bs-splash">•</span>}
                            {cell.revealed && !cell.hit && !cell.miss && <span className="bs-scan">{cell.shipDetected ? '⚠️' : '◎'}</span>}
                            {cell.sunkShip && <span className="bs-skull">💀</span>}
                          </button>
                        )
                      })}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Weapon bar - pinned below grids */}
          <div className="flex justify-center gap-1.5 flex-wrap flex-shrink-0 py-2 border-t border-cyan-400/10">
            {unlockedWeapons.map(w => {
              const uses = w.uses === null ? '∞' : weaponUses[w.id] ?? 0
              const disabled = w.uses !== null && (weaponUses[w.id] ?? 0) <= 0
              return (
                <button
                  key={w.id}
                  type="button"
                  disabled={disabled || !myTurn}
                  onClick={() => { setSelectedWeapon(w.id); playSelect() }}
                  title={`${w.label}: ${w.desc}`}
                  className={`bs-weapon-btn ${selectedWeapon === w.id ? 'bs-weapon-active' : ''} ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
                >
                  <span className="text-base leading-none">{w.icon}</span>
                  <span className="text-[0.55rem] leading-tight font-medium">{w.label}</span>
                  <span className={`bs-weapon-badge ${disabled ? 'bg-gray-600' : 'bg-cyan-600'}`}>{uses}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* ─── GAME OVER ─── */}
      {phase === 'gameOver' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
          <div className={`text-5xl ${winner === 'me' ? 'bs-victory-icon' : 'bs-defeat-icon'}`}>
            {winner === 'me' ? '🏆' : '💀'}
          </div>
          <h3 className={`text-xl font-bold ${winner === 'me' ? 'text-cyan-300' : 'text-rose-400'}`}>
            {winner === 'me' ? 'Victory!' : 'Defeat'}
          </h3>
          <p className="text-white/70 text-sm text-center max-w-xs">{statusMsg}</p>

          <div className="flex items-center gap-6 rounded-2xl bg-black/30 border border-white/10 px-6 py-3">
            <div className="text-center">
              <p className="text-cyan-200/70 text-[0.6rem] uppercase">{myName || 'You'}</p>
              <p className="text-2xl font-bold text-cyan-400">{SHIPS.length - myShipsRemaining}</p>
              <p className="text-white/40 text-[0.55rem]">sunk</p>
            </div>
            <div className="text-center px-3 border-x border-white/10">
              <p className="text-white/50 text-[0.6rem] uppercase">Shots</p>
              <p className="text-white font-bold">{shotsFired}</p>
              <p className="text-white/40 text-[0.55rem]">{accuracy}% acc</p>
            </div>
            <div className="text-center">
              <p className="text-rose-200/70 text-[0.6rem] uppercase">{peerName || 'Opponent'}</p>
              <p className="text-2xl font-bold text-rose-400">{SHIPS.length - enemyShipsRemaining}</p>
              <p className="text-white/40 text-[0.55rem]">sunk</p>
            </div>
          </div>

          <button type="button" onClick={handleClose}
            className="mt-2 py-2.5 px-8 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white font-semibold hover:from-cyan-400 hover:to-blue-500 transition-all active:scale-[0.97] shadow-lg shadow-cyan-500/30">
            Done
          </button>
        </div>
      )}

      <style>{`
        .bs-grid-wrap { display: flex; justify-content: center; align-items: flex-start; }
        .bs-grid {
          display: inline-grid;
          grid-template-columns: 22px repeat(${GRID}, minmax(22px, 32px));
          grid-template-rows: 20px repeat(${GRID}, minmax(22px, 32px));
          gap: 1px;
          user-select: none;
        }
        .bs-grid-small {
          grid-template-columns: 16px repeat(${GRID}, minmax(16px, 24px));
          grid-template-rows: 14px repeat(${GRID}, minmax(16px, 24px));
        }
        .bs-corner { background: transparent; }
        .bs-col-label, .bs-row-label {
          display: flex; align-items: center; justify-content: center;
          font-size: 0.55rem; color: rgba(165,210,255,0.5); font-weight: 600;
        }
        .bs-cell {
          border-radius: 3px; border: 1px solid rgba(100,200,255,0.15);
          transition: all 0.15s; cursor: pointer; position: relative;
        }
        .bs-cell-water { background: linear-gradient(135deg, rgba(8,47,73,0.8), rgba(14,64,97,0.6)); }
        .bs-cell-ship { background: linear-gradient(135deg, rgba(22,78,120,0.9), rgba(30,100,150,0.7)); border-color: rgba(56,189,248,0.4); }
        .bs-cell-hover-ok { background: rgba(34,211,238,0.4) !important; border-color: rgba(34,211,238,0.7) !important; box-shadow: 0 0 6px rgba(34,211,238,0.3); }
        .bs-cell-hover-bad { background: rgba(244,63,94,0.35) !important; border-color: rgba(244,63,94,0.6) !important; }
        .bs-cell-battle {
          border-radius: 2px; border: 1px solid rgba(100,200,255,0.12);
          position: relative; display: flex; align-items: center; justify-content: center;
          transition: all 0.15s; font-size: 0.6rem;
        }
        .bs-cell-water-battle { background: linear-gradient(135deg, rgba(8,47,73,0.7), rgba(14,64,97,0.5)); }
        .bs-cell-ship-battle { background: linear-gradient(135deg, rgba(22,78,120,0.8), rgba(30,100,150,0.6)); border-color: rgba(56,189,248,0.3); }
        .bs-cell-hit { background: rgba(239,68,68,0.4) !important; border-color: rgba(239,68,68,0.6) !important; }
        .bs-cell-miss { background: rgba(100,116,139,0.25) !important; border-color: rgba(100,116,139,0.3) !important; }
        .bs-cell-revealed { background: rgba(250,204,21,0.15) !important; border-color: rgba(250,204,21,0.3) !important; }
        .bs-cell-detected { background: rgba(251,146,60,0.3) !important; border-color: rgba(251,146,60,0.5) !important; }
        .bs-cell-aim { background: rgba(251,191,36,0.3) !important; border-color: rgba(251,191,36,0.6) !important; box-shadow: 0 0 8px rgba(251,191,36,0.2); }
        .bs-cell-boom { animation: bsBoom 0.6s ease-out; }
        .bs-cell-splash-anim { animation: bsSplash 0.5s ease-out; }
        .bs-fire { font-size: 0.65em; filter: drop-shadow(0 0 2px rgba(239,68,68,0.6)); }
        .bs-splash { color: rgba(148,163,184,0.6); font-size: 0.8em; font-weight: bold; }
        .bs-scan { color: rgba(250,204,21,0.7); font-size: 0.7em; }
        .bs-skull { font-size: 0.6em; position: absolute; filter: drop-shadow(0 0 3px rgba(0,0,0,0.5)); }

        .bs-battle-grids {
          display: flex; gap: 8px; justify-content: center; align-items: flex-start; flex-wrap: wrap;
        }
        .bs-board-section { display: flex; flex-direction: column; align-items: center; }

        .bs-weapon-btn {
          display: flex; flex-direction: column; align-items: center; gap: 1px;
          padding: 4px 8px; border-radius: 10px; border: 1px solid rgba(100,200,255,0.2);
          background: rgba(15,23,42,0.6); color: rgba(200,220,255,0.8); transition: all 0.15s;
          position: relative; min-width: 52px;
        }
        .bs-weapon-btn:hover:not(:disabled) { background: rgba(22,78,120,0.5); border-color: rgba(56,189,248,0.4); }
        .bs-weapon-active { background: rgba(6,182,212,0.25) !important; border-color: rgba(34,211,238,0.6) !important; box-shadow: 0 0 10px rgba(34,211,238,0.15); }
        .bs-weapon-badge {
          position: absolute; top: -4px; right: -4px; font-size: 0.5rem; font-weight: 700;
          padding: 1px 4px; border-radius: 6px; color: white; line-height: 1.2;
        }

        .bs-waiting-radar {
          width: 80px; height: 80px; border-radius: 50%;
          border: 2px solid rgba(34,211,238,0.3);
          background: radial-gradient(circle, rgba(34,211,238,0.05), transparent);
          animation: bsRadarPing 2s ease-out infinite;
          position: relative;
        }
        .bs-waiting-radar::after {
          content: '📡'; position: absolute; top: 50%; left: 50%;
          transform: translate(-50%, -50%); font-size: 1.5rem;
        }

        .bs-victory-icon { animation: bsVictory 1s ease-in-out infinite alternate; }
        .bs-defeat-icon { animation: bsDefeat 2s ease-in-out infinite; }

        @keyframes bsBoom {
          0% { transform: scale(1.4); filter: brightness(2); }
          100% { transform: scale(1); filter: brightness(1); }
        }
        @keyframes bsSplash {
          0% { transform: scale(0.5); opacity: 0.3; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
        @keyframes bsRadarPing {
          0% { box-shadow: 0 0 0 0 rgba(34,211,238,0.4); }
          100% { box-shadow: 0 0 0 30px rgba(34,211,238,0); }
        }
        @keyframes bsVictory {
          from { transform: scale(1) rotate(-5deg); }
          to { transform: scale(1.1) rotate(5deg); }
        }
        @keyframes bsDefeat {
          0%,100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.6; transform: scale(0.95); }
        }
      `}</style>
    </div>
  )
}
