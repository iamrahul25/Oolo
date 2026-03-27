/**
 * Central route path constants for the app.
 * Use these with <Link to={ROUTES.SIGN_IN} /> and navigate(ROUTES.CALL).
 */
export const ROUTES = {
  HOME: '/',
  SIGN_IN: '/sign-in',
  ONBOARDING: '/onboarding',
  CALL: '/call',
  TERMS: '/terms',
  PRIVACY: '/privacy',
  SAFETY: '/safety',
  HELP: '/help',
  SUGGESTIONS: '/suggestions',
  METRICS: '/metrics',
} as const

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES]
