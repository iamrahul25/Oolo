import posthog from 'posthog-js'

const apiKey = (import.meta.env.VITE_POSTHOG_KEY as string | undefined)?.trim()
const apiHost =
  (import.meta.env.VITE_POSTHOG_HOST as string | undefined)?.trim() || 'https://us.i.posthog.com'

function normalizeSignalingBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '').toLowerCase()
}

/**
 * PostHog runs only when the app is pointed at the production API URL
 * (VITE_SIGNALING_SERVER_URL matches VITE_SIGNALING_SERVER_URL_PRODUCTION).
 * Local dev (e.g. localhost) will not send analytics.
 */
export function isPostHogProductionContext(): boolean {
  const current = (import.meta.env.VITE_SIGNALING_SERVER_URL as string | undefined)?.trim()
  const production = (import.meta.env.VITE_SIGNALING_SERVER_URL_PRODUCTION as string | undefined)?.trim()
  if (!current || !production) return false
  return normalizeSignalingBaseUrl(current) === normalizeSignalingBaseUrl(production)
}

let initialized = false

export function isPostHogEnabled(): boolean {
  return Boolean(apiKey) && isPostHogProductionContext()
}

/** Call once before using the client. Safe to call multiple times. */
export function initPostHog(): typeof posthog | null {
  if (!isPostHogEnabled()) return null
  if (!initialized) {
    posthog.init(apiKey, {
      api_host: apiHost,
      person_profiles: 'identified_only',
      capture_pageview: false,
      capture_pageleave: true,
      persistence: 'localStorage+cookie',
    })
    initialized = true
  }
  return posthog
}

export function identifyPostHogUser(distinctId: string, props?: { email?: string; name?: string }): void {
  if (!initialized || !isPostHogEnabled()) return
  posthog.identify(distinctId, {
    ...(props?.email != null && props.email !== '' ? { email: props.email } : {}),
    ...(props?.name != null && props.name !== '' ? { name: props.name } : {}),
  })
}

export function resetPostHogUser(): void {
  if (!initialized || !apiKey) return
  posthog.reset()
}

/** Custom product events (e.g. capturePostHogEvent('call_started', { queue: 3 })). */
export function capturePostHogEvent(event: string, properties?: Record<string, unknown>): void {
  if (!initialized || !isPostHogEnabled()) return
  posthog.capture(event, properties)
}

export { posthog }
