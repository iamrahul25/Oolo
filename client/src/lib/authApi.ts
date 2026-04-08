/**
 * Returns the REST API base URL from VITE_SIGNALING_SERVER_URL.
 * Set it to http://... for local dev or https://... for production.
 */
export function getApiBaseUrl(): string {
  const url = import.meta.env.VITE_SIGNALING_SERVER_URL as string | undefined
  if (!url) throw new Error('VITE_SIGNALING_SERVER_URL is not set.')
  return url.replace(/\/$/, '')
}

/** API host for lightweight checks when env may be unset (same default as App.tsx). */
export function getSignalingServerBaseUrlOrFallback(): string {
  const url = import.meta.env.VITE_SIGNALING_SERVER_URL as string | undefined
  return (url || 'http://localhost:4001').replace(/\/$/, '')
}

export type BackendHealthResult =
  | { ok: true; message?: string }
  | { ok: false; message: string }

/**
 * GET /health — confirms the backend process is up and responding.
 */
export async function fetchBackendHealth(): Promise<BackendHealthResult> {
  const base = getSignalingServerBaseUrlOrFallback()
  const controller = new AbortController()
  const timeoutMs = 8000
  const t = window.setTimeout(() => controller.abort(), timeoutMs)
  try {
    const res = await fetch(`${base}/health`, {
      method: 'GET',
      signal: controller.signal,
      credentials: 'omit',
    })
    window.clearTimeout(t)
    if (!res.ok) {
      return {
        ok: false,
        message: `Server responded with HTTP ${res.status}. It may still be starting or misconfigured.`,
      }
    }
    let data: unknown
    try {
      data = await res.json()
    } catch {
      return { ok: false, message: 'Server returned an invalid health response.' }
    }
    const body = data as { ok?: unknown; status?: unknown; message?: unknown }
    if (body.ok === true || body.status === 'ok') {
      const msg = typeof body.message === 'string' ? body.message : 'Server is running.'
      return { ok: true, message: msg }
    }
    return { ok: false, message: 'Server health check did not confirm the API is ready.' }
  } catch (e) {
    window.clearTimeout(t)
    const aborted = e instanceof Error && e.name === 'AbortError'
    return {
      ok: false,
      message: aborted
        ? 'The server did not respond in time. It may be offline or unreachable.'
        : 'Cannot reach the Oolo server. It may be offline — check your network or start the backend.',
    }
  }
}

const TOKEN_KEY = 'oolo_auth_token'
const REFRESH_TOKEN_KEY = 'oolo_refresh_token'
const USER_KEY = 'oolo_auth_user'

export interface AuthUser {
  /** Google subject id */
  sub: string
  /** Database user id (UUID), present when user was saved to DB */
  id?: string
  email?: string
  name?: string
  picture?: string
  gender?: string | null
  country?: string | null
  onboarded_at?: string | null
}

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function getStoredRefreshToken(): string | null {
  try {
    return localStorage.getItem(REFRESH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function setAuthSession(token: string, refreshToken: string, user: AuthUser): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

/**
 * Merge updates into the stored user (e.g. after onboarding or fetchMe).
 * Use so that getStoredUser() returns the latest country/gender when sending setUsername.
 */
export function updateStoredUser(updates: Partial<AuthUser>): void {
  const token = getStoredToken()
  const refreshToken = getStoredRefreshToken()
  const current = getStoredUser()
  if (!token || !refreshToken || !current) return
  setAuthSession(token, refreshToken, { ...current, ...updates })
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(REFRESH_TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

/**
 * Exchange Google ID token (credential) for app JWT + user profile.
 */
export async function signInWithGoogleCredential(credential: string): Promise<{ token: string; refreshToken: string; user: AuthUser }> {
  const base = getApiBaseUrl()
  const res = await fetch(`${base}/auth/google`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { message?: string }).message || res.statusText || 'Sign-in failed')
  }
  const data = (await res.json()) as { token: string; refreshToken: string; user: AuthUser }
  setAuthSession(data.token, data.refreshToken, data.user)
  return data
}

let isRefreshing = false
let refreshSubscribers: ((token: string) => void)[] = []

function subscribeTokenRefresh(cb: (token: string) => void) {
  refreshSubscribers.push(cb)
}

function onRefreshed(token: string) {
  refreshSubscribers.map((cb) => cb(token))
  refreshSubscribers = []
}

/**
 * Call the refresh endpoint to get a new access token pair.
 */
export async function refreshAccessToken(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken()
  if (!refreshToken) return null

  try {
    const base = getApiBaseUrl()
    const res = await fetch(`${base}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    })

    if (!res.ok) {
      clearAuthSession()
      return null
    }

    const data = (await res.json()) as { token: string; refreshToken: string }
    const user = getStoredUser()
    if (user) {
      setAuthSession(data.token, data.refreshToken, user)
    }
    return data.token
  } catch (e) {
    console.error('Failed to refresh token:', e)
    clearAuthSession()
    return null
  }
}

/**
 * Fetch the current user profile from the server (includes onboarding fields).
 * Returns null if no token is stored or the request fails.
 */
export async function fetchMe(): Promise<AuthUser | null> {
  const token = getStoredToken()
  if (!token) return null
  try {
    const res = await fetchWithAuth('/api/me')
    if (!res.ok) return null
    const data = (await res.json()) as { user: AuthUser }
    return data.user
  } catch {
    return null
  }
}

/**
 * Save gender and country to the backend after onboarding.
 */
export async function saveOnboardingData(gender: string, country: string): Promise<void> {
  const res = await fetchWithAuth('/api/onboarding', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ gender, country }),
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({}))
    throw new Error((err as { error?: string }).error || 'Failed to save onboarding data')
  }
}

/**
 * Call a protected route with Bearer token (after Google sign-in).
 * Now includes automatic retry on 401 by attempting a token refresh.
 */
export async function fetchWithAuth(path: string, init?: RequestInit): Promise<Response> {
  const base = getApiBaseUrl()
  const url = `${base}${path.startsWith('/') ? path : '/' + path}`
  
  const getHeaders = (token: string | null) => {
    const headers = new Headers(init?.headers)
    if (token) headers.set('Authorization', `Bearer ${token}`)
    return headers
  }

  const token = getStoredToken()
  const res = await fetch(url, { ...init, headers: getHeaders(token) })

  // If unauthorized and we have a refresh token, try to refresh
  if (res.status === 401 && getStoredRefreshToken()) {
    if (!isRefreshing) {
      isRefreshing = true
      const newToken = await refreshAccessToken()
      isRefreshing = false
      if (newToken) {
        onRefreshed(newToken)
      } else {
        // Refresh failed, clear session and return original 401
        clearAuthSession()
        return res
      }
    }

    // Wait for the refresh to complete if another request is already refreshing
    const retryRes = await new Promise<Response>((resolve) => {
      subscribeTokenRefresh(async (newToken) => {
        resolve(fetch(url, { ...init, headers: getHeaders(newToken) }))
      })
      
      // If refresh fails while we are waiting
      setTimeout(() => {
        if (isRefreshing) return // still refreshing
        if (!getStoredToken()) {
          resolve(res) // just return the original 401
        }
      }, 10000)
    })
    
    return retryRes
  }

  return res
}
