import React from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { PostHogRoot } from './components/analytics/PostHogRoot'
import { GoogleAnalyticsRoot } from './components/analytics/GoogleAnalyticsRoot'
import { ThemeProvider } from './context/ThemeContext'
import { FullscreenProvider } from './context/FullscreenContext'
import './styles.css'

// Register PWA service worker (caches landing page images for faster repeat loads)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  })
}

function Root() {
  return (
    <BrowserRouter>
      <PostHogRoot>
        <GoogleAnalyticsRoot>
          <ThemeProvider>
            <FullscreenProvider>
              <App />
            </FullscreenProvider>
          </ThemeProvider>
        </GoogleAnalyticsRoot>
      </PostHogRoot>
    </BrowserRouter>
  )
}

const rootEl = document.getElementById('root')
if (rootEl) createRoot(rootEl).render(<Root />)
