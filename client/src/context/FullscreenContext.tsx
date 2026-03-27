import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'

/** Mirrors browser fullscreen; kept in sync with `document` fullscreen state. */
export const BROWSER_FULLSCREEN_STORAGE_KEY = 'oolo-browser-fullscreen'

function getFullscreenElement(): Element | null {
  return (
    document.fullscreenElement ||
    document.webkitFullscreenElement ||
    document.mozFullScreenElement ||
    document.msFullscreenElement ||
    null
  )
}

function writeStoredFullscreenFlag(isFullscreen: boolean) {
  try {
    localStorage.setItem(BROWSER_FULLSCREEN_STORAGE_KEY, isFullscreen ? '1' : '0')
  } catch {
    /* ignore */
  }
}

async function performToggleBrowserFullscreen(): Promise<void> {
  const element = document.documentElement

  try {
    if (!getFullscreenElement()) {
      if (element.requestFullscreen) await element.requestFullscreen()
      else if (element.webkitRequestFullscreen) await element.webkitRequestFullscreen()
      else if (element.mozRequestFullScreen) await element.mozRequestFullScreen()
      else if (element.msRequestFullscreen) await element.msRequestFullscreen()
    } else {
      if (document.exitFullscreen) await document.exitFullscreen()
      else if (document.webkitExitFullscreen) await document.webkitExitFullscreen()
      else if (document.mozCancelFullScreen) await document.mozCancelFullScreen()
      else if (document.msExitFullscreen) await document.msExitFullscreen()
    }
  } catch (err) {
    console.error('Error toggling fullscreen:', err)
  }
}

export type FullscreenContextValue = {
  isFullscreen: boolean
  toggleBrowserFullscreen: () => Promise<void>
}

const FullscreenContext = createContext<FullscreenContextValue | null>(null)

export function FullscreenProvider({ children }: { children: React.ReactNode }) {
  const [isFullscreen, setIsFullscreen] = useState(() => Boolean(getFullscreenElement()))

  useEffect(() => {
    const sync = () => {
      const next = Boolean(getFullscreenElement())
      setIsFullscreen(next)
      writeStoredFullscreenFlag(next)
    }

    sync()

    document.addEventListener('fullscreenchange', sync)
    document.addEventListener('webkitfullscreenchange', sync)
    document.addEventListener('mozfullscreenchange', sync)
    document.addEventListener('MSFullscreenChange', sync)

    return () => {
      document.removeEventListener('fullscreenchange', sync)
      document.removeEventListener('webkitfullscreenchange', sync)
      document.removeEventListener('mozfullscreenchange', sync)
      document.removeEventListener('MSFullscreenChange', sync)
    }
  }, [])

  const toggleBrowserFullscreen = useCallback(() => performToggleBrowserFullscreen(), [])

  const value = useMemo(
    () => ({ isFullscreen, toggleBrowserFullscreen }),
    [isFullscreen, toggleBrowserFullscreen],
  )

  return <FullscreenContext.Provider value={value}>{children}</FullscreenContext.Provider>
}

export function useFullscreen(): FullscreenContextValue {
  const ctx = useContext(FullscreenContext)
  if (!ctx) {
    throw new Error('useFullscreen must be used within FullscreenProvider')
  }
  return ctx
}
