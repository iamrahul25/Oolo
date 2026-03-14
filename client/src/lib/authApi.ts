/**
 * Returns the REST API base URL from VITE_SIGNALING_SERVER_URL.
 * Set it to http://... for local dev or https://... for production.
 */
export function getApiBaseUrl(): string {
  const url = import.meta.env.VITE_SIGNALING_SERVER_URL as string | undefined
  if (!url) throw new Error('VITE_SIGNALING_SERVER_URL is not set.')
  return url.replace(/\/$/, '')
}

const TOKEN_KEY = 'oolo_auth_token'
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

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    if (!raw) return null
    return JSON.parse(raw) as AuthUser
  } catch {
    return null
  }
}

export function setAuthSession(token: string, user: AuthUser): void {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

/**
 * Merge updates into the stored user (e.g. after onboarding or fetchMe).
 * Use so that getStoredUser() returns the latest country/gender when sending setUsername.
 */
export function updateStoredUser(updates: Partial<AuthUser>): void {
  const token = getStoredToken()
  const current = getStoredUser()
  if (!token || !current) return
  setAuthSession(token, { ...current, ...updates })
}

export function clearAuthSession(): void {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

/**
 * Exchange Google ID token (credential) for app JWT + user profile.
 */
export async function signInWithGoogleCredential(credential: string): Promise<{ token: string; user: AuthUser }> {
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
  const data = (await res.json()) as { token: string; user: AuthUser }
  setAuthSession(data.token, data.user)
  return data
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
 */
export async function fetchWithAuth(path: string, init?: RequestInit): Promise<Response> {
  const token = getStoredToken()
  const base = getApiBaseUrl()
  const headers = new Headers(init?.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return fetch(`${base}${path.startsWith('/') ? path : '/' + path}`, { ...init, headers })
}
