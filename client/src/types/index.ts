// Shared types for game messages, refs, and component props

export type LegalPage = 'terms' | 'privacy' | 'safety' | 'help'

export type GameType =
  | 'tictactoe'
  | 'scribble'
  | 'typingrace'
  | 'identifypicture'
  | 'whackamole'
  | 'guessanimalsound'
  | 'chess'
  | 'taprace'
  | 'rockpaperscissors'
  | 'guesscountryflag'
  | 'battleship'
  | 'carromboard'

export interface ActiveGameDescriptor {
  type: GameType
  initiator: boolean
  roundsTotal?: number
  timeLimit?: number
  pictureCount?: number
  gridSize?: number
  difficultyLevel?: number
  rounds?: number
  timeControl?: number
  durationSec?: number
}

export interface GameInvitePending {
  game: GameType
  timeLimit?: number
  pictureCount?: number
  gridSize?: number
  difficultyLevel?: number
  rounds?: number | null
  timeControl?: number
  durationSec?: number
}

export interface GameTabContentRef {
  getActiveGameForMain: () => ActiveGameDescriptor | null
  onGameInviteAccept: (msg: { game: GameType; timeLimit?: number; pictureCount?: number; timeControl?: number; rounds?: number; gridSize?: number; difficultyLevel?: number; durationSec?: number }) => void
  onGameInviteDecline: () => void
  onGameEnd: () => void
  reset: () => void
}
