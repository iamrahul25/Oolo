import React, { useEffect, useRef, useState, useCallback } from 'react'
import { X } from 'lucide-react'

const CHOICES = [
  { id: 'rock', label: 'Rock', emoji: '🪨', short: 'R' },
  { id: 'paper', label: 'Paper', emoji: '📄', short: 'P' },
  { id: 'scissors', label: 'Scissors', emoji: '✂️', short: 'S' },
]

function getResult(myChoice, peerChoice) {
  if (!myChoice || !peerChoice) return null
  if (myChoice === peerChoice) return 'tie'
  const wins = { rock: 'scissors', paper: 'rock', scissors: 'paper' }
  return wins[myChoice] === peerChoice ? 'win' : 'lose'
}

/* ─── Web Audio sounds ─── */
const audioContextRef = { current: null }
function getAudioContext() {
  if (!audioContextRef.current) {
    audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)()
  }
  return audioContextRef.current
}

function playTone(freq, duration, type = 'sine', gain = 0.12) {
  try {
    const ctx = getAudioContext()
    const osc = ctx.createOscillator()
    const g = ctx.createGain()
    osc.connect(g)
    g.connect(ctx.destination)
    osc.frequency.value = freq
    osc.type = type
    g.gain.setValueAtTime(gain, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration)
    osc.start(ctx.currentTime)
    osc.stop(ctx.currentTime + duration)
  } catch { /* audio not available */ }
}

function playChoiceSound() {
  playTone(440, 0.08)
  setTimeout(() => playTone(554, 0.08), 80)
}

function playWinSound() {
  playTone(523, 0.12)
  setTimeout(() => playTone(659, 0.12), 100)
  setTimeout(() => playTone(784, 0.2), 220)
}

function playLoseSound() {
  playTone(330, 0.25, 'sine', 0.1)
  setTimeout(() => playTone(262, 0.3), 150)
}

function playTieSound() {
  playTone(392, 0.15)
  setTimeout(() => playTone(392, 0.1), 150)
}

export default function RockPaperScissorsInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator: _initiator,
  roundsTotal,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const [round, setRound] = useState(1)
  const [scores, setScores] = useState({ me: 0, opponent: 0, ties: 0 })
  const [myChoice, setMyChoice] = useState(null)
  const [peerChoice, setPeerChoice] = useState(null)
  const [phase, setPhase] = useState('choose') // 'choose' | 'reveal' | 'matchOver'
  const [revealResult, setRevealResult] = useState(null) // 'win' | 'lose' | 'tie'
  const [animating, setAnimating] = useState(false)

  const roundRef = useRef(1)
  roundRef.current = round
  const revealedRef = useRef(false)

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'rpsChoice') {
        const { choice, round: msgRound } = msg
        if (!['rock', 'paper', 'scissors'].includes(choice) || msgRound !== roundRef.current) return
        setPeerChoice(choice)
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler])

  // When both chose → reveal and update scores
  useEffect(() => {
    if (myChoice && peerChoice && phase === 'choose' && !revealedRef.current) {
      revealedRef.current = true
      const result = getResult(myChoice, peerChoice)
      setRevealResult(result)
      setScores((s) => {
        const next = { ...s }
        if (result === 'win') next.me += 1
        else if (result === 'lose') next.opponent += 1
        else next.ties += 1
        return next
      })
      setPhase('reveal')
      setAnimating(true)
      if (result === 'win') playWinSound()
      else if (result === 'lose') playLoseSound()
      else playTieSound()
    }
  }, [myChoice, peerChoice, phase])

  // After reveal delay → next round or match over
  useEffect(() => {
    if (phase !== 'reveal') return
    const t = setTimeout(() => {
      setAnimating(false)
      if (round >= roundsTotal) {
        setPhase('matchOver')
        return
      }
      setRound((r) => r + 1)
      setMyChoice(null)
      setPeerChoice(null)
      setRevealResult(null)
      setPhase('choose')
      revealedRef.current = false
    }, 2600)
    return () => clearTimeout(t)
  }, [phase, round, roundsTotal])

  const handleChoice = useCallback(
    (choiceId) => {
      if (phase !== 'choose' || myChoice) return
      setMyChoice(choiceId)
      sendGameMessage({ type: 'rpsChoice', choice: choiceId, round: roundRef.current })
      playChoiceSound()
    },
    [phase, myChoice, sendGameMessage]
  )

  const handleClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    onClose()
  }

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gradient-to-b from-slate-900/98 to-slate-800/98 p-3 md:p-4'
    : 'absolute inset-0 z-30 flex flex-col bg-gradient-to-b from-slate-900/98 to-slate-800/98 backdrop-blur-sm p-4'

  const choiceInfo = (id) => CHOICES.find((c) => c.id === id)

  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'} tracking-tight`}>
          Rock Paper Scissors
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="py-1.5 px-3 rounded-xl bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-all active:scale-[0.98]"
            title="Stop game"
          >
            Stop game
          </button>
          {!embedded && (
            <button
              type="button"
              onClick={handleClose}
              className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20 transition-colors"
              title="Close"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      {/* Score & round bar */}
      <div className="flex justify-between items-center rounded-2xl bg-black/20 border border-white/10 px-4 py-3 mb-4 shadow-inner">
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.65rem] uppercase tracking-wider text-amber-200/80 truncate">{myName || 'You'}</p>
          <p className="text-2xl font-bold text-amber-400 tabular-nums">{scores.me}</p>
        </div>
        <div className="text-center px-3 flex-shrink-0">
          <p className="text-[0.6rem] uppercase text-white/50">Round</p>
          <p className="text-white font-bold tabular-nums">{round} / {roundsTotal}</p>
          {scores.ties > 0 && <p className="text-white/50 text-[10px]">Ties: {scores.ties}</p>}
        </div>
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.65rem] uppercase tracking-wider text-rose-300/80 truncate">{peerName || 'Opponent'}</p>
          <p className="text-2xl font-bold text-rose-400 tabular-nums">{scores.opponent}</p>
        </div>
      </div>

      {phase === 'choose' && (
        <>
          <p className="text-center text-amber-100/90 text-sm mb-3 font-medium">
            Choose one — first to win the round when both have chosen
          </p>
          <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
            <div className="grid grid-cols-3 gap-3 w-full max-w-md">
              {CHOICES.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => handleChoice(c.id)}
                  disabled={!!myChoice}
                  className={`
                    rps-choice-btn flex flex-col items-center justify-center gap-2 rounded-2xl border-2 transition-all duration-200
                    min-h-[100px] md:min-h-[120px] py-4 px-3
                    bg-gradient-to-b from-white/15 to-white/5 border-white/20
                    hover:from-amber-500/30 hover:to-amber-600/20 hover:border-amber-400/50 hover:scale-[1.02]
                    active:scale-[0.98] disabled:opacity-60 disabled:pointer-events-none
                    focus:outline-none focus:ring-2 focus:ring-amber-400/60 focus:ring-offset-2 focus:ring-offset-slate-900
                    ${myChoice === c.id ? 'ring-2 ring-amber-400 scale-[1.02] from-amber-500/25 to-amber-600/15 border-amber-400/60' : ''}
                  `}
                >
                  <span className="text-4xl md:text-5xl drop-shadow-lg" role="img" aria-hidden>{c.emoji}</span>
                  <span className="text-white font-semibold text-sm uppercase tracking-wide">{c.label}</span>
                </button>
              ))}
            </div>
            {myChoice && (
              <p className="text-amber-200/90 text-sm animate-pulse">Waiting for {peerName || 'opponent'}…</p>
            )}
          </div>
        </>
      )}

      {phase === 'reveal' && (
        <div className="flex-1 flex flex-col items-center justify-center gap-6 min-h-0">
          <div className={`rps-reveal-result text-center transition-all duration-500 ${animating ? 'opacity-100 scale-100' : 'opacity-0 scale-95'}`}>
            {revealResult === 'win' && (
              <p className="text-3xl md:text-4xl font-bold text-amber-400 drop-shadow-lg">You win this round!</p>
            )}
            {revealResult === 'lose' && (
              <p className="text-3xl md:text-4xl font-bold text-rose-400 drop-shadow-lg">{peerName || 'Opponent'} wins!</p>
            )}
            {revealResult === 'tie' && (
              <p className="text-3xl md:text-4xl font-bold text-white/90 drop-shadow-lg">It&apos;s a tie!</p>
            )}
          </div>
          <div className="flex items-center gap-6 md:gap-10">
            <div className="rps-reveal-card flex flex-col items-center rounded-2xl bg-white/10 border border-white/20 px-6 py-4 min-w-[100px]">
              <span className="text-3xl mb-1">{choiceInfo(myChoice)?.emoji}</span>
              <span className="text-white/90 text-sm font-medium">{myName || 'You'}</span>
              <span className="text-amber-200/90 text-xs uppercase">{choiceInfo(myChoice)?.label}</span>
            </div>
            <span className="text-2xl text-white/50">vs</span>
            <div className="rps-reveal-card flex flex-col items-center rounded-2xl bg-white/10 border border-white/20 px-6 py-4 min-w-[100px]">
              <span className="text-3xl mb-1">{choiceInfo(peerChoice)?.emoji}</span>
              <span className="text-white/90 text-sm font-medium">{peerName || 'Opponent'}</span>
              <span className="text-rose-200/90 text-xs uppercase">{choiceInfo(peerChoice)?.label}</span>
            </div>
          </div>
          <p className="text-white/60 text-sm">Next round in a moment…</p>
        </div>
      )}

      {phase === 'matchOver' && (
        <MatchOverScores
          scores={scores}
          roundsTotal={roundsTotal}
          myName={myName}
          peerName={peerName}
          onClose={handleClose}
        />
      )}

      <style>{`
        .rps-choice-btn {
          animation: rpsChoiceIdle 2s ease-in-out infinite;
        }
        .rps-choice-btn:nth-child(1) { animation-delay: 0s; }
        .rps-choice-btn:nth-child(2) { animation-delay: 0.15s; }
        .rps-choice-btn:nth-child(3) { animation-delay: 0.3s; }
        @keyframes rpsChoiceIdle {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-2px); }
        }
        .rps-choice-btn:disabled { animation: none; }
        .rps-reveal-card {
          animation: rpsRevealIn 0.5s ease-out forwards;
        }
        @keyframes rpsRevealIn {
          from { opacity: 0; transform: scale(0.8); }
          to { opacity: 1; transform: scale(1); }
        }
      `}</style>
    </div>
  )
}

function MatchOverScores({ scores, roundsTotal: _roundsTotal, myName, peerName, onClose }) {
  const winner = scores.me > scores.opponent ? 'me' : scores.opponent > scores.me ? 'peer' : 'tie'
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 min-h-0">
      <h3 className="text-xl font-bold text-white">Match over</h3>
      <div className="flex items-center gap-6 rounded-2xl bg-black/20 border border-white/10 px-6 py-4">
        <div className="text-center">
          <p className="text-amber-200/80 text-xs uppercase">{myName || 'You'}</p>
          <p className="text-2xl font-bold text-amber-400">{scores.me}</p>
        </div>
        <span className="text-white/50">–</span>
        <div className="text-center">
          <p className="text-rose-200/80 text-xs uppercase">{peerName || 'Opponent'}</p>
          <p className="text-2xl font-bold text-rose-400">{scores.opponent}</p>
        </div>
      </div>
      {scores.ties > 0 && <p className="text-white/60 text-sm">Ties: {scores.ties}</p>}
      <p className="text-lg font-semibold">
        {winner === 'me' && <span className="text-amber-400">You win!</span>}
        {winner === 'peer' && <span className="text-rose-400">{peerName || 'Opponent'} wins!</span>}
        {winner === 'tie' && <span className="text-white/90">It&apos;s a draw!</span>}
      </p>
      <button
        type="button"
        onClick={onClose}
        className="mt-2 py-3 px-6 rounded-xl bg-amber-500 text-gray-900 font-semibold hover:bg-amber-400 transition-all active:scale-[0.98]"
      >
        Done
      </button>
    </div>
  )
}
