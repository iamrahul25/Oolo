import React, { useState, useImperativeHandle, forwardRef } from 'react'
import TicTacToeInCall from './TicTacToeInCall'
import ScribbleInCall from './ScribbleInCall'
import TypingRaceInCall from './TypingRaceInCall'
import IdentifyPictureInCall from './IdentifyPictureInCall'
import WhackAMoleInCall from './WhackAMoleInCall'
import GuessAnimalSoundInCall from './GuessAnimalSoundInCall'

const ROUND_OPTIONS = [1, 3, 5, 7]

function GameTabContentInner(
  {
    peerUsername,
    userName,
    sendGameMessage,
    gameMessageHandlerRef,
    gameInvitePending,
    setGameInvitePending,
  },
  ref
) {
  const [showTicTacToe, setShowTicTacToe] = useState(false)
  const [showScribble, setShowScribble] = useState(false)
  const [showTypingRace, setShowTypingRace] = useState(false)
  const [showIdentifyPicture, setShowIdentifyPicture] = useState(false)
  const [showWhackAMole, setShowWhackAMole] = useState(false)
  const [showGuessAnimalSound, setShowGuessAnimalSound] = useState(false)
  const [gameType, setGameType] = useState('tictactoe')
  const [gameRounds, setGameRounds] = useState(3)
  const [gamePictureCount, setGamePictureCount] = useState(10)
  const [gameTimeLimit, setGameTimeLimit] = useState(60)
  const [gameWhackGrid, setGameWhackGrid] = useState(5)
  const [gameWhackDifficultyLevel, setGameWhackDifficultyLevel] = useState(6)
  const [gameAnimalSoundRounds, setGameAnimalSoundRounds] = useState(10)
  const [gameInitiator, setGameInitiator] = useState(false)
  const [gameInviteSent, setGameInviteSent] = useState(false)

  useImperativeHandle(ref, () => ({
    onGameInviteAccept(msg) {
      setGameInvitePending(null)
      setGameInviteSent(false)
      const game = msg.game === 'typingrace' ? 'typingrace' : msg.game === 'scribble' ? 'scribble' : msg.game === 'identifypicture' ? 'identifypicture' : msg.game === 'whackamole' ? 'whackamole' : msg.game === 'guessanimalsound' ? 'guessanimalsound' : 'tictactoe'
      setGameType(game)
      if (game === 'typingrace') {
        const limit = [30, 45, 60, 120].includes(msg.timeLimit) ? msg.timeLimit : 60
        setGameTimeLimit(limit)
        setGameInitiator(true)
        setShowTypingRace(true)
      } else if (game === 'identifypicture') {
        const count = [10, 20, 30, 40].includes(msg.pictureCount) ? msg.pictureCount : 10
        setGamePictureCount(count)
        setGameInitiator(true)
        setShowIdentifyPicture(true)
      } else if (game === 'whackamole') {
        const limit = [30, 60, 120].includes(msg.timeLimit) ? msg.timeLimit : 60
        const grid = [3, 5, 7].includes(msg.gridSize) ? msg.gridSize : 5
        const diffLevel = typeof msg.difficultyLevel === 'number' && msg.difficultyLevel >= 1 && msg.difficultyLevel <= 10 ? msg.difficultyLevel : 6
        setGameTimeLimit(limit)
        setGameWhackGrid(grid)
        setGameWhackDifficultyLevel(diffLevel)
        setGameInitiator(true)
        setShowWhackAMole(true)
      } else if (game === 'guessanimalsound') {
        const rounds = [5, 10, 15, 20].includes(msg.rounds) ? msg.rounds : 10
        setGameAnimalSoundRounds(rounds)
        setGameInitiator(true)
        setShowGuessAnimalSound(true)
      } else {
        setGameRounds(msg.rounds ?? 3)
        setGameInitiator(true)
        setShowTicTacToe(game === 'tictactoe')
        setShowScribble(game === 'scribble')
      }
    },
    onGameInviteDecline() {
      setGameInviteSent(false)
    },
    onGameEnd() {
      setShowTicTacToe(false)
      setShowScribble(false)
      setShowTypingRace(false)
      setShowIdentifyPicture(false)
      setShowWhackAMole(false)
      setShowGuessAnimalSound(false)
    },
    reset() {
      setShowTicTacToe(false)
      setShowScribble(false)
      setShowTypingRace(false)
      setShowIdentifyPicture(false)
      setShowWhackAMole(false)
      setShowGuessAnimalSound(false)
      setGameInviteSent(false)
      setGameInitiator(false)
    },
  }))

  const noGameActive = !showTicTacToe && !showScribble && !showTypingRace && !showIdentifyPicture && !showWhackAMole && !showGuessAnimalSound

  const handleAcceptInvite = () => {
    const game = gameInvitePending.game
    if (game === 'typingrace') {
      sendGameMessage({ type: 'gameInviteAccept', game, timeLimit: gameInvitePending.timeLimit })
      setGameTimeLimit(gameInvitePending.timeLimit)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowTypingRace(true)
    } else if (game === 'identifypicture') {
      sendGameMessage({ type: 'gameInviteAccept', game, pictureCount: gameInvitePending.pictureCount })
      setGamePictureCount(gameInvitePending.pictureCount)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowIdentifyPicture(true)
    } else if (game === 'whackamole') {
      sendGameMessage({
        type: 'gameInviteAccept',
        game,
        timeLimit: gameInvitePending.timeLimit,
        gridSize: gameInvitePending.gridSize,
        difficultyLevel: gameInvitePending.difficultyLevel,
      })
      setGameTimeLimit(gameInvitePending.timeLimit)
      setGameWhackGrid(gameInvitePending.gridSize)
      setGameWhackDifficultyLevel(gameInvitePending.difficultyLevel)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowWhackAMole(true)
    } else if (game === 'guessanimalsound') {
      sendGameMessage({ type: 'gameInviteAccept', game, rounds: gameInvitePending.rounds })
      setGameAnimalSoundRounds(gameInvitePending.rounds)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowGuessAnimalSound(true)
    } else {
      sendGameMessage({ type: 'gameInviteAccept', game, rounds: gameInvitePending.rounds })
      setGameRounds(gameInvitePending.rounds)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowTicTacToe(game === 'tictactoe')
      setShowScribble(game === 'scribble')
    }
  }

  const handleStartGame = () => {
    if (gameType === 'typingrace') {
      sendGameMessage({ type: 'gameInvite', game: gameType, timeLimit: gameTimeLimit })
    } else if (gameType === 'identifypicture') {
      sendGameMessage({ type: 'gameInvite', game: gameType, pictureCount: gamePictureCount })
    } else if (gameType === 'whackamole') {
      const limit = [30, 60, 120].includes(gameTimeLimit) ? gameTimeLimit : 60
      const grid = [3, 5, 7].includes(gameWhackGrid) ? gameWhackGrid : 5
      const level = gameWhackDifficultyLevel >= 1 && gameWhackDifficultyLevel <= 10 ? gameWhackDifficultyLevel : 6
      sendGameMessage({
        type: 'gameInvite',
        game: gameType,
        timeLimit: limit,
        gridSize: grid,
        difficultyLevel: level,
      })
    } else if (gameType === 'guessanimalsound') {
      const rounds = [5, 10, 15, 20].includes(gameAnimalSoundRounds) ? gameAnimalSoundRounds : 10
      sendGameMessage({ type: 'gameInvite', game: gameType, rounds })
    } else {
      sendGameMessage({ type: 'gameInvite', game: gameType, rounds: gameRounds })
    }
    setGameInitiator(true)
    setGameInviteSent(true)
  }

  if (noGameActive) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <div className="p-3 flex flex-col gap-3">
          {gameInvitePending ? (
            <>
              <p className="text-gray-300 text-sm">
                {peerUsername || 'Partner'} wants to play{' '}
                {gameInvitePending.game === 'typingrace'
                  ? `Typing Race — ${gameInvitePending.timeLimit}s`
                  : gameInvitePending.game === 'identifypicture'
                    ? `Identify the Picture — ${gameInvitePending.pictureCount} pictures`
                    : gameInvitePending.game === 'whackamole'
                      ? `Whack-a-Mole — ${gameInvitePending.timeLimit}s, ${gameInvitePending.gridSize}×${gameInvitePending.gridSize}, level ${gameInvitePending.difficultyLevel}`
                      : gameInvitePending.game === 'guessanimalsound'
                        ? `Guess the Animal Sound — ${gameInvitePending.rounds} rounds`
                        : gameInvitePending.game === 'scribble'
                        ? `Scribble — ${gameInvitePending.rounds} round${gameInvitePending.rounds !== 1 ? 's' : ''}`
                        : `Tic Tac Toe — ${gameInvitePending.rounds} round${gameInvitePending.rounds !== 1 ? 's' : ''}`}.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleAcceptInvite}
                  className="flex-1 py-2 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 text-sm"
                >
                  Accept
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sendGameMessage({ type: 'gameInviteDecline' })
                    setGameInvitePending(null)
                  }}
                  className="flex-1 py-2 rounded-lg bg-gray-600 text-white font-medium hover:bg-gray-500 text-sm"
                >
                  Decline
                </button>
              </div>
            </>
          ) : gameInviteSent ? (
            <>
              <p className="text-gray-400 text-sm">Waiting for partner to accept...</p>
              <button
                type="button"
                onClick={() => {
                  sendGameMessage({ type: 'gameInviteCancel' })
                  setGameInviteSent(false)
                }}
                className="py-2 rounded-lg bg-gray-600 text-white font-medium hover:bg-gray-500 text-sm"
              >
                Cancel invite
              </button>
            </>
          ) : (
            <>
              <p className="text-gray-400 text-sm">Play a game with your partner. Choose game, then send an invite.</p>
              <p className="text-xs text-gray-500">Game:</p>
              <div className="flex gap-2 flex-wrap">
                {['tictactoe', 'scribble', 'typingrace', 'identifypicture', 'whackamole', 'guessanimalsound'].map((game) => (
                  <button
                    key={game}
                    type="button"
                    onClick={() => setGameType(game)}
                    className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                      gameType === game ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                    }`}
                  >
                    {game === 'tictactoe' && 'Tic Tac Toe'}
                    {game === 'scribble' && 'Scribble'}
                    {game === 'typingrace' && 'Typing Race'}
                    {game === 'identifypicture' && 'Identify Picture'}
                    {game === 'whackamole' && 'Whack-a-Mole'}
                    {game === 'guessanimalsound' && 'Guess the Animal Sound'}
                  </button>
                ))}
              </div>
              {gameType === 'typingrace' && (
                <>
                  <p className="text-xs text-gray-500 mt-1">Time limit:</p>
                  <div className="flex gap-2 flex-wrap">
                    {[30, 45, 60, 120].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setGameTimeLimit(sec)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gameTimeLimit === sec ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </>
              )}
              {gameType === 'identifypicture' && (
                <>
                  <p className="text-xs text-gray-500 mt-1">Number of pictures:</p>
                  <div className="flex gap-2 flex-wrap">
                    {[10, 20, 30, 40].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGamePictureCount(n)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gamePictureCount === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {gameType === 'guessanimalsound' && (
                <>
                  <p className="text-xs text-gray-500 mt-1">Number of rounds:</p>
                  <div className="flex gap-2 flex-wrap">
                    {[5, 10, 15, 20].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGameAnimalSoundRounds(n)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gameAnimalSoundRounds === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {gameType === 'whackamole' && (
                <>
                  <p className="text-xs text-gray-500 mt-1">Grid:</p>
                  <div className="flex gap-2 flex-wrap">
                    {[3, 5, 7].map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setGameWhackGrid(n)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gameWhackGrid === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {n}×{n}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Level (1–10, speed & moles increase):</p>
                  <div className="flex gap-1 flex-wrap">
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((l) => (
                      <button
                        key={l}
                        type="button"
                        onClick={() => setGameWhackDifficultyLevel(l)}
                        className={`py-1 px-2 rounded text-sm font-medium transition-all ${
                          gameWhackDifficultyLevel === l ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-gray-500 mt-1">Time:</p>
                  <div className="flex gap-2 flex-wrap">
                    {[30, 60, 120].map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => setGameTimeLimit(sec)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gameTimeLimit === sec ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {sec}s
                      </button>
                    ))}
                  </div>
                </>
              )}
              {(gameType === 'tictactoe' || gameType === 'scribble') && (
                <>
                  <p className="text-xs text-gray-500 mt-1">Rounds:</p>
                  <div className="flex gap-2 flex-wrap">
                    {ROUND_OPTIONS.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setGameRounds(r)}
                        className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${
                          gameRounds === r ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </>
              )}
              <button
                type="button"
                onClick={handleStartGame}
                className="py-2 rounded-lg bg-[#e94560] text-white font-medium hover:bg-[#c73e54] text-sm"
              >
                Start game
              </button>
            </>
          )}
        </div>
      </div>
    )
  }

  if (showTicTacToe) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <TicTacToeInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
          initiator={gameInitiator}
          roundsTotal={gameRounds}
          myName={userName}
          peerName={peerUsername}
          onClose={() => {
            sendGameMessage({ type: 'gameEnd' })
            setShowTicTacToe(false)
          }}
          embedded
        />
      </div>
    )
  }

  if (showTypingRace) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <TypingRaceInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
          initiator={gameInitiator}
          timeLimit={gameTimeLimit}
          myName={userName}
          peerName={peerUsername}
          onClose={() => {
            sendGameMessage({ type: 'gameEnd' })
            setShowTypingRace(false)
          }}
          embedded
        />
      </div>
    )
  }

  if (showIdentifyPicture) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <IdentifyPictureInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
          initiator={gameInitiator}
          roundsTotal={gamePictureCount}
          myName={userName}
          peerName={peerUsername}
          onClose={() => {
            sendGameMessage({ type: 'gameEnd' })
            setShowIdentifyPicture(false)
          }}
          embedded
        />
      </div>
    )
  }

  if (showGuessAnimalSound) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <GuessAnimalSoundInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
          initiator={gameInitiator}
          roundsTotal={gameAnimalSoundRounds}
          myName={userName}
          peerName={peerUsername}
          onClose={() => {
            sendGameMessage({ type: 'gameEnd' })
            setShowGuessAnimalSound(false)
          }}
          embedded
        />
      </div>
    )
  }

  if (showWhackAMole) {
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <WhackAMoleInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
          initiator={gameInitiator}
          durationSec={[30, 60, 120].includes(gameTimeLimit) ? gameTimeLimit : 60}
          gridSize={[3, 5, 7].includes(gameWhackGrid) ? gameWhackGrid : 5}
          difficultyLevel={gameWhackDifficultyLevel >= 1 && gameWhackDifficultyLevel <= 10 ? gameWhackDifficultyLevel : 6}
          myName={userName}
          peerName={peerUsername}
          onClose={() => {
            sendGameMessage({ type: 'gameEnd' })
            setShowWhackAMole(false)
          }}
          embedded
        />
      </div>
    )
  }

  return (
    <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
      <ScribbleInCall
        sendGameMessage={sendGameMessage}
        registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
        initiator={gameInitiator}
        roundsTotal={gameRounds}
        myName={userName}
        peerName={peerUsername}
        onClose={() => {
          sendGameMessage({ type: 'gameEnd' })
          setShowScribble(false)
        }}
        embedded
      />
    </div>
  )
}

const GameTabContent = forwardRef(GameTabContentInner)
export default GameTabContent
