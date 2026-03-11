import React, { useEffect, useRef, useState } from 'react'
import { X, ImageIcon } from 'lucide-react'
import { getQuizSet } from '../../data/animalQuizData'

export default function IdentifyPictureInCall({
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
  const [selectedCount, setSelectedCount] = useState(roundsTotal || 10)
  const roundIndexRef = useRef(0)
  const questionsRef = useRef([])
  roundIndexRef.current = roundIndex
  questionsRef.current = questions

  useEffect(() => {
    const handler = (msg) => {
      if (msg.type === 'identifyPictureStart') {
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
      if (msg.type === 'identifyPictureAnswer') {
        const { roundIndex: ri, answer } = msg
        if (ri !== roundIndexRef.current) return
        setPeerAnswer(answer)
        const q = questionsRef.current
        const current = q[roundIndexRef.current]
        if (current && answer === current.correctAnswer) {
          setPeerScore((s) => s + 1)
        }
      }
      if (msg.type === 'identifyPictureNextRound') {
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
    const count = Math.min(Math.max(10, selectedCount), 40)
    const q = getQuizSet(count)
    setQuestions(q)
    questionsRef.current = q
    setRoundIndex(0)
    setMyScore(0)
    setPeerScore(0)
    setMyAnswer(null)
    setPeerAnswer(null)
    setPhase('playing')
    setImageError(false)
    sendGameMessage({ type: 'identifyPictureStart', questions: q })
  }

  const handleAnswer = (option) => {
    if (myAnswer !== null) return
    const current = questions[roundIndex]
    if (!current) return
    setMyAnswer(option)
    if (option === current.correctAnswer) {
      setMyScore((s) => s + 1)
    }
    sendGameMessage({ type: 'identifyPictureAnswer', roundIndex, answer: option })
  }

  const handleNext = () => {
    const next = roundIndex + 1
    if (next >= questions.length) {
      setPhase('matchOver')
      sendGameMessage({ type: 'identifyPictureNextRound', roundIndex: next })
    } else {
      setRoundIndex(next)
      setMyAnswer(null)
      setPeerAnswer(null)
      setImageError(false)
      sendGameMessage({ type: 'identifyPictureNextRound', roundIndex: next })
    }
  }

  const handleClose = () => {
    sendGameMessage({ type: 'identifyPictureEnd' })
    onClose()
  }

  const currentQuestion = questions[roundIndex]
  const roundDone = currentQuestion && myAnswer !== null
  const bothAnswered = roundDone && peerAnswer !== null
  const isLastRound = roundIndex === questions.length - 1

  const panelClass = embedded
    ? 'flex-1 flex flex-col min-h-0 overflow-auto bg-gray-800 p-2 md:p-3'
    : 'absolute inset-0 z-30 flex flex-col bg-gray-900/95 backdrop-blur-sm p-4'

  if (phase === 'lobby') {
    return (
      <div className={panelClass}>
        <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
          <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Identify the Picture</h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleClose} className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors" title="Cancel and notify other player">Stop game</button>
            {!embedded && (
              <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20 transition-colors" title="Close">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
        <p className="text-gray-400 text-sm mb-3">
          Guess the animal from the image. Choose 10, 20, 30, or 40 pictures. Correct answer = 1 point.
        </p>
        {initiator ? (
          <>
            <p className="text-xs text-gray-500 mb-2">Number of pictures:</p>
            <div className="flex gap-2 flex-wrap mb-4">
              {[10, 20, 30, 40].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setSelectedCount(n)}
                  className={`py-2 px-4 rounded-lg text-sm font-medium transition-all ${
                    selectedCount === n ? 'bg-[#e94560] text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={handleStart}
              className="w-full py-2.5 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors"
            >
              Start game
            </button>
          </>
        ) : (
          <p className="text-gray-400 text-sm">Waiting for {peerName || 'partner'} to start the game...</p>
        )}
      </div>
    )
  }

  if (phase === 'matchOver') {
    return (
      <div className={panelClass}>
        <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
          <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Identify the Picture</h2>
          <div className="flex items-center gap-2">
            <button type="button" onClick={handleClose} className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors" title="Cancel and notify other player">Stop game</button>
            {!embedded && (
              <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20" title="Close">
                <X className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>
        <div className="flex-1 flex flex-col items-center justify-center rounded-lg bg-white/10 p-4">
          <h3 className="text-white font-bold mb-3">Game over</h3>
          <div className="flex gap-6 mb-4">
            <div className="text-center">
              <p className="text-[0.6rem] uppercase text-gray-400">{myName || 'You'}</p>
              <p className="text-xl font-mono text-[#667eea]">{myScore}</p>
            </div>
            <div className="text-gray-500">–</div>
            <div className="text-center">
              <p className="text-[0.6rem] uppercase text-gray-400">{peerName || 'Opponent'}</p>
              <p className="text-xl font-mono text-[#f5576c]">{peerScore}</p>
            </div>
          </div>
          <p className="text-white font-medium mb-4">
            {myScore > peerScore ? 'You win!' : peerScore > myScore ? 'You lose' : 'Draw'}
          </p>
          <button
            type="button"
            onClick={handleClose}
            className="w-full max-w-[200px] py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54]"
          >
            Close
          </button>
        </div>
      </div>
    )
  }

  // playing
  return (
    <div className={panelClass}>
      <div className={`flex items-center justify-between gap-2 ${embedded ? 'mb-2' : 'mb-3'}`}>
        <h2 className={`text-white font-bold ${embedded ? 'text-sm' : 'text-lg'}`}>Identify the Picture</h2>
        <div className="flex items-center gap-2">
          <button type="button" onClick={handleClose} className="py-1.5 px-3 rounded-lg bg-amber-500 text-gray-900 hover:bg-amber-400 text-sm font-medium transition-colors" title="Cancel and notify other player">Stop game</button>
          {!embedded && (
            <button type="button" onClick={handleClose} className="p-2 rounded-lg bg-white/10 text-white hover:bg-white/20" title="Close">
              <X className="w-5 h-5" />
            </button>
          )}
        </div>
      </div>

      <div className="flex justify-between items-center rounded-lg bg-white/10 px-2 py-1.5 mb-3">
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{myName || 'You'}</p>
          <p className="text-[#667eea] font-mono font-bold">{myScore}</p>
        </div>
        <div className="text-center">
          <p className="text-[0.6rem] uppercase text-gray-400">Question</p>
          <p className="text-white font-mono font-bold">{roundIndex + 1} / {questions.length}</p>
        </div>
        <div className="text-center min-w-0">
          <p className="text-[0.6rem] uppercase text-gray-400 truncate">{peerName || 'Opponent'}</p>
          <p className="text-[#f5576c] font-mono font-bold">{peerScore}</p>
        </div>
      </div>

      {currentQuestion && (
        <>
          <div className="rounded-lg overflow-hidden bg-black/30 mb-3 flex items-center justify-center min-h-[140px] max-h-[200px]">
            {imageError ? (
              <div className="flex flex-col items-center justify-center p-6 text-gray-500">
                <ImageIcon className="w-12 h-12 mb-2 opacity-50" />
                <span className="text-sm">Image could not be loaded</span>
              </div>
            ) : (
              <img
                src={currentQuestion.imageUrl}
                alt="Animal to identify"
                className="max-h-[200px] w-auto object-contain"
                onError={() => setImageError(true)}
              />
            )}
          </div>
          <p className="text-gray-400 text-xs mb-2 text-center">What animal is this?</p>
          <div className="grid grid-cols-1 gap-2">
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
                  className={`w-full py-2.5 px-3 rounded-lg text-left text-sm font-medium transition-all border ${
                    myAnswer !== null
                      ? isCorrectOption
                        ? 'bg-green-600/30 border-green-500 text-white'
                        : isWrongPick
                          ? 'bg-red-600/30 border-red-500 text-white'
                          : 'bg-white/10 border-white/20 text-gray-300'
                      : 'bg-white/10 border-white/20 text-white hover:bg-white/20'
                  }`}
                >
                  <span>{opt}</span>
                  {showResult && isMyPick && (correct ? <span className="ml-2 text-green-400">✓ Correct</span> : <span className="ml-2 text-red-400">✗ Wrong</span>)}
                  {showResult && isMyPick && isPeerPick && <span className="ml-2 text-gray-400 text-xs">(Both chose same)</span>}
                  {showResult && isPeerPick && !isMyPick && <span className="ml-2 text-gray-400 text-xs">({peerName} chose this)</span>}
                </button>
              )
            })}
          </div>

          {roundDone && initiator && bothAnswered && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={handleNext}
                className="py-2 px-5 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] transition-colors"
              >
                {isLastRound ? 'See results' : 'Next'}
              </button>
            </div>
          )}
          {roundDone && initiator && !bothAnswered && (
            <p className="mt-4 text-center text-amber-400/90 text-sm">Waiting for other user to mark their option.</p>
          )}
          {roundDone && !initiator && (
            <p className="mt-4 text-center text-gray-400 text-sm">Waiting for {peerName || 'host'} to continue...</p>
          )}
        </>
      )}
    </div>
  )
}
