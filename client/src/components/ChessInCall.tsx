import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react'
import { X, Clock, Crown, Flag } from 'lucide-react'

/* ─── piece constants ─── */
const W = 'w', B = 'b'
const KING = 'k', QUEEN = 'q', ROOK = 'r', BISHOP = 'b', KNIGHT = 'n', PAWN = 'p'

const PIECE_UNICODE = {
    wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
    bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟',
}

const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/* ─── initial board ─── */
function initialBoard() {
    const b = Array.from({ length: 8 }, () => Array(8).fill(null))
    const backRank = [ROOK, KNIGHT, BISHOP, QUEEN, KING, BISHOP, KNIGHT, ROOK]
    for (let c = 0; c < 8; c++) {
        b[0][c] = { color: B, type: backRank[c] }
        b[1][c] = { color: B, type: PAWN }
        b[6][c] = { color: W, type: PAWN }
        b[7][c] = { color: W, type: backRank[c] }
    }
    return b
}

function cloneBoard(board) {
    return board.map(row => row.map(cell => cell ? { ...cell } : null))
}

function findKing(board, color) {
    for (let r = 0; r < 8; r++)
        for (let c = 0; c < 8; c++)
            if (board[r][c]?.color === color && board[r][c]?.type === KING)
                return [r, c]
    return null
}

/* ─── attack checking (doesn't care about pins) ─── */
function isSquareAttackedBy(board, row, col, byColor) {
    // pawn attacks
    const pawnDir = byColor === W ? 1 : -1
    for (const dc of [-1, 1]) {
        const pr = row + pawnDir, pc = col + dc
        if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8) {
            const p = board[pr][pc]
            if (p?.color === byColor && p.type === PAWN) return true
        }
    }
    // knight
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
        const nr = row + dr, nc = col + dc
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc]
            if (p?.color === byColor && p.type === KNIGHT) return true
        }
    }
    // king (adjacent)
    for (let dr = -1; dr <= 1; dr++)
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue
            const nr = row + dr, nc = col + dc
            if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
                const p = board[nr][nc]
                if (p?.color === byColor && p.type === KING) return true
            }
        }
    // rook / queen (straight lines)
    for (const [dr, dc] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
        let nr = row + dr, nc = col + dc
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc]
            if (p) {
                if (p.color === byColor && (p.type === ROOK || p.type === QUEEN)) return true
                break
            }
            nr += dr; nc += dc
        }
    }
    // bishop / queen (diagonals)
    for (const [dr, dc] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        let nr = row + dr, nc = col + dc
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
            const p = board[nr][nc]
            if (p) {
                if (p.color === byColor && (p.type === BISHOP || p.type === QUEEN)) return true
                break
            }
            nr += dr; nc += dc
        }
    }
    return false
}

function isInCheck(board, color) {
    const kp = findKing(board, color)
    if (!kp) return false
    return isSquareAttackedBy(board, kp[0], kp[1], color === W ? B : W)
}

/* ─── pseudo-legal move generation ─── */
function pseudoMoves(board, color, enPassant, castling) {
    const moves = []
    const dir = color === W ? -1 : 1
    const startRow = color === W ? 6 : 1

    for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
            const piece = board[r][c]
            if (!piece || piece.color !== color) continue

            const addMove = (tr, tc, extra = {}) => {
                if (tr < 0 || tr > 7 || tc < 0 || tc > 7) return
                moves.push({ from: [r, c], to: [tr, tc], piece: piece.type, ...extra })
            }

            switch (piece.type) {
                case PAWN: {
                    // forward
                    if (!board[r + dir]?.[c]) {
                        if ((color === W && r + dir === 0) || (color === B && r + dir === 7)) {
                            for (const promo of [QUEEN, ROOK, BISHOP, KNIGHT])
                                addMove(r + dir, c, { promotion: promo })
                        } else {
                            addMove(r + dir, c)
                        }
                        // double push
                        if (r === startRow && !board[r + 2 * dir]?.[c])
                            addMove(r + 2 * dir, c, { doublePush: true })
                    }
                    // captures
                    for (const dc of [-1, 1]) {
                        const tr = r + dir, tc = c + dc
                        if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue
                        const target = board[tr][tc]
                        if (target && target.color !== color) {
                            if ((color === W && tr === 0) || (color === B && tr === 7)) {
                                for (const promo of [QUEEN, ROOK, BISHOP, KNIGHT])
                                    addMove(tr, tc, { promotion: promo, capture: true })
                            } else {
                                addMove(tr, tc, { capture: true })
                            }
                        }
                        // en passant
                        if (enPassant && enPassant[0] === tr && enPassant[1] === tc)
                            addMove(tr, tc, { enPassant: true, capture: true })
                    }
                    break
                }
                case KNIGHT: {
                    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
                        const tr = r + dr, tc = c + dc
                        if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue
                        const target = board[tr][tc]
                        if (!target || target.color !== color)
                            addMove(tr, tc, target ? { capture: true } : {})
                    }
                    break
                }
                case KING: {
                    for (let dr = -1; dr <= 1; dr++)
                        for (let dc = -1; dc <= 1; dc++) {
                            if (dr === 0 && dc === 0) continue
                            const tr = r + dr, tc = c + dc
                            if (tr < 0 || tr > 7 || tc < 0 || tc > 7) continue
                            const target = board[tr][tc]
                            if (!target || target.color !== color)
                                addMove(tr, tc, target ? { capture: true } : {})
                        }
                    // castling
                    const cr = color === W ? 7 : 0
                    if (r === cr && c === 4) {
                        // king-side
                        if (castling?.[color]?.k && board[cr][5] === null && board[cr][6] === null &&
                            board[cr][7]?.type === ROOK && board[cr][7]?.color === color) {
                            if (!isInCheck(board, color) &&
                                !isSquareAttackedBy(board, cr, 5, color === W ? B : W) &&
                                !isSquareAttackedBy(board, cr, 6, color === W ? B : W)) {
                                addMove(cr, 6, { castling: 'k' })
                            }
                        }
                        // queen-side
                        if (castling?.[color]?.q && board[cr][3] === null && board[cr][2] === null && board[cr][1] === null &&
                            board[cr][0]?.type === ROOK && board[cr][0]?.color === color) {
                            if (!isInCheck(board, color) &&
                                !isSquareAttackedBy(board, cr, 3, color === W ? B : W) &&
                                !isSquareAttackedBy(board, cr, 2, color === W ? B : W)) {
                                addMove(cr, 2, { castling: 'q' })
                            }
                        }
                    }
                    break
                }
                default: {
                    // sliding pieces (rook, bishop, queen)
                    const dirs = []
                    if (piece.type === ROOK || piece.type === QUEEN)
                        dirs.push([0, 1], [0, -1], [1, 0], [-1, 0])
                    if (piece.type === BISHOP || piece.type === QUEEN)
                        dirs.push([1, 1], [1, -1], [-1, 1], [-1, -1])
                    for (const [dr, dc] of dirs) {
                        let tr = r + dr, tc = c + dc
                        while (tr >= 0 && tr < 8 && tc >= 0 && tc < 8) {
                            const target = board[tr][tc]
                            if (target) {
                                if (target.color !== color) addMove(tr, tc, { capture: true })
                                break
                            }
                            addMove(tr, tc)
                            tr += dr; tc += dc
                        }
                    }
                }
            }
        }
    }
    return moves
}

/* ─── apply move and return new state ─── */
function applyMove(board, move, enPassant, castling) {
    const nb = cloneBoard(board)
    const [fr, fc] = move.from
    const [tr, tc] = move.to
    const piece = nb[fr][fc]
    const nc = JSON.parse(JSON.stringify(castling))
    let newEnPassant = null
    let captured = nb[tr][tc]

    // en passant capture
    if (move.enPassant) {
        const epRow = piece.color === W ? tr + 1 : tr - 1
        captured = nb[epRow][tc]
        nb[epRow][tc] = null
    }

    nb[tr][tc] = piece
    nb[fr][fc] = null

    // promotion
    if (move.promotion) {
        nb[tr][tc] = { color: piece.color, type: move.promotion }
    }

    // castling move rook
    if (move.castling) {
        const cr = piece.color === W ? 7 : 0
        if (move.castling === 'k') {
            nb[cr][5] = nb[cr][7]
            nb[cr][7] = null
        } else {
            nb[cr][3] = nb[cr][0]
            nb[cr][0] = null
        }
    }

    // update castling rights
    if (piece.type === KING) {
        nc[piece.color] = { k: false, q: false }
    }
    if (piece.type === ROOK) {
        if (fr === 7 && fc === 0) nc.w.q = false
        if (fr === 7 && fc === 7) nc.w.k = false
        if (fr === 0 && fc === 0) nc.b.q = false
        if (fr === 0 && fc === 7) nc.b.k = false
    }
    // if captured rook
    if (captured?.type === ROOK) {
        if (tr === 7 && tc === 0) nc.w.q = false
        if (tr === 7 && tc === 7) nc.w.k = false
        if (tr === 0 && tc === 0) nc.b.q = false
        if (tr === 0 && tc === 7) nc.b.k = false
    }

    // double pawn push -> en passant square
    if (move.doublePush) {
        newEnPassant = [(fr + tr) / 2, fc]
    }

    return { board: nb, enPassant: newEnPassant, castling: nc, captured }
}

/* ─── legal moves (filter out those leaving king in check) ─── */
function legalMoves(board, color, enPassant, castling) {
    const pm = pseudoMoves(board, color, enPassant, castling)
    return pm.filter(move => {
        const { board: nb } = applyMove(board, move, enPassant, castling)
        return !isInCheck(nb, color)
    })
}

/* ─── check game end conditions ─── */
function getGameStatus(board, color, enPassant, castling) {
    const moves = legalMoves(board, color, enPassant, castling)
    if (moves.length === 0) {
        if (isInCheck(board, color)) return 'checkmate'
        return 'stalemate'
    }
    if (isInCheck(board, color)) return 'check'
    // insufficient material
    const pieces = []
    for (let r = 0; r < 8; r++)
        for (let c = 0; c < 8; c++)
            if (board[r][c]) pieces.push(board[r][c])
    if (pieces.length === 2) return 'draw-insufficient'
    if (pieces.length === 3) {
        const extra = pieces.find(p => p.type !== KING)
        if (extra && (extra.type === BISHOP || extra.type === KNIGHT)) return 'draw-insufficient'
    }
    return 'playing'
}

/* ─── sound effects via Web Audio ─── */
function playSound(type) {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)()
        const osc = ctx.createOscillator()
        const gain = ctx.createGain()
        osc.connect(gain)
        gain.connect(ctx.destination)
        gain.gain.value = 0.08

        switch (type) {
            case 'move':
                osc.frequency.value = 600
                osc.type = 'sine'
                gain.gain.setValueAtTime(0.08, ctx.currentTime)
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08)
                osc.start(ctx.currentTime)
                osc.stop(ctx.currentTime + 0.08)
                break
            case 'capture':
                osc.frequency.value = 300
                osc.type = 'sawtooth'
                gain.gain.setValueAtTime(0.1, ctx.currentTime)
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.15)
                osc.start(ctx.currentTime)
                osc.stop(ctx.currentTime + 0.15)
                break
            case 'check':
                osc.frequency.value = 880
                osc.type = 'square'
                gain.gain.setValueAtTime(0.12, ctx.currentTime)
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3)
                osc.start(ctx.currentTime)
                osc.stop(ctx.currentTime + 0.3)
                break
            case 'checkmate':
                osc.frequency.value = 220
                osc.type = 'sawtooth'
                gain.gain.setValueAtTime(0.15, ctx.currentTime)
                gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6)
                osc.start(ctx.currentTime)
                osc.stop(ctx.currentTime + 0.6)
                // second tone
                setTimeout(() => {
                    try {
                        const osc2 = ctx.createOscillator()
                        const g2 = ctx.createGain()
                        osc2.connect(g2); g2.connect(ctx.destination)
                        osc2.frequency.value = 165
                        osc2.type = 'sawtooth'
                        g2.gain.setValueAtTime(0.15, ctx.currentTime)
                        g2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.8)
                        osc2.start(ctx.currentTime)
                        osc2.stop(ctx.currentTime + 0.8)
                    } catch { /* audio not available */ }
                }, 300)
                break
        }
    } catch { /* audio not available */ }
}

/* ─── format time ─── */
function formatTime(seconds) {
    if (seconds <= 0) return '0:00'
    const m = Math.floor(seconds / 60)
    const s = Math.floor(seconds % 60)
    return `${m}:${s.toString().padStart(2, '0')}`
}

function formatElapsed(seconds) {
    const h = Math.floor(seconds / 3600)
    const m = Math.floor((seconds % 3600) / 60)
    const s = Math.floor(seconds % 60)
    if (h > 0) return `${h}h ${m}m ${s}s`
    if (m > 0) return `${m}m ${s}s`
    return `${s}s`
}

/* ─── col/row labels ─── */
const COL_LABELS = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h']

/* ═══════════════════════════════════════════════════════════════ */
/*                       MAIN COMPONENT                          */
/* ═══════════════════════════════════════════════════════════════ */

export default function ChessInCall({
    sendGameMessage,
    registerMessageHandler,
    initiator,
    timeControl, // seconds, 0 = unlimited
    myName,
    peerName,
    onClose,
    embedded = false,
}) {
    const myColor = initiator ? W : B
    const oppColor = myColor === W ? B : W

    /* ── game state ── */
    const [board, setBoard] = useState(initialBoard)
    const [turn, setTurn] = useState(W)
    const [enPassant, setEnPassant] = useState(null)
    const [castling, setCastling] = useState({ w: { k: true, q: true }, b: { k: true, q: true } })
    const [gameStatus, setGameStatus] = useState('playing') // playing|check|checkmate|stalemate|draw-insufficient|resigned|timeout
    const [winner, setWinner] = useState(null) // 'w'|'b'|'draw'|null
    const [moveHistory, setMoveHistory] = useState([])
    const [capturedPieces, setCapturedPieces] = useState({ w: [], b: [] }) // pieces captured BY each color

    /* ── selection & highlighting ── */
    const [selectedSquare, setSelectedSquare] = useState(null)
    const [possibleMoves, setPossibleMoves] = useState([])
    const [lastMove, setLastMove] = useState(null)
    const [kingInCheck, setKingInCheck] = useState(null) // [r,c] or null

    /* ── promotion ── */
    const [promotionPending, setPromotionPending] = useState(null) // { move, availablePromotions }

    /* ── timers ── */
    const [whiteTime, setWhiteTime] = useState(timeControl || 0)
    const [blackTime, setBlackTime] = useState(timeControl || 0)
    const [gameStartTime] = useState(Date.now())
    const [elapsedTime, setElapsedTime] = useState(0)
    const [moveCount, setMoveCount] = useState(0)
    const timerRef = useRef(null)
    const boardAreaRef = useRef(null)
    const [boardSize, setBoardSize] = useState(0)

    /* ── refs for handler closure ── */
    const boardRef = useRef(board)
    const turnRef = useRef(turn)
    const enPassantRef = useRef(enPassant)
    const castlingRef = useRef(castling)
    const gameStatusRef = useRef(gameStatus)
    boardRef.current = board
    turnRef.current = turn
    enPassantRef.current = enPassant
    castlingRef.current = castling
    gameStatusRef.current = gameStatus

    /* ── derived ── */
    const isMyTurn = turn === myColor
    const isGameOver = ['checkmate', 'stalemate', 'draw-insufficient', 'resigned', 'timeout'].includes(gameStatus)
    const boardDisplay = useMemo(() => myColor === B ? board.map(r => [...r].reverse()).reverse() : board, [board, myColor])

    /* ── responsive board sizing ── */
    useEffect(() => {
        const el = boardAreaRef.current
        if (!el) return
        const measure = () => {
            const { width, height } = el.getBoundingClientRect()
            // Reserve space for player info bars above & below the board (~28px each)
            const availH = height - 56
            const availW = width - 16 // 8px padding each side
            const size = Math.max(0, Math.floor(Math.min(availW, availH)))
            setBoardSize(size)
        }
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    const pieceFontSize = boardSize > 0 ? Math.max(12, Math.floor(boardSize / 8 * 0.65)) : (embedded ? 20 : 30)

    /* ── timer tick ── */
    useEffect(() => {
        if (isGameOver || !timeControl) return
        timerRef.current = setInterval(() => {
            setElapsedTime(Math.floor((Date.now() - gameStartTime) / 1000))
            if (turn === W) {
                setWhiteTime(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current)
                        setGameStatus('timeout')
                        setWinner(B)
                        sendGameMessage({ type: 'chessTimeout', loser: W })
                        playSound('checkmate')
                        return 0
                    }
                    return prev - 1
                })
            } else {
                setBlackTime(prev => {
                    if (prev <= 1) {
                        clearInterval(timerRef.current)
                        setGameStatus('timeout')
                        setWinner(W)
                        sendGameMessage({ type: 'chessTimeout', loser: B })
                        playSound('checkmate')
                        return 0
                    }
                    return prev - 1
                })
            }
        }, 1000)
        return () => clearInterval(timerRef.current)
    }, [turn, isGameOver, timeControl, gameStartTime])

    /* ── elapsed timer (for unlimited) ── */
    useEffect(() => {
        if (isGameOver) return
        const iv = setInterval(() => {
            setElapsedTime(Math.floor((Date.now() - gameStartTime) / 1000))
        }, 1000)
        return () => clearInterval(iv)
    }, [isGameOver, gameStartTime])

    /* ── check highlighting ── */
    useEffect(() => {
        if (isInCheck(board, turn)) {
            setKingInCheck(findKing(board, turn))
        } else {
            setKingInCheck(null)
        }
    }, [board, turn])

    /* ── process a move (shared between local and remote) ── */
    const processMove = useCallback((move, _isLocal) => {
        const curBoard = boardRef.current
        const curEnPassant = enPassantRef.current
        const curCastling = castlingRef.current
        const result = applyMove(curBoard, move, curEnPassant, curCastling)

        setBoard(result.board)
        setEnPassant(result.enPassant)
        setCastling(result.castling)
        setLastMove({ from: move.from, to: move.to })
        setSelectedSquare(null)
        setPossibleMoves([])
        setMoveCount(prev => prev + 1)

        // track captured pieces
        if (result.captured) {
            setCapturedPieces(prev => {
                const capturer = curBoard[move.from[0]][move.from[1]].color
                return {
                    ...prev,
                    [capturer]: [...prev[capturer], result.captured],
                }
            })
            playSound('capture')
        } else {
            playSound('move')
        }

        // add to move history
        const piece = curBoard[move.from[0]][move.from[1]]
        const notation = getMoveNotation(piece, move, result.captured, result.board)
        setMoveHistory(prev => [...prev, notation])

        // check game status after move
        const nextTurn = turnRef.current === W ? B : W
        setTurn(nextTurn)

        const status = getGameStatus(result.board, nextTurn, result.enPassant, result.castling)
        if (status === 'checkmate') {
            setGameStatus('checkmate')
            setWinner(turnRef.current) // the player who just moved wins
            playSound('checkmate')
        } else if (status === 'stalemate' || status === 'draw-insufficient') {
            setGameStatus(status)
            setWinner('draw')
            playSound('checkmate')
        } else if (status === 'check') {
            setGameStatus('check')
            playSound('check')
        } else {
            setGameStatus('playing')
        }
    }, [])

    /* ── message handler ── */
    useEffect(() => {
        const handler = (msg) => {
            if (gameStatusRef.current === 'checkmate' || gameStatusRef.current === 'resigned' || gameStatusRef.current === 'timeout') return

            if (msg.type === 'chessMove') {
                const move = {
                    from: msg.from,
                    to: msg.to,
                    piece: msg.piece,
                    ...(msg.promotion && { promotion: msg.promotion }),
                    ...(msg.enPassant && { enPassant: true }),
                    ...(msg.castling && { castling: msg.castling }),
                    ...(msg.doublePush && { doublePush: true }),
                    ...(msg.capture && { capture: true }),
                }
                processMove(move, false)
            }

            if (msg.type === 'chessResign') {
                setGameStatus('resigned')
                setWinner(myColor) // opponent resigned, I win
                playSound('checkmate')
            }

            if (msg.type === 'chessTimeout') {
                if (msg.loser === myColor) {
                    setWinner(oppColor)
                } else {
                    setWinner(myColor)
                }
                setGameStatus('timeout')
                playSound('checkmate')
            }
        }
        registerMessageHandler(handler)
        return () => registerMessageHandler(null)
    }, [myColor, oppColor, processMove, registerMessageHandler])

    /* ── get move notation (simple algebraic) ── */
    function getMoveNotation(piece, move, captured, resultBoard) {
        if (move.castling === 'k') return 'O-O'
        if (move.castling === 'q') return 'O-O-O'
        let n = ''
        if (piece.type !== PAWN) n += PIECE_UNICODE[piece.color + piece.type] || piece.type.toUpperCase()
        if (captured || move.capture) {
            if (piece.type === PAWN) n += COL_LABELS[move.from[1]]
            n += '×'
        }
        n += COL_LABELS[move.to[1]] + (8 - move.to[0])
        if (move.promotion) n += '=' + move.promotion.toUpperCase()
        // check/checkmate
        const nextTurn = piece.color === W ? B : W
        if (isInCheck(resultBoard, nextTurn)) {
            const status = getGameStatus(resultBoard, nextTurn, null, castlingRef.current)
            n += status === 'checkmate' ? '#' : '+'
        }
        return n
    }

    /* ── handle square click ── */
    const handleSquareClick = (displayRow, displayCol) => {
        if (isGameOver || !isMyTurn || promotionPending) return

        // translate display coords to real coords
        let r = displayRow, c = displayCol
        if (myColor === B) {
            r = 7 - displayRow
            c = 7 - displayCol
        }

        const piece = board[r][c]

        // if clicking a possible move destination
        if (selectedSquare) {
            const move = possibleMoves.find(m => m.to[0] === r && m.to[1] === c)
            if (move) {
                // check if promotion
                if (move.piece === PAWN && ((myColor === W && r === 0) || (myColor === B && r === 7))) {
                    setPromotionPending({ ...move, to: [r, c] })
                    return
                }
                executeMove(move)
                return
            }
        }

        // if clicking own piece, select it
        if (piece && piece.color === myColor) {
            setSelectedSquare([r, c])
            const moves = legalMoves(board, myColor, enPassant, castling)
                .filter(m => m.from[0] === r && m.from[1] === c)
            setPossibleMoves(moves)
        } else {
            setSelectedSquare(null)
            setPossibleMoves([])
        }
    }

    const executeMove = (move) => {
        processMove(move, true)
        sendGameMessage({
            type: 'chessMove',
            from: move.from,
            to: move.to,
            piece: move.piece,
            ...(move.promotion && { promotion: move.promotion }),
            ...(move.enPassant && { enPassant: true }),
            ...(move.castling && { castling: move.castling }),
            ...(move.doublePush && { doublePush: true }),
            ...(move.capture && { capture: true }),
        })
    }

    const handlePromotion = (promoType) => {
        if (!promotionPending) return
        const move = { ...promotionPending, promotion: promoType }
        setPromotionPending(null)
        executeMove(move)
    }

    const handleResign = () => {
        setGameStatus('resigned')
        setWinner(oppColor)
        sendGameMessage({ type: 'chessResign' })
        playSound('checkmate')
    }

    const handleClose = () => {
        sendGameMessage({ type: 'gameEnd' })
        onClose()
    }

    /* ── helper: is square a possible move target ── */
    const isPossibleTarget = (r, c) => {
        let realR = r, realC = c
        if (myColor === B) { realR = 7 - r; realC = 7 - c }
        return possibleMoves.some(m => m.to[0] === realR && m.to[1] === realC)
    }

    const isPossibleCapture = (r, c) => {
        let realR = r, realC = c
        if (myColor === B) { realR = 7 - r; realC = 7 - c }
        return possibleMoves.some(m => m.to[0] === realR && m.to[1] === realC && (m.capture || m.enPassant))
    }

    const isSelected = (r, c) => {
        if (!selectedSquare) return false
        let realR = r, realC = c
        if (myColor === B) { realR = 7 - r; realC = 7 - c }
        return selectedSquare[0] === realR && selectedSquare[1] === realC
    }

    const isLastMoveSquare = (r, c) => {
        if (!lastMove) return false
        let realR = r, realC = c
        if (myColor === B) { realR = 7 - r; realC = 7 - c }
        return (lastMove.from[0] === realR && lastMove.from[1] === realC) ||
            (lastMove.to[0] === realR && lastMove.to[1] === realC)
    }

    const isKingCheck = (r, c) => {
        if (!kingInCheck) return false
        let realR = r, realC = c
        if (myColor === B) { realR = 7 - r; realC = 7 - c }
        return kingInCheck[0] === realR && kingInCheck[1] === realC
    }

    /* ── material advantage ── */
    const materialScore = useMemo(() => {
        let wScore = 0, bScore = 0
        for (let r = 0; r < 8; r++)
            for (let c = 0; c < 8; c++) {
                const p = board[r][c]
                if (p) {
                    const v = PIECE_VALUES[p.type] || 0
                    if (p.color === W) wScore += v
                    else bScore += v
                }
            }
        return { w: wScore, b: bScore, diff: wScore - bScore }
    }, [board])

    /* ── captured pieces display ── */
    const renderCaptured = (byColor) => {
        const pieces = capturedPieces[byColor] || []
        if (pieces.length === 0) return null
        const sorted = [...pieces].sort((a, b2) => (PIECE_VALUES[b2.type] || 0) - (PIECE_VALUES[a.type] || 0))
        return (
            <div className="flex flex-wrap gap-0.5">
                {sorted.map((p, i) => (
                    <span key={i} className="text-xs opacity-70">
                        {PIECE_UNICODE[p.color + p.type]}
                    </span>
                ))}
            </div>
        )
    }

    /* ── time control label ── */
    const timeLabel = timeControl
        ? timeControl < 60 ? `${timeControl}s` : timeControl < 3600 ? `${timeControl / 60}min` : `${timeControl / 3600}h`
        : 'Unlimited'

    /* ── status text ── */
    const statusText = (() => {
        if (gameStatus === 'checkmate') return winner === myColor ? '♛ Checkmate — You win!' : '♛ Checkmate — You lose'
        if (gameStatus === 'stalemate') return '½ Stalemate — Draw'
        if (gameStatus === 'draw-insufficient') return '½ Insufficient material — Draw'
        if (gameStatus === 'resigned') return winner === myColor ? '🏳️ Opponent resigned — You win!' : '🏳️ You resigned'
        if (gameStatus === 'timeout') return winner === myColor ? '⏱️ Opponent ran out of time — You win!' : '⏱️ Time\'s up — You lose'
        if (gameStatus === 'check') return isMyTurn ? '⚠️ You are in check!' : `⚠️ ${peerName || 'Opponent'} is in check!`
        return isMyTurn ? 'Your turn' : `${peerName || 'Opponent'}'s turn`
    })()

    const panelClass = embedded
        ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800'
        : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

    return (
        <div className={panelClass}>
            {/* ── CSS for the chess component ── */}
            <style>{`
        @keyframes chess-pulse-check {
          0%, 100% { box-shadow: inset 0 0 0 2px #ef4444, 0 0 12px rgba(239,68,68,0.5); }
          50% { box-shadow: inset 0 0 0 3px #ef4444, 0 0 20px rgba(239,68,68,0.7); }
        }
        @keyframes chess-fade-in {
          from { opacity: 0; transform: scale(0.95); }
          to { opacity: 1; transform: scale(1); }
        }
        @keyframes chess-piece-drop {
          0% { transform: scale(1.3); opacity: 0.7; }
          60% { transform: scale(0.95); }
          100% { transform: scale(1); opacity: 1; }
        }
        .chess-check-glow {
          animation: chess-pulse-check 1s ease-in-out infinite;
          background: radial-gradient(circle, rgba(239,68,68,0.35) 0%, transparent 70%) !important;
        }
        .chess-square-light { background: #e8dcc8; }
        .chess-square-dark { background: #b58863; }
        .chess-square-selected { background: rgba(255,255,100,0.45) !important; }
        .chess-square-last-move { background: rgba(255,255,100,0.2) !important; }
        .chess-square-possible {
          position: relative;
        }
        .chess-square-possible::after {
          content: '';
          position: absolute;
          width: 28%;
          height: 28%;
          border-radius: 50%;
          background: rgba(0,0,0,0.18);
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          pointer-events: none;
        }
        .chess-square-capture {
          position: relative;
        }
        .chess-square-capture::after {
          content: '';
          position: absolute;
          width: 85%;
          height: 85%;
          border-radius: 50%;
          border: 3px solid rgba(0,0,0,0.18);
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          pointer-events: none;
        }
        .chess-piece {
          cursor: pointer;
          user-select: none;
          text-shadow: 0 1px 3px rgba(0,0,0,0.3);
          transition: transform 0.1s ease;
          filter: drop-shadow(0 1px 2px rgba(0,0,0,0.25));
        }
        .chess-piece:hover {
          transform: scale(1.08);
        }
        .chess-piece-drop {
          animation: chess-piece-drop 0.2s ease;
        }
        .chess-board-container {
          animation: chess-fade-in 0.3s ease;
        }
        .chess-timer-active {
          background: linear-gradient(135deg, #16a34a, #15803d);
          box-shadow: 0 0 8px rgba(22,163,74,0.4);
        }
        .chess-timer-low {
          background: linear-gradient(135deg, #dc2626, #b91c1c);
          animation: chess-pulse-check 1s ease-in-out infinite;
        }
        .chess-timer-inactive {
          background: rgba(255,255,255,0.08);
        }
        .chess-promo-overlay {
          animation: chess-fade-in 0.15s ease;
        }
        .chess-status-bar {
          background: linear-gradient(135deg, rgba(255,255,255,0.06), rgba(255,255,255,0.02));
          border: 1px solid rgba(255,255,255,0.08);
        }
        .chess-move-list::-webkit-scrollbar { width: 4px; }
        .chess-move-list::-webkit-scrollbar-track { background: transparent; }
        .chess-move-list::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.15); border-radius: 2px; }
      `}</style>

            {/* ── HEADER ── */}
            <div className={`flex items-center justify-between gap-2 px-2 ${embedded ? 'py-1.5' : 'py-2 mb-2'}`}>
                <div className="flex items-center gap-2">
                    <Crown className={`${embedded ? 'w-4 h-4' : 'w-5 h-5'} text-amber-400`} />
                    <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Chess</h2>
                    <span className="text-[10px] text-gray-500 bg-white/5 px-1.5 py-0.5 rounded">{timeLabel}</span>
                </div>
                <div className="flex items-center gap-1.5">
                    {!isGameOver && (
                        <button
                            type="button"
                            onClick={handleResign}
                            className="flex items-center gap-1 py-1 px-2.5 rounded-lg bg-red-600/80 text-white hover:bg-red-600 text-xs font-medium transition-colors"
                            title="Resign"
                        >
                            <Flag className="w-3 h-3" />
                            Resign
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={handleClose}
                        className="py-1 px-2.5 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-xs font-medium transition-colors"
                    >
                        {isGameOver ? 'Done' : 'Stop'}
                    </button>
                    {!embedded && (
                        <button type="button" onClick={handleClose} className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors">
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* ── GAME INFO BAR ── */}
            <div className={`chess-status-bar rounded-lg px-2 py-1.5 mx-2 mb-1.5 flex items-center justify-between text-xs ${gameStatus === 'check' ? 'border-red-500/40' :
                gameStatus === 'checkmate' ? 'border-amber-500/40' : ''
                }`}>
                <div className="flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-gray-400" />
                    <span className="text-gray-400">{formatElapsed(elapsedTime)}</span>
                    <span className="text-gray-600">·</span>
                    <span className="text-gray-400">Move {Math.ceil((moveCount + 1) / 2)}</span>
                </div>
                <div className={`font-medium ${gameStatus === 'check' ? 'text-red-400' :
                    isGameOver ? 'text-amber-400' :
                        isMyTurn ? 'text-emerald-400' : 'text-gray-400'
                    }`}>
                    {statusText}
                </div>
            </div>

            {/* ── MAIN AREA ── */}
            <div ref={boardAreaRef} className="flex-1 flex flex-col items-center justify-center min-h-0 p-2 chess-board-container">
                {/* opponent info + timer (top) */}
                <div className="w-full flex items-center justify-between mb-1" style={boardSize > 0 ? { maxWidth: boardSize } : {}}>
                    <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${oppColor === W ? 'bg-gray-200 text-gray-800' : 'bg-gray-700 text-gray-200'
                            }`}>
                            {(peerName || 'O')[0].toUpperCase()}
                        </div>
                        <span className="text-gray-300 text-xs truncate">{peerName || 'Opponent'}</span>
                        {renderCaptured(oppColor)}
                        {materialScore.diff !== 0 && (
                            <span className="text-[10px] text-gray-500">
                                {(oppColor === W ? materialScore.diff : -materialScore.diff) > 0
                                    ? `+${oppColor === W ? materialScore.diff : -materialScore.diff}`
                                    : ''}
                            </span>
                        )}
                    </div>
                    {timeControl > 0 && (
                        <div className={`px-2 py-0.5 rounded text-xs font-mono font-bold text-white ${turn === oppColor
                            ? ((oppColor === W ? whiteTime : blackTime) <= 30 ? 'chess-timer-low' : 'chess-timer-active')
                            : 'chess-timer-inactive'
                            }`}>
                            {formatTime(oppColor === W ? whiteTime : blackTime)}
                        </div>
                    )}
                </div>

                {/* ── CHESS BOARD ── */}
                <div className="relative w-full aspect-square" style={boardSize > 0 ? { maxWidth: boardSize, maxHeight: boardSize } : {}}>
                    <div className="grid grid-cols-8 w-full h-full rounded-lg overflow-hidden shadow-lg shadow-black/30 border border-white/10">
                        {boardDisplay.map((row, displayRow) =>
                            row.map((cell, displayCol) => {
                                const isLight = (displayRow + displayCol) % 2 === 0
                                const selected = isSelected(displayRow, displayCol)
                                const isTarget = isPossibleTarget(displayRow, displayCol)
                                const isCapture = isPossibleCapture(displayRow, displayCol)
                                const isLast = isLastMoveSquare(displayRow, displayCol)
                                const isCheck = isKingCheck(displayRow, displayCol)

                                let squareClasses = isLight ? 'chess-square-light' : 'chess-square-dark'
                                if (selected) squareClasses += ' chess-square-selected'
                                else if (isLast) squareClasses += ' chess-square-last-move'
                                if (isCheck) squareClasses += ' chess-check-glow'
                                if (isTarget && !cell) squareClasses += ' chess-square-possible'
                                if (isCapture && cell) squareClasses += ' chess-square-capture'

                                // col/row labels
                                const showColLabel = displayRow === 7
                                const showRowLabel = displayCol === 0
                                const colLabel = myColor === W ? COL_LABELS[displayCol] : COL_LABELS[7 - displayCol]
                                const rowLabel = myColor === W ? (8 - displayRow).toString() : (displayRow + 1).toString()

                                return (
                                    <button
                                        key={`${displayRow}-${displayCol}`}
                                        type="button"
                                        onClick={() => handleSquareClick(displayRow, displayCol)}
                                        className={`relative aspect-square flex items-center justify-center ${squareClasses} transition-colors duration-100`}
                                        style={{ cursor: isGameOver ? 'default' : 'pointer' }}
                                    >
                                        {cell && (
                                            <span className="chess-piece leading-none" style={{ fontSize: pieceFontSize }}>
                                                {PIECE_UNICODE[cell.color + cell.type]}
                                            </span>
                                        )}
                                        {showRowLabel && (
                                            <span className={`absolute top-0.5 left-0.5 text-[8px] font-bold ${isLight ? 'text-[#b58863]' : 'text-[#e8dcc8]'} opacity-60 leading-none`}>
                                                {rowLabel}
                                            </span>
                                        )}
                                        {showColLabel && (
                                            <span className={`absolute bottom-0 right-0.5 text-[8px] font-bold ${isLight ? 'text-[#b58863]' : 'text-[#e8dcc8]'} opacity-60 leading-none`}>
                                                {colLabel}
                                            </span>
                                        )}
                                    </button>
                                )
                            })
                        )}
                    </div>

                    {/* ── PROMOTION DIALOG ── */}
                    {promotionPending && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-lg chess-promo-overlay z-10">
                            <div className="bg-gray-800 rounded-xl p-3 shadow-2xl border border-white/10">
                                <p className="text-white text-xs font-medium mb-2 text-center">Promote pawn to:</p>
                                <div className="flex gap-2">
                                    {[QUEEN, ROOK, BISHOP, KNIGHT].map(type => (
                                        <button
                                            key={type}
                                            type="button"
                                            onClick={() => handlePromotion(type)}
                                            className="w-10 h-10 rounded-lg bg-white/10 hover:bg-white/20 border border-white/10 flex items-center justify-center text-2xl transition-all hover:scale-110"
                                        >
                                            {PIECE_UNICODE[myColor + type]}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* my info + timer (bottom) */}
                <div className="w-full flex items-center justify-between mt-1" style={boardSize > 0 ? { maxWidth: boardSize } : {}}>
                    <div className="flex items-center gap-2 min-w-0">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${myColor === W ? 'bg-gray-200 text-gray-800' : 'bg-gray-700 text-gray-200'
                            }`}>
                            {(myName || 'Y')[0].toUpperCase()}
                        </div>
                        <span className="text-gray-300 text-xs truncate">{myName || 'You'}</span>
                        {renderCaptured(myColor)}
                        {materialScore.diff !== 0 && (
                            <span className="text-[10px] text-gray-500">
                                {(myColor === W ? materialScore.diff : -materialScore.diff) > 0
                                    ? `+${myColor === W ? materialScore.diff : -materialScore.diff}`
                                    : ''}
                            </span>
                        )}
                    </div>
                    {timeControl > 0 && (
                        <div className={`px-2 py-0.5 rounded text-xs font-mono font-bold text-white ${turn === myColor
                            ? ((myColor === W ? whiteTime : blackTime) <= 30 ? 'chess-timer-low' : 'chess-timer-active')
                            : 'chess-timer-inactive'
                            }`}>
                            {formatTime(myColor === W ? whiteTime : blackTime)}
                        </div>
                    )}
                </div>
            </div>

            {/* ── MOVE HISTORY ── */}
            {moveHistory.length > 0 && (
                <div className="mx-2 mb-2">
                    <div className="chess-move-list flex flex-wrap gap-x-1 gap-y-0.5 max-h-12 overflow-y-auto bg-white/5 rounded-lg px-2 py-1">
                        {moveHistory.map((move, i) => (
                            <span key={i} className="text-[10px] text-gray-400">
                                {i % 2 === 0 && <span className="text-gray-500 mr-0.5">{Math.floor(i / 2) + 1}.</span>}
                                <span className={`${i === moveHistory.length - 1 ? 'text-white font-medium' : ''}`}>{move}</span>
                            </span>
                        ))}
                    </div>
                </div>
            )}

            {/* ── GAME OVER OVERLAY ── */}
            {isGameOver && (
                <div className="mx-2 mb-2 rounded-xl bg-gradient-to-br from-gray-800 to-gray-900 border border-white/10 p-3 text-center chess-promo-overlay">
                    <div className="text-2xl mb-1">
                        {winner === myColor ? '🎉' : winner === 'draw' ? '🤝' : '😔'}
                    </div>
                    <h3 className={`font-bold text-sm mb-0.5 ${winner === myColor ? 'text-emerald-400' : winner === 'draw' ? 'text-amber-400' : 'text-red-400'
                        }`}>
                        {winner === myColor ? 'Victory!' : winner === 'draw' ? 'Draw' : 'Defeat'}
                    </h3>
                    <p className="text-gray-400 text-[11px] mb-2">{statusText}</p>
                    <div className="flex items-center justify-center gap-3 text-xs text-gray-400 mb-2">
                        <span>⏱ {formatElapsed(elapsedTime)}</span>
                        <span>📋 {moveCount} moves</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleClose}
                        className="w-full py-2 rounded-lg bg-gradient-to-r from-[#e94560] to-[#c73e54] text-white font-medium hover:opacity-90 text-sm transition-opacity"
                    >
                        {embedded ? 'Done' : 'Close'}
                    </button>
                </div>
            )}
        </div>
    )
}
