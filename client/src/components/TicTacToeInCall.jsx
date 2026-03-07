import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

const EMPTY_BOARD = [['', '', ''], ['', '', ''], ['', '', '']]

function getWinner(board) {
  const lines = [
    [[0, 0], [0, 1], [0, 2]],
    [[1, 0], [1, 1], [1, 2]],
    [[2, 0], [2, 1], [2, 2]],
    [[0, 0], [1, 0], [2, 0]],
    [[0, 1], [1, 1], [2, 1]],
    [[0, 2], [1, 2], [2, 2]],
    [[0, 0], [1, 1], [2, 2]],
    [[0, 2], [1, 1], [2, 0]],
  ]
  for (const [[r, c], [r2, c2], [r3, c3]] of lines) {
    const a = board[r][c]
    if (a && a === board[r2][c2] && a === board[r3][c3]) return a
  }
  const filled = board.every((row) => row.every((cell) => cell !== ''))
  return filled ? 'draw' : null
}

export default function TicTacToeInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  roundsTotal,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const mySymbol = initiator ? 'x' : 'o'
  const [roundCurrent, setRoundCurrent] = useState(1)
  const [scores, setScores] = useState({ me: 0, opponent: 0, draws: 0 })
  const [board, setBoard] = useState(() => EMPTY_BOARD.map((row) => [...row]))
  const [currentTurn, setCurrentTurn] = useState('x')
  const [status, setStatus] = useState('playing') // playing | roundOver | matchOver
  const [roundWinner, setRoundWinner] = useState(null)
  const roundCurrentRef = useRef(1)
  const moveInProgressRef = useRef(false)
  roundCurrentRef.current = roundCurrent

  useEffect(() => {
    if (currentTurn !== mySymbol) moveInProgressRef.current = false
  }, [currentTurn, mySymbol])

  const resetBoard = useCallback(() => {
    moveInProgressRef.current = false
    setBoard(EMPTY_BOARD.map((row) => [...row]))
    setCurrentTurn('x')
    setRoundWinner(null)
  }, [])

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'gameMove') {
        const { row, col } = msg
        if (typeof row !== 'number' || typeof col !== 'number' || row < 0 || row > 2 || col < 0 || col > 2) return
        setBoard((prev) => {
          const next = prev.map((r) => [...r])
          if (next[row][col] !== '') return prev
          next[row][col] = currentTurn
          const winner = getWinner(next)
          if (winner) {
            setRoundWinner(winner)
            setScores((s) => {
              const n = { ...s }
              if (winner === 'draw') n.draws += 1
              else if (winner === mySymbol) n.me += 1
              else n.opponent += 1
              return n
            })
            setStatus('roundOver')
          } else {
            setCurrentTurn((t) => (t === 'x' ? 'o' : 'x'))
          }
          return next
        })
      }
      if (msg.type === 'gameOver') {
        const winner = msg.winner
        setRoundWinner(winner)
        setScores((s) => {
          const next = { ...s }
          if (winner === 'draw') next.draws += 1
          else if (winner === mySymbol) next.me += 1
          else next.opponent += 1
          return next
        })
        setStatus('roundOver')
      }
      if (msg.type === 'gameNextRound') {
        const nextRound = msg.round
        if (typeof nextRound !== 'number' || nextRound <= roundCurrentRef.current) return
        setRoundCurrent(nextRound)
        resetBoard()
        setStatus('playing')
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [mySymbol, currentTurn, resetBoard, registerMessageHandler])

  const handleCellClick = (row, col) => {
    if (moveInProgressRef.current || status !== 'playing' || board[row][col] !== '' || currentTurn !== mySymbol) return
    moveInProgressRef.current = true
    const nextBoard = board.map((r) => [...r])
    nextBoard[row][col] = mySymbol
    setBoard(nextBoard)
    setCurrentTurn(mySymbol === 'x' ? 'o' : 'x')
    sendGameMessage({ type: 'gameMove', row, col })

    const winner = getWinner(nextBoard)
    if (winner) {
      setRoundWinner(winner)
      setScores((s) => {
        const next = { ...s }
        if (winner === 'draw') next.draws += 1
        else if (winner === mySymbol) next.me += 1
        else next.opponent += 1
        return next
      })
      setStatus('roundOver')
      sendGameMessage({ type: 'gameOver', winner })
    }
  }

  const handleNextRound = () => {
    if (roundCurrent >= roundsTotal) {
      setStatus('matchOver')
      return
    }
    const nextRound = roundCurrent + 1
    setRoundCurrent(nextRound)
    resetBoard()
    setStatus('playing')
    sendGameMessage({ type: 'gameNextRound', round: nextRound })
  }

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const isMyTurn = currentTurn === mySymbol
  const roundDone = status === 'roundOver' || status === 'matchOver'

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Tic Tac Toe</h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleClose} className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors" title="Cancel and notify other player">Stop game</button>
          {!embedded && (
            <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors" title="Close game">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className={`flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{myName || 'You'}</p>
          <p className={`text-[#667eea] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.me}</p>
        </div>
        <div className="text-center">
          <p className="text-[0.6rem] uppercase text-gray-400">Round</p>
          <p className={`text-white font-mono font-bold ${embedded ? 'text-sm' : ''}`}>{roundCurrent} / {roundsTotal}</p>
          {scores.draws > 0 && <p className="text-gray-400 text-[10px]">Draws: {scores.draws}</p>}
        </div>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className={`text-[#f5576c] font-mono ${embedded ? 'text-sm' : 'text-base'}`}>{scores.opponent}</p>
        </div>
      </div>

      {!roundDone && (
        <p className="text-center text-gray-400 text-sm mb-2">
          {isMyTurn ? (
            <span className="text-[#667eea] font-medium">Your turn ({mySymbol.toUpperCase()})</span>
          ) : (
            <span>{(peerName || 'Opponent')}&apos;s turn</span>
          )}
        </p>
      )}

      <div className={`flex flex-col items-center justify-center min-h-0 ${embedded ? 'flex-1' : 'flex-1'}`}>
        <div className={`grid grid-cols-3 gap-1 w-full bg-white/5 rounded-lg p-1.5 ${embedded ? 'max-w-[140px] aspect-square' : 'max-w-[260px] aspect-square'}`}>
          {board.map((row, r) =>
            row.map((cell, c) => (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleCellClick(r, c)}
                disabled={roundDone || !isMyTurn || cell !== ''}
                className={`aspect-square rounded-md bg-white/10 border border-white/20 flex items-center justify-center font-bold transition-all hover:bg-white/20 disabled:opacity-70 disabled:cursor-default focus:outline-none focus:ring-2 focus:ring-[#e94560] ${embedded ? 'text-lg' : 'text-2xl'}`}
              >
                {cell === 'x' && <span className="text-[#667eea]">×</span>}
                {cell === 'o' && <span className="text-[#f5576c]">○</span>}
              </button>
            ))
          )}
        </div>

        {status === 'roundOver' && (
          <div className={`text-center ${embedded ? 'mt-2' : 'mt-4'}`}>
            <p className={`text-white font-semibold ${embedded ? 'text-xs mb-1' : 'mb-2'}`}>
              {roundWinner === 'draw'
                ? 'Draw!'
                : roundWinner === mySymbol
                  ? 'You won this round!'
                  : `${peerName} won this round`}
            </p>
            {roundCurrent < roundsTotal ? (
              <button
                type="button"
                onClick={handleNextRound}
                className={`rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors ${embedded ? 'px-3 py-1.5 text-xs' : 'px-5 py-2'}`}
              >
                Next round
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setStatus('matchOver')}
                className={`rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors ${embedded ? 'px-3 py-1.5 text-xs' : 'px-5 py-2'}`}
              >
                See final score
              </button>
            )}
          </div>
        )}

        {status === 'matchOver' && (
          <div className={`text-center w-full rounded-lg bg-white/10 p-3 ${embedded ? 'mt-2 max-w-[140px]' : 'mt-4 max-w-[260px]'}`}>
            <h3 className={`text-white font-bold ${embedded ? 'text-sm mb-1' : 'mb-2'}`}>Match over</h3>
            <p className={`text-gray-300 ${embedded ? 'text-xs mb-2' : 'text-sm mb-3'}`}>
              You {scores.me} – {scores.opponent} {peerName}
              {scores.draws > 0 && ` (${scores.draws} draws)`}
            </p>
            <p className={`text-white font-semibold ${embedded ? 'text-xs mb-2' : 'mb-3'}`}>
              {scores.me > scores.opponent ? 'You win!' : scores.opponent > scores.me ? 'You lose' : 'Draw'}
            </p>
            <button
              type="button"
              onClick={handleClose}
              className={`w-full rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors ${embedded ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 rounded-xl'}`}
            >
              {embedded ? 'Done' : 'Close'}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
