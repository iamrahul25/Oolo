import React, { useState, useImperativeHandle, forwardRef } from 'react'
import {
  Puzzle,
  PencilLine,
  Type,
  Hand,
  MousePointerClick,
  Image as ImageIcon,
  Volume2,
  Flag,
  Crown,
  Ship,
  Disc3,
} from 'lucide-react'
import type { GameType, GameInvitePending as GameInvitePendingType, ActiveGameDescriptor, GameTabContentRef } from '../../types'
import { useTheme } from '../../context/ThemeContext'
import {
  BattleshipInCall,
  CarromBoardInCall,
  ChessInCall,
  GuessAnimalSoundInCall,
  GuessCountryFlagInCall,
  IdentifyPictureInCall,
  LazyGamePanel,
  RockPaperScissorsInCall,
  ScribbleInCall,
  TapRaceInCall,
  TicTacToeInCall,
  TypingRaceInCall,
  WhackAMoleInCall,
} from './lazyInCallGames'

const ROUND_OPTIONS = [1, 3, 5, 7]
const RPS_ROUND_OPTIONS = [5, 10, 15, 20, 30]
const COUNTRY_FLAG_ROUND_OPTIONS = [10, 20, 30, 50, null] // null = All
const TAP_RACE_DURATIONS = [15, 30, 60, 120] // 15s, 30s, 1min, 2min
const CHESS_TIME_OPTIONS = [
  { label: '3 min', value: 180 },
  { label: '5 min', value: 300 },
  { label: '10 min', value: 600 },
  { label: '15 min', value: 900 },
  { label: '30 min', value: 1800 },
  { label: '1 hour', value: 3600 },
  { label: '∞ Full', value: 0 },
]

export interface GameTabContentProps {
  peerUsername: string | null
  userName: string
  sendGameMessage: (msg: Record<string, unknown>) => void
  gameMessageHandlerRef: React.MutableRefObject<((msg: unknown) => void) | null>
  gameInvitePending: GameInvitePendingType | null
  setGameInvitePending: (v: GameInvitePendingType | null) => void
  gameOnMainScreen: boolean
  onAcceptGameCountdownStart?: (descriptor: ActiveGameDescriptor) => void
  onGameEndByUser?: () => void
}

function GameTabContentInner(
  {
    peerUsername,
    userName,
    sendGameMessage,
    gameMessageHandlerRef,
    gameInvitePending,
    setGameInvitePending,
    gameOnMainScreen,
    onAcceptGameCountdownStart,
    onGameEndByUser,
  }: GameTabContentProps,
  ref: React.Ref<GameTabContentRef>
) {
  const { isDark } = useTheme()
  const [showTicTacToe, setShowTicTacToe] = useState(false)
  const [showScribble, setShowScribble] = useState(false)
  const [showTypingRace, setShowTypingRace] = useState(false)
  const [showIdentifyPicture, setShowIdentifyPicture] = useState(false)
  const [showWhackAMole, setShowWhackAMole] = useState(false)
  const [showGuessAnimalSound, setShowGuessAnimalSound] = useState(false)
  const [showChess, setShowChess] = useState(false)
  const [showTapRace, setShowTapRace] = useState(false)
  const [showRockPaperScissors, setShowRockPaperScissors] = useState(false)
  const [showGuessCountryFlag, setShowGuessCountryFlag] = useState(false)
  const [showBattleship, setShowBattleship] = useState(false)
  const [showCarromBoard, setShowCarromBoard] = useState(false)
  const [gameType, setGameType] = useState<GameType>('tictactoe')
  const [gameTapRaceDuration, setGameTapRaceDuration] = useState(30)
  const [gameRounds, setGameRounds] = useState(3)
  const [gameRpsRounds, setGameRpsRounds] = useState(10)
  const [gameCountryFlagRounds, setGameCountryFlagRounds] = useState(10)
  const [gamePictureCount, setGamePictureCount] = useState(10)
  const [gameTimeLimit, setGameTimeLimit] = useState(60)
  const [gameWhackGrid, setGameWhackGrid] = useState(5)
  const [gameWhackDifficultyLevel, setGameWhackDifficultyLevel] = useState(6)
  const [gameAnimalSoundRounds, setGameAnimalSoundRounds] = useState(10)
  const [chessTimeControl, setChessTimeControl] = useState(600)
  const [gameInitiator, setGameInitiator] = useState(false)
  const [gameInviteSent, setGameInviteSent] = useState(false)

  useImperativeHandle(
    ref,
    () => ({
      getActiveGameForMain() {
        if (showTicTacToe) return { type: 'tictactoe', initiator: gameInitiator, roundsTotal: gameRounds }
        if (showScribble) return { type: 'scribble', initiator: gameInitiator, roundsTotal: gameRounds }
        if (showTypingRace) return { type: 'typingrace', initiator: gameInitiator, timeLimit: gameTimeLimit }
        if (showIdentifyPicture) return { type: 'identifypicture', initiator: gameInitiator, pictureCount: gamePictureCount }
        if (showWhackAMole) return { type: 'whackamole', initiator: gameInitiator, timeLimit: gameTimeLimit, gridSize: gameWhackGrid, difficultyLevel: gameWhackDifficultyLevel }
        if (showGuessAnimalSound) return { type: 'guessanimalsound', initiator: gameInitiator, rounds: gameAnimalSoundRounds }
        if (showChess) return { type: 'chess', initiator: gameInitiator, timeControl: chessTimeControl }
        if (showTapRace) return { type: 'taprace', initiator: gameInitiator, durationSec: gameTapRaceDuration }
        if (showRockPaperScissors) return { type: 'rockpaperscissors', initiator: gameInitiator, roundsTotal: gameRpsRounds }
        if (showGuessCountryFlag) return { type: 'guesscountryflag', initiator: gameInitiator, rounds: gameCountryFlagRounds }
        if (showBattleship) return { type: 'battleship', initiator: gameInitiator }
        if (showCarromBoard) return { type: 'carromboard', initiator: gameInitiator }
        return null
      },
      onGameInviteAccept(msg) {
        setGameInvitePending(null)
        setGameInviteSent(false)
        const game = msg.game === 'typingrace' ? 'typingrace' : msg.game === 'scribble' ? 'scribble' : msg.game === 'identifypicture' ? 'identifypicture' : msg.game === 'whackamole' ? 'whackamole' : msg.game === 'guessanimalsound' ? 'guessanimalsound' : msg.game === 'chess' ? 'chess' : msg.game === 'taprace' ? 'taprace' : msg.game === 'rockpaperscissors' ? 'rockpaperscissors' : msg.game === 'guesscountryflag' ? 'guesscountryflag' : msg.game === 'battleship' ? 'battleship' : msg.game === 'carromboard' ? 'carromboard' : 'tictactoe'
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
        } else if (game === 'chess') {
          const tc = typeof msg.timeControl === 'number' ? msg.timeControl : 600
          setChessTimeControl(tc)
          setGameInitiator(true)
          setShowChess(true)
        } else if (game === 'taprace') {
          const dur = [15, 30, 60, 120].includes(msg.durationSec) ? msg.durationSec : 30
          setGameTapRaceDuration(dur)
          setGameInitiator(true)
          setShowTapRace(true)
        } else if (game === 'rockpaperscissors') {
          const rounds = [5, 10, 15, 20, 30].includes(msg.rounds) ? msg.rounds : 10
          setGameRpsRounds(rounds)
          setGameInitiator(true)
          setShowRockPaperScissors(true)
        } else if (game === 'guesscountryflag') {
          const rounds = [10, 20, 30, 50].includes(msg.rounds) ? msg.rounds : msg.rounds === null ? null : 10
          setGameCountryFlagRounds(rounds ?? 10)
          setGameInitiator(true)
          setShowGuessCountryFlag(true)
        } else if (game === 'battleship') {
          setGameInitiator(true)
          setShowBattleship(true)
        } else if (game === 'carromboard') {
          setGameInitiator(true)
          setShowCarromBoard(true)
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
        setShowChess(false)
        setShowTapRace(false)
        setShowRockPaperScissors(false)
        setShowGuessCountryFlag(false)
        setShowBattleship(false)
        setShowCarromBoard(false)
      },
      reset() {
        setShowTicTacToe(false)
        setShowScribble(false)
        setShowTypingRace(false)
        setShowIdentifyPicture(false)
        setShowWhackAMole(false)
        setShowGuessAnimalSound(false)
        setShowChess(false)
        setShowTapRace(false)
        setShowRockPaperScissors(false)
        setShowGuessCountryFlag(false)
        setShowBattleship(false)
        setShowCarromBoard(false)
        setGameRpsRounds(10)
        setGameInviteSent(false)
        setGameInitiator(false)
      },
    }),
    [
      showTicTacToe,
      showScribble,
      showTypingRace,
      showIdentifyPicture,
      showWhackAMole,
      showGuessAnimalSound,
      showChess,
      gameInitiator,
      gameRounds,
      gameTimeLimit,
      gamePictureCount,
      gameWhackGrid,
      gameWhackDifficultyLevel,
      gameAnimalSoundRounds,
      chessTimeControl,
      gameTapRaceDuration,
      showRockPaperScissors,
      gameRpsRounds,
      showGuessCountryFlag,
      gameCountryFlagRounds,
      showBattleship,
      showCarromBoard,
    ]
  )

  const noGameActive = !showTicTacToe && !showScribble && !showTypingRace && !showIdentifyPicture && !showWhackAMole && !showGuessAnimalSound && !showChess && !showTapRace && !showRockPaperScissors && !showGuessCountryFlag && !showBattleship && !showCarromBoard

  const handleAcceptInvite = () => {
    if (!gameInvitePending) return
    const game = gameInvitePending.game
    let descriptor: ActiveGameDescriptor | null = null
    if (game === 'typingrace') {
      const timeLimit = gameInvitePending.timeLimit
      sendGameMessage({ type: 'gameInviteAccept', game, timeLimit })
      setGameTimeLimit(timeLimit)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowTypingRace(true)
      descriptor = { type: 'typingrace', initiator: false, timeLimit }
    } else if (game === 'identifypicture') {
      const pictureCount = gameInvitePending.pictureCount
      sendGameMessage({ type: 'gameInviteAccept', game, pictureCount })
      setGamePictureCount(pictureCount)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowIdentifyPicture(true)
      descriptor = { type: 'identifypicture', initiator: false, pictureCount }
    } else if (game === 'whackamole') {
      const { timeLimit, gridSize, difficultyLevel } = gameInvitePending
      sendGameMessage({ type: 'gameInviteAccept', game, timeLimit, gridSize, difficultyLevel })
      setGameTimeLimit(timeLimit)
      setGameWhackGrid(gridSize)
      setGameWhackDifficultyLevel(difficultyLevel)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowWhackAMole(true)
      descriptor = { type: 'whackamole', initiator: false, timeLimit, gridSize, difficultyLevel }
    } else if (game === 'guessanimalsound') {
      const rounds = gameInvitePending.rounds
      sendGameMessage({ type: 'gameInviteAccept', game, rounds })
      setGameAnimalSoundRounds(rounds)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowGuessAnimalSound(true)
      descriptor = { type: 'guessanimalsound', initiator: false, rounds }
    } else if (game === 'chess') {
      const tc = gameInvitePending.timeControl ?? 600
      sendGameMessage({ type: 'gameInviteAccept', game, timeControl: tc })
      setChessTimeControl(tc)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowChess(true)
      descriptor = { type: 'chess', initiator: false, timeControl: tc }
    } else if (game === 'taprace') {
      const durationSec = gameInvitePending.durationSec ?? 30
      sendGameMessage({ type: 'gameInviteAccept', game, durationSec })
      setGameTapRaceDuration(durationSec)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowTapRace(true)
      descriptor = { type: 'taprace', initiator: false, durationSec }
    } else if (game === 'rockpaperscissors') {
      const rounds = [5, 10, 15, 20, 30].includes(gameInvitePending.rounds) ? gameInvitePending.rounds : 10
      sendGameMessage({ type: 'gameInviteAccept', game, rounds })
      setGameRpsRounds(rounds)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowRockPaperScissors(true)
      descriptor = { type: 'rockpaperscissors', initiator: false, roundsTotal: rounds }
    } else if (game === 'guesscountryflag') {
      const rounds = gameInvitePending.rounds
      const validRounds = rounds === null || [10, 20, 30, 50].includes(rounds) ? rounds : 10
      sendGameMessage({ type: 'gameInviteAccept', game, rounds: validRounds })
      setGameCountryFlagRounds(validRounds === undefined ? 10 : validRounds)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowGuessCountryFlag(true)
      descriptor = { type: 'guesscountryflag', initiator: false, rounds: validRounds }
    } else if (game === 'battleship') {
      sendGameMessage({ type: 'gameInviteAccept', game })
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowBattleship(true)
      descriptor = { type: 'battleship', initiator: false }
    } else if (game === 'carromboard') {
      sendGameMessage({ type: 'gameInviteAccept', game })
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowCarromBoard(true)
      descriptor = { type: 'carromboard', initiator: false }
    } else {
      const roundsTotal = gameInvitePending.rounds ?? 3
      sendGameMessage({ type: 'gameInviteAccept', game, rounds: roundsTotal })
      setGameRounds(roundsTotal)
      setGameType(game)
      setGameInvitePending(null)
      setGameInitiator(false)
      setShowTicTacToe(game === 'tictactoe')
      setShowScribble(game === 'scribble')
      descriptor = { type: game, initiator: false, roundsTotal }
    }
    if (descriptor) {
      sendGameMessage({ type: 'gameCountdownStart', descriptor })
      onAcceptGameCountdownStart?.(descriptor)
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
    } else if (gameType === 'chess') {
      sendGameMessage({ type: 'gameInvite', game: gameType, timeControl: chessTimeControl })
    } else if (gameType === 'taprace') {
      const dur = [15, 30, 60, 120].includes(gameTapRaceDuration) ? gameTapRaceDuration : 30
      sendGameMessage({ type: 'gameInvite', game: gameType, durationSec: dur })
    } else if (gameType === 'rockpaperscissors') {
      const rounds = [5, 10, 15, 20, 30].includes(gameRpsRounds) ? gameRpsRounds : 10
      sendGameMessage({ type: 'gameInvite', game: gameType, rounds })
    } else if (gameType === 'guesscountryflag') {
      const rounds = (gameCountryFlagRounds === null || [10, 20, 30, 50].includes(gameCountryFlagRounds)) ? gameCountryFlagRounds : 10
      sendGameMessage({ type: 'gameInvite', game: gameType, rounds })
    } else if (gameType === 'battleship') {
      sendGameMessage({ type: 'gameInvite', game: gameType })
    } else if (gameType === 'carromboard') {
      sendGameMessage({ type: 'gameInvite', game: gameType })
    } else {
      sendGameMessage({ type: 'gameInvite', game: gameType, rounds: gameRounds })
    }
    setGameInitiator(true)
    setGameInviteSent(true)
  }

  if (noGameActive) {
    return (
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
                      : gameInvitePending.game === 'chess'
                        ? `Chess — ${gameInvitePending.timeControl ? (gameInvitePending.timeControl < 3600 ? `${gameInvitePending.timeControl / 60} min` : `${gameInvitePending.timeControl / 3600}h`) : 'Unlimited'}`
                        : gameInvitePending.game === 'taprace'
                          ? `Tap Race — ${gameInvitePending.durationSec === 60 ? '1 min' : gameInvitePending.durationSec === 120 ? '2 min' : `${gameInvitePending.durationSec}s`}`
                          : gameInvitePending.game === 'rockpaperscissors'
                            ? `Rock Paper Scissors — ${gameInvitePending.rounds ?? 3} round${(gameInvitePending.rounds ?? 3) !== 1 ? 's' : ''}`
                            : gameInvitePending.game === 'guesscountryflag'
                            ? `Guess the Country Flag — ${gameInvitePending.rounds == null ? 'All' : gameInvitePending.rounds} round${(gameInvitePending.rounds ?? 10) !== 1 ? 's' : ''}`
                            : gameInvitePending.game === 'battleship'
                            ? 'Battleship'
                            : gameInvitePending.game === 'carromboard'
                            ? 'Carrom Board'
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
            <p className="text-xs text-gray-500 mt-1">Game:</p>
            <div className="flex flex-wrap gap-2 sm:gap-3">
              {([
                {
                  id: 'tictactoe',
                  label: 'Tic Tac Toe',
                  icon: Puzzle,
                  badge: 'Classic',
                  color: '#38bdf8',
                  glow: 'rgba(56,189,248,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(14,165,233,0.18), rgba(56,189,248,0.08))',
                  border: 'rgba(56,189,248,0.35)',
                },
                {
                  id: 'scribble',
                  label: 'Scribble',
                  icon: PencilLine,
                  badge: 'Draw & Guess',
                  color: '#fb7185',
                  glow: 'rgba(251,113,133,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(244,63,94,0.18), rgba(251,113,133,0.08))',
                  border: 'rgba(251,113,133,0.35)',
                },
                {
                  id: 'typingrace',
                  label: 'Typing Race',
                  icon: Type,
                  badge: 'Speed',
                  color: '#34d399',
                  glow: 'rgba(52,211,153,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(16,185,129,0.18), rgba(52,211,153,0.08))',
                  border: 'rgba(52,211,153,0.35)',
                },
                {
                  id: 'taprace',
                  label: 'Tap Race',
                  icon: Hand,
                  badge: 'Fast taps',
                  color: '#fbbf24',
                  glow: 'rgba(251,191,36,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(245,158,11,0.18), rgba(251,191,36,0.08))',
                  border: 'rgba(251,191,36,0.35)',
                },
                {
                  id: 'rockpaperscissors',
                  label: 'Rock Paper Scissors',
                  icon: MousePointerClick,
                  badge: 'Best of rounds',
                  color: '#a78bfa',
                  glow: 'rgba(167,139,250,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(139,92,246,0.18), rgba(167,139,250,0.08))',
                  border: 'rgba(167,139,250,0.35)',
                },
                {
                  id: 'identifypicture',
                  label: 'Identify Picture',
                  icon: ImageIcon,
                  badge: 'Guess image',
                  color: '#818cf8',
                  glow: 'rgba(129,140,248,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(99,102,241,0.18), rgba(129,140,248,0.08))',
                  border: 'rgba(129,140,248,0.35)',
                },
                {
                  id: 'whackamole',
                  label: 'Whack-a-Mole',
                  icon: Disc3,
                  badge: 'Arcade',
                  color: '#a3e635',
                  glow: 'rgba(163,230,53,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(132,204,22,0.18), rgba(163,230,53,0.08))',
                  border: 'rgba(163,230,53,0.35)',
                },
                {
                  id: 'guessanimalsound',
                  label: 'Guess the Animal',
                  icon: Volume2,
                  badge: 'Sound',
                  color: '#fb923c',
                  glow: 'rgba(251,146,60,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(249,115,22,0.18), rgba(251,146,60,0.08))',
                  border: 'rgba(251,146,60,0.35)',
                },
                {
                  id: 'guesscountryflag',
                  label: 'Guess the Flag',
                  icon: Flag,
                  badge: 'World quiz',
                  color: '#22d3ee',
                  glow: 'rgba(34,211,238,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(6,182,212,0.18), rgba(34,211,238,0.08))',
                  border: 'rgba(34,211,238,0.35)',
                },
                {
                  id: 'chess',
                  label: 'Chess',
                  icon: Crown,
                  badge: 'Strategy',
                  color: '#c084fc',
                  glow: 'rgba(192,132,252,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(168,85,247,0.18), rgba(192,132,252,0.08))',
                  border: 'rgba(192,132,252,0.35)',
                },
                {
                  id: 'battleship',
                  label: 'Battleship',
                  icon: Ship,
                  badge: 'Grid war',
                  color: '#94a3b8',
                  glow: 'rgba(148,163,184,0.2)',
                  gradient: 'linear-gradient(135deg, rgba(100,116,139,0.18), rgba(148,163,184,0.08))',
                  border: 'rgba(148,163,184,0.3)',
                },
                {
                  id: 'carromboard',
                  label: 'Carrom Board',
                  icon: Disc3,
                  badge: 'Board',
                  color: '#e879f9',
                  glow: 'rgba(232,121,249,0.25)',
                  gradient: 'linear-gradient(135deg, rgba(217,70,239,0.18), rgba(232,121,249,0.08))',
                  border: 'rgba(232,121,249,0.35)',
                },
              ] as const).map(({ id, label, icon: Icon, badge, color, glow }) => {
                const active = gameType === id
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setGameType(id)}
                    style={{
                      background: active
                        ? `linear-gradient(145deg, ${color}18 0%, ${color}08 100%)`
                        : isDark
                          ? 'linear-gradient(145deg, rgba(30, 41, 59, 0.85) 0%, rgba(15, 23, 42, 0.95) 100%)'
                          : '#ffffff',
                      borderColor: active
                        ? color
                        : isDark
                          ? 'rgba(148, 163, 184, 0.22)'
                          : 'rgba(0,0,0,0.09)',
                      boxShadow: active
                        ? `0 0 0 1.5px ${color}cc, 0 8px 24px ${glow}`
                        : isDark
                          ? '0 2px 10px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.05)'
                          : '0 2px 8px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04)',
                    }}
                    className="group relative flex items-center gap-2.5 rounded-2xl border px-3 py-2.5 text-left transition-all duration-200 min-w-[9.5rem] max-w-[11.5rem] flex-1 hover:-translate-y-1 hover:shadow-md active:scale-[0.98]"
                  >
                    {active && (
                      <span
                        className="absolute top-0 left-3 right-3 h-[2.5px] rounded-b-full pointer-events-none"
                        style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
                      />
                    )}
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-xl shrink-0 transition-all duration-200"
                      style={{
                        background: active
                          ? `linear-gradient(135deg, ${color}f0, ${color}b0)`
                          : `${color}18`,
                        boxShadow: active ? `0 4px 12px ${glow}` : 'none',
                        color: active ? '#fff' : color,
                      }}
                    >
                      <Icon className="h-[18px] w-[18px]" strokeWidth={active ? 2.5 : 2} />
                    </div>
                    <div className="flex flex-col min-w-0 gap-1">
                      <span
                        className="text-[11px] font-bold truncate leading-none transition-colors duration-200"
                        style={{ color: active ? color : isDark ? '#e2e8f0' : '#0f172a' }}
                      >
                        {label}
                      </span>
                      <span
                        className="text-[9px] font-semibold truncate uppercase tracking-wide px-1.5 py-0.5 rounded-md w-fit leading-none transition-colors duration-200"
                        style={{
                          background: active ? `${color}20` : 'transparent',
                          color: active ? color : '#94a3b8',
                        }}
                      >
                        {badge}
                      </span>
                    </div>
                  </button>
                )
              })}
            </div>
            {gameType === 'taprace' && (
              <>
                <p className="text-xs text-gray-500 mt-1">Duration:</p>
                <div className="flex gap-2 flex-wrap">
                  {TAP_RACE_DURATIONS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setGameTapRaceDuration(sec)}
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameTapRaceDuration === sec ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                    >
                      {sec === 60 ? '1 min' : sec === 120 ? '2 min' : `${sec}s`}
                    </button>
                  ))}
                </div>
              </>
            )}
            {gameType === 'typingrace' && (
              <>
                <p className="text-xs text-gray-500 mt-1">Time limit:</p>
                <div className="flex gap-2 flex-wrap">
                  {[30, 45, 60, 120].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setGameTimeLimit(sec)}
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameTimeLimit === sec ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gamePictureCount === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameAnimalSoundRounds === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameWhackGrid === n ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1 px-2 rounded text-sm font-medium transition-all ${gameWhackDifficultyLevel === l ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameTimeLimit === sec ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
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
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameRounds === r ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </>
            )}
            {gameType === 'rockpaperscissors' && (
              <>
                <p className="text-xs text-gray-500 mt-1">Rounds:</p>
                <div className="flex gap-2 flex-wrap">
                  {RPS_ROUND_OPTIONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setGameRpsRounds(r)}
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameRpsRounds === r ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
              </>
            )}
            {gameType === 'chess' && (
              <>
                <p className="text-xs text-gray-500 mt-1">Time control:</p>
                <div className="flex gap-2 flex-wrap">
                  {CHESS_TIME_OPTIONS.map(({ label, value }) => (
                    <button
                      key={value}
                      type="button"
                      onClick={() => setChessTimeControl(value)}
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${chessTimeControl === value ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
            {gameType === 'guesscountryflag' && (
              <>
                <p className="text-xs text-gray-500 mt-1">Number of rounds:</p>
                <div className="flex gap-2 flex-wrap">
                  {COUNTRY_FLAG_ROUND_OPTIONS.map((val) => (
                    <button
                      key={val ?? 'all'}
                      type="button"
                      onClick={() => setGameCountryFlagRounds(val)}
                      className={`py-1.5 px-3 rounded-lg text-sm font-medium transition-all ${gameCountryFlagRounds === val ? 'bg-blue-600 text-white' : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
                        }`}
                    >
                      {val == null ? 'All' : val}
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
    )
  }

  if (showTicTacToe) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showTypingRace) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showIdentifyPicture) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showGuessAnimalSound) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showWhackAMole) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showChess) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <ChessInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            timeControl={chessTimeControl}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowChess(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showTapRace) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <TapRaceInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            durationSec={[15, 30, 60, 120].includes(gameTapRaceDuration) ? gameTapRaceDuration : 30}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowTapRace(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showRockPaperScissors) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <RockPaperScissorsInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            roundsTotal={[5, 10, 15, 20, 30].includes(gameRpsRounds) ? gameRpsRounds : 10}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowRockPaperScissors(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showGuessCountryFlag) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <GuessCountryFlagInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            roundsTotal={gameCountryFlagRounds}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowGuessCountryFlag(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showBattleship) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <BattleshipInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowBattleship(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showCarromBoard) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
          <CarromBoardInCall
            sendGameMessage={sendGameMessage}
            registerMessageHandler={(cb) => { gameMessageHandlerRef.current = cb }}
            initiator={gameInitiator}
            myName={userName}
            peerName={peerUsername}
            onClose={() => {
              sendGameMessage({ type: 'gameEnd' })
              setShowCarromBoard(false)
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  if (showScribble) {
    if (gameOnMainScreen) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm">
          Game on main screen. Use &quot;End game&quot; above or switch tabs.
        </div>
      )
    }
    return (
      <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
        <LazyGamePanel>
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
              onGameEndByUser?.()
            }}
            embedded
          />
        </LazyGamePanel>
      </div>
    )
  }

  return null
}

const GameTabContent = forwardRef<GameTabContentRef, GameTabContentProps>(GameTabContentInner)
export default GameTabContent
