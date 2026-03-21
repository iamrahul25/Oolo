import React from 'react'
import type { ActiveGameDescriptor, GameTabContentRef } from '../../types'
import {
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
} from '../games/lazyInCallGames'

interface MainGameContainerProps {
  activeGame: ActiveGameDescriptor | null
  userName: string
  peerUsername: string | null
  isLight: boolean
  sendGameMessage: (msg: unknown) => void
  gameTabHandlersRef: React.MutableRefObject<GameTabContentRef | null>
  gameMessageHandlerRef: React.MutableRefObject<((msg: unknown) => void) | null>
  onExitGame: () => void
}

export default function MainGameContainer({
  activeGame,
  userName,
  peerUsername,
  isLight,
  sendGameMessage,
  gameTabHandlersRef,
  gameMessageHandlerRef,
  onExitGame,
}: MainGameContainerProps) {
  const handleGameClose = () => {
    sendGameMessage({ type: 'gameEnd' })
    gameTabHandlersRef.current?.onGameEnd?.()
    onExitGame()
  }

  if (!activeGame) return null

  return (
    <div
      className={`flex-1 min-h-0 rounded-2xl md:rounded-3xl overflow-hidden flex flex-col ${
        isLight ? 'bg-gray-100' : 'bg-[#050816]'
      }`}
    >
      <LazyGamePanel>
      {activeGame.type === 'tictactoe' && (
        <TicTacToeInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.roundsTotal}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'scribble' && (
        <ScribbleInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.roundsTotal}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'typingrace' && (
        <TypingRaceInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          timeLimit={activeGame.timeLimit}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'identifypicture' && (
        <IdentifyPictureInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.pictureCount}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'whackamole' && (
        <WhackAMoleInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          durationSec={activeGame.timeLimit}
          gridSize={activeGame.gridSize}
          difficultyLevel={activeGame.difficultyLevel}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'guessanimalsound' && (
        <GuessAnimalSoundInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.rounds}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'taprace' && (
        <TapRaceInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          durationSec={activeGame.durationSec ?? 30}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'rockpaperscissors' && (
        <RockPaperScissorsInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.roundsTotal ?? 10}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      {activeGame.type === 'guesscountryflag' && (
        <GuessCountryFlagInCall
          sendGameMessage={sendGameMessage}
          registerMessageHandler={(cb) => {
            gameMessageHandlerRef.current = cb || null
          }}
          initiator={activeGame.initiator}
          roundsTotal={activeGame.rounds}
          myName={userName}
          peerName={peerUsername}
          onClose={handleGameClose}
          embedded
        />
      )}
      </LazyGamePanel>
    </div>
  )
}

