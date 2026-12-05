/**
 * Base URL of the Oolo server (REST + WebSocket signaling), from VITE_SIGNALING_SERVER_URL.
 * Falls back to the local dev server when unset.
 */
export function getApiBaseUrl(): string {
  const url = import.meta.env.VITE_SIGNALING_SERVER_URL as string | undefined
  return (url || 'http://localhost:4001').replace(/\/$/, '')
}

/** Same server as a WebSocket URL (http → ws, https → wss). */
export function getSignalingWsUrl(): string {
  return getApiBaseUrl().replace(/^https:\/\//, 'wss://').replace(/^http:\/\//, 'ws://')
}
