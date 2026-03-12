import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { ThemeProvider } from './context/ThemeContext'
import './styles.css'

// Register PWA service worker (online-only, no cache)
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {})
  })
}

const rootEl = document.getElementById('root')
if (rootEl)
  createRoot(rootEl).render(
    <ThemeProvider>
      <App />
    </ThemeProvider>
  )
