import React, { lazy, Suspense } from 'react'

export const TicTacToeInCall = lazy(() => import('./TicTacToeInCall'))
export const ScribbleInCall = lazy(() => import('./ScribbleInCall'))
export const TypingRaceInCall = lazy(() => import('./TypingRaceInCall'))
export const IdentifyPictureInCall = lazy(() => import('./IdentifyPictureInCall'))
export const WhackAMoleInCall = lazy(() => import('./WhackAMoleInCall'))
export const GuessAnimalSoundInCall = lazy(() => import('./GuessAnimalSoundInCall'))
export const ChessInCall = lazy(() => import('./ChessInCall'))
export const TapRaceInCall = lazy(() => import('./TapRaceInCall'))
export const RockPaperScissorsInCall = lazy(() => import('./RockPaperScissorsInCall'))
export const GuessCountryFlagInCall = lazy(() => import('./GuessCountryFlagInCall'))
export const BattleshipInCall = lazy(() => import('./BattleshipInCall'))
export const CarromBoardInCall = lazy(() => import('./CarromBoardInCall'))

export function LazyGamePanel({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center text-gray-500 text-sm min-h-[8rem]">
          Loading game…
        </div>
      }
    >
      {children}
    </Suspense>
  )
}
