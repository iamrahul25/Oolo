import React, { useEffect, useMemo } from 'react'
import { useLocation } from 'react-router-dom'
import { PostHogProvider } from 'posthog-js/react'
import { initPostHog, isPostHogEnabled, posthog } from '../../lib/posthog'

function PostHogPageCapture() {
  const location = useLocation()

  useEffect(() => {
    if (!isPostHogEnabled()) return
    posthog.capture('$pageview', {
      $current_url: window.location.href,
    })
  }, [location.pathname, location.search])

  return null
}

export function PostHogRoot({ children }: { children: React.ReactNode }) {
  const client = useMemo(() => initPostHog(), [])

  if (!client) {
    return <>{children}</>
  }

  return (
    <PostHogProvider client={client}>
      <PostHogPageCapture />
      {children}
    </PostHogProvider>
  )
}
