import React, { useEffect, useRef, useState } from 'react'
import { X, Flag } from 'lucide-react'
import { getFlagQuizSet } from '../../data/countryFlagData'

export default function GuessCountryFlagInCall({
  sendGameMessage,
  registerMessageHandler,
  initiator,
  roundsTotal,
  myName,
  peerName,
  onClose,
  embedded = false,
}) {
  const [phase, setPhase] = useState('lobby') // lobby | playing | matchOver
  const [questions, setQuestions] = useState([])
  const [roundIndex, setRoundIndex] = useState(0)
  const [myScore, setMyScore] = useState(0)
  const [peerScore, setPeerScore] = useState(0)
  const [myAnswer, setMyAnswer] = useState(null)
  const [peerAnswer, setPeerAnswer] = useState(null)
  const [imageError, setImageError] = useState(false)
  const roundIndexRef = useRef(0)
  const questionsRef = useRef([])
  roundIndexRef.current = roundIndex
  questionsRef.current = questions

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'guessCountryFlagStart') {
        const q = msg.questions
        if (Array.isArray(q) && q.length > 0) {
          setQuestions(q)
          questionsRef.current = q
          setRoundIndex(0)
          setMyScore(0)
          setPeerScore(0)
          setMyAnswer(null)
          setPeerAnswer(null)
          setPhase('playing')
          setImageError(false)
        }
      }
      if (msg.type === 'guessCountryFlagAnswer') {
        const { roundIndex: ri, answer } = msg
        if (ri !== roundIndexRef.current) return
        setPeerAnswer(answer)
        const q = questionsRef.current
        const current = q[roundIndexRef.current]
        if (current && answer === current.correctAnswer) {
          setPeerScore((s) => s + 1)
        }
      }
      if (msg.type === 'guessCountryFlagNextRound') {
        const next = msg.roundIndex
        if (typeof next !== 'number' || next < 0) return
        if (next >= questionsRef.current.length) {
          setPhase('matchOver')
        } else {
          setRoundIndex(next)
          setMyAnswer(null)
          setPeerAnswer(null)
          setImageError(false)
        }
      }
    }
    registerMessageHandler(handler)
    return () => registerMessageHandler(null)
  }, [registerMessageHandler])

  const handleStart = () => {
    const rounds = roundsTotal !== undefined ? roundsTotal : 10
    const q = getFlagQuizSet(rounds)
    setQuestions(q)
    questionsRef.current = q
    setRoundIndex(0)
    setMyScore(0)
    setPeerScore(0)
    setMyAnswer(null)
    setPeerAnswer(null)
    setPhase('playing')
    setImageError(false)
    sendGameMessage({ type: 'guessCountryFlagStart', questions: q })
  }

  const handleAnswer = (option) => {
    if (myAnswer !== null) return
    const current = questions[roundIndex]
    if (!current) return
    setMyAnswer(option)
    if (option === current.correctAnswer) {
      setMyScore((s) => s + 1)
    }
    sendGameMessage({ type: 'guessCountryFlagAnswer', roundIndex, answer: option })
  }

  const handleNext = () => {
    const next = roundIndex + 1
    if (next >= questions.length) {
      setPhase('matchOver')
      sendGameMessage({ type: 'guessCountryFlagNextRound', roundIndex: next })
    } else {
      setRoundIndex(next)
      setMyAnswer(null)
      setPeerAnswer(null)
      setImageError(false)
      sendGameMessage({ type: 'guessCountryFlagNextRound', roundIndex: next })
    }
  }

  const handleClose = () => {
    sendGameMessage({ type: 'guessCountryFlagEnd' })
    onClose()
  }

  const currentQuestion = questions[roundIndex]
  const roundDone = currentQuestion && myAnswer !== null
  const bothAnswered = roundDone && peerAnswer !== null
  const isLastRound = roundIndex === questions.length - 1
  const totalRounds = questions.length

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-slate-900/95 p-3 md:p-4'
    : 'absolute inset-0 z-30 flex flex-col bg-slate-900/98 backdrop-blur-md p-4'

  if (phase === 'lobby') {
    return (
      <div className={panelClass}>
        <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-4'}`}>
          <h2 className={`text-white font-bold flex items-center gap-2 ${embedded ? 'text-base' : 'text-xl'}`}>
            <Flag className="w-5 h-5 md:w-6 md:h-6 text-amber-400" aria-hidden />
            Guess the Country Flag
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="py-1.5 px-3 rounded-xl bg-amber-500 text-slate-900 hover:bg-amber-400 text-sm font-medium transition-colors shadow-lg"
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
        <p className="text-slate-400 text-sm mb-4 max-w-md">
          A flag is shown; choose the correct country from four options. Most correct answers wins. Tie = draw.
        </p>
        {initiator ? (
          <button
            type="button"
            onClick={handleStart}
            className="w-full max-w-xs py-3 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 text-slate-900 font-semibold hover:from-amber-400 hover:to-amber-500 shadow-lg shadow-amber-500/25 transition-all active:scale-[0.98]"
          >
            Start game
          </button>
        ) : (
          <p className="text-slate-400 text-sm">Waiting for {peerName || 'partner'} to start the game…</p>
        )}
      </div>
    )
  }

  if (phase === 'matchOver') {
    const winner = myScore > peerScore ? 'me' : peerScore > myScore ? 'peer' : 'tie'
    return (
      <div className={panelClass}>
        <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-4'}`}>
          <h2 className={`text-white font-bold flex items-center gap-2 ${embedded ? 'text-base' : 'text-xl'}`}>
            <Flag className="w-5 h-5 text-amber-400" aria-hidden />
            Guess the Country Flag
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleClose}
              className="py-1.5 px-3 rounded-xl bg-amber-500 text-slate-900 hover:bg-amber-400 text-sm font-medium"
            >
              Stop game
            </button>
            {!embedded && (
              <button type="button" onClick={handleClose} className="p-2 rounded-xl bg-white/10 text-white hover:bg-white/20">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center rounded-2xl bg-slate-800/60 border border-slate-700/50 p-6 md:p-8">
          <h3 className="text-white font-bold text-xl mb-1">Game over</h3>
          <p className="text-slate-400 text-sm mb-6">Final score</p>
          <div className="flex items-center gap-6 md:gap-10 mb-6">
            <div className="text-center min-w-[80px]">
              <p className="text-[0.65rem] uppercase tracking-wider text-slate-400 truncate">{myName || 'You'}</p>
              <p className="text-2xl md:text-3xl font-mono font-bold text-emerald-400">{myScore}</p>
            </div>
            <span className="text-slate-500 font-mono text-lg">–</span>
            <div className="text-center min-w-[80px]">
              <p className="text-[0.65rem] uppercase tracking-wider text-slate-400 truncate">{peerName || 'Opponent'}</p>
              <p className="text-2xl md:text-3xl font-mono font-bold text-rose-400">{peerScore}</p>
            </div>
          </div>
          <p className="text-white font-semibold text-lg mb-6">
            {winner === 'me' && <span className="text-emerald-400">You win!</span>}
            {winner === 'peer' && <span className="text-rose-400">{peerName || 'Opponent'} wins!</span>}
            {winner === 'tie' && <span className="text-amber-400">It&apos;s a draw!</span>}
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="w-full max-w-[200px] py-2.5 rounded-xl bg-amber-500 text-slate-900 font-medium hover:bg-amber-400 transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    )
  }

  // Playing
  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 flex-shrink-0 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold flex items-center gap-2 ${embedded ? 'text-sm' : 'text-lg'}`}>
          <Flag className="w-4 h-4 md:w-5 md:h-5 text-amber-400" aria-hidden />
          Guess the Country Flag
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleClose}
            className="py-1.5 px-3 rounded-lg bg-amber-500 text-slate-900 hover:bg-amber-400 text-sm font-medium"
          >
            Stop game
          </button>
          {!embedded && (
            <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center rounded-xl bg-slate-800/70 border border-slate-700/50 px-3 py-2.5 mb-4 flex-shrink-0">
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.6rem] uppercase tracking-wider text-slate-400 truncate">{myName || 'You'}</p>
          <p className="text-emerald-400 font-mono font-bold text-lg md:text-xl tabular-nums">{myScore}</p>
        </div>
        <div className="text-center px-2 flex-shrink-0">
          <p className="text-[0.6rem] uppercase text-slate-500">Round</p>
          <p className="text-white font-mono font-bold text-sm md:text-base tabular-nums">
            {roundIndex + 1} / {totalRounds}
          </p>
        </div>
        <div className="text-center min-w-0 flex-1">
          <p className="text-[0.6rem] uppercase tracking-wider text-slate-400 truncate">{peerName || 'Opponent'}</p>
          <p className="text-rose-400 font-mono font-bold text-lg md:text-xl tabular-nums">{peerScore}</p>
        </div>
      </div>

      {currentQuestion && (
        <div className="flex-1 flex flex-col min-h-0 overflow-auto">
          <div className="rounded-2xl overflow-hidden bg-slate-800/50 border border-slate-700/50 mb-4 flex items-center justify-center min-h-[140px] md:min-h-[180px] aspect-video max-h-[220px] md:max-h-[280px]">
            {imageError ? (
              <div className="flex flex-col items-center justify-center p-6 text-slate-500">
                <Flag className="w-12 h-12 mb-2 opacity-50" />
                <span className="text-sm">Flag could not be loaded</span>
              </div>
            ) : (
              <img
                src={currentQuestion.flagUrl}
                alt="Country flag"
                className="w-full h-full object-contain"
                onError={() => setImageError(true)}
              />
            )}
          </div>
          <p className="text-slate-400 text-xs md:text-sm mb-3 text-center font-medium">Which country is this?</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3">
            {currentQuestion.options.map((opt) => {
              const correct = currentQuestion.correctAnswer === opt
              const isMyPick = myAnswer === opt
              const isPeerPick = peerAnswer === opt
              const showResult = myAnswer !== null
              const isCorrectOption = showResult && correct
              const isWrongPick = showResult && isMyPick && !correct
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => handleAnswer(opt)}
                  disabled={myAnswer !== null}
                  className={`w-full py-3 px-4 rounded-xl text-left text-sm md:text-base font-medium transition-all border-2 min-h-[48px] ${
                    myAnswer !== null
                      ? isCorrectOption
                        ? 'bg-emerald-500/20 border-emerald-400 text-white'
                        : isWrongPick
                          ? 'bg-rose-500/20 border-rose-400 text-white'
                          : 'bg-slate-700/30 border-slate-600 text-slate-300'
                      : 'bg-slate-700/50 border-slate-600 text-white hover:bg-slate-600/70 hover:border-slate-500 active:scale-[0.99]'
                  }`}
                >
                  <span className="block truncate">{opt}</span>
                  {showResult && isMyPick && (
                    <span className={correct ? 'text-emerald-400 text-xs mt-0.5' : 'text-rose-400 text-xs mt-0.5'}>
                      {correct ? '✓ Correct' : '✗ Wrong'}
                    </span>
                  )}
                  {showResult && isPeerPick && !isMyPick && (
                    <span className="text-slate-400 text-xs mt-0.5">({peerName || 'Opponent'} chose this)</span>
                  )}
                </button>
              )
            })}
          </div>

          {roundDone && initiator && bothAnswered && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={handleNext}
                className="py-2.5 px-6 rounded-xl bg-amber-500 text-slate-900 font-semibold hover:bg-amber-400 transition-colors"
              >
                {isLastRound ? 'See results' : 'Next'}
              </button>
            </div>
          )}
          {roundDone && initiator && !bothAnswered && (
            <p className="mt-4 text-center text-amber-400/90 text-sm">Waiting for the other player to answer.</p>
          )}
          {roundDone && !initiator && (
            <p className="mt-4 text-center text-slate-400 text-sm">Waiting for {peerName || 'host'} to continue…</p>
          )}
        </div>
      )}
    </div>
  )
}
