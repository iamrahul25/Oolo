import { getApiBaseUrl } from './api'

/** Public STUN servers: find the public address, but cannot relay media. */
const STUN_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
]

const FETCH_TIMEOUT_MS = 4000
/** Reuse one TURN credential for a few calls, to stay well under the server's rate limit. */
const MAX_CALLS_PER_CREDENTIAL = 3
/** Fetch a new credential when the cached one expires within this margin. */
const EXPIRY_MARGIN_MS = 10 * 60 * 1000

let cached: { servers: RTCIceServer[]; expiresAt: number; uses: number } | null = null

/** TURN usernames are `<expiry-unix-seconds>:<random>`; read the expiry from the first TURN entry. */
function credentialExpiry(servers: RTCIceServer[]): number | null {
  for (const server of servers) {
    if (typeof server.username !== 'string') continue
    const seconds = Number(server.username.split(':')[0])
    if (Number.isFinite(seconds) && seconds > 0) return seconds * 1000
  }
  return null
}

/**
 * ICE servers for a call. The server issues short-lived TURN credentials, so the
 * TURN secret never reaches the browser. TURN relays media when a direct path is
 * blocked (carrier/CGNAT mobile networks, strict firewalls). If the request fails
 * we fall back to STUN only, which works on most networks but not all.
 */
export async function fetchIceServers(): Promise<RTCIceServer[]> {
  if (cached && cached.uses < MAX_CALLS_PER_CREDENTIAL && cached.expiresAt - Date.now() > EXPIRY_MARGIN_MS) {
    cached.uses += 1
    return cached.servers
  }
  cached = null
  const servers = await requestIceServers()
  const expiresAt = credentialExpiry(servers)
  // Only TURN responses are cached; after a STUN fallback the next call retries the server.
  if (expiresAt !== null) cached = { servers, expiresAt, uses: 1 }
  return servers
}

async function requestIceServers(): Promise<RTCIceServer[]> {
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
