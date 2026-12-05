/**
 * Central route path constants for the app.
 * Use these with <Link to={ROUTES.START} /> and navigate(ROUTES.CALL).
 */
export const ROUTES = {
  HOME: '/',
  START: '/start',
  CALL: '/call',
  TERMS: '/terms',
  PRIVACY: '/privacy',
  SAFETY: '/safety',
  HELP: '/help',
  METRICS: '/metrics',
} as const

export type RoutePath = (typeof ROUTES)[keyof typeof ROUTES]
