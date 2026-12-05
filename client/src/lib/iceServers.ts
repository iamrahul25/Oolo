import { getApiBaseUrl } from './api'

/** Public STUN servers: find the public address, but cannot relay media. */
const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

const FETCH_TIMEOUT_MS = 4000

/**
 * ICE servers for a call. The server issues short-lived TURN credentials, so the
 * TURN secret never reaches the browser. TURN relays media when a direct path is
 * blocked (carrier/CGNAT mobile networks, strict firewalls). If the request fails
 * we fall back to STUN only, which works on most networks but not all.
 */
export async function fetchIceServers(): Promise<RTCIceServer[]> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const res = await fetch(`${getApiBaseUrl()}/api/turn-credentials`, {
      signal: controller.signal,
      cache: 'no-store',
    })
    if (!res.ok) return STUN_SERVERS
    const body = (await res.json()) as { iceServers?: RTCIceServer[] }
    if (!Array.isArray(body.iceServers) || body.iceServers.length === 0) return STUN_SERVERS
    return body.iceServers
  } catch {
    return STUN_SERVERS
  } finally {
    window.clearTimeout(timer)
  }
}

export function iceServersHaveTurn(servers: RTCIceServer[]): boolean {
  return servers.some((server) => {
    const urls = Array.isArray(server.urls) ? server.urls : [server.urls]
    return urls.some((url) => url.startsWith('turn:') || url.startsWith('turns:'))
  })
}
