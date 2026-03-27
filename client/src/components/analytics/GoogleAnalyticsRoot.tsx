import React, { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import {
  ensureGoogleAnalyticsLoaded,
  getGaMeasurementId,
  sendGaPageView,
} from '../../lib/googleAnalytics'

export function GoogleAnalyticsRoot({ children }: { children: React.ReactNode }) {
  const location = useLocation()
  const measurementId = getGaMeasurementId()
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!measurementId) return
    let cancelled = false
    void ensureGoogleAnalyticsLoaded(measurementId).then(() => {
      if (!cancelled) setReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [measurementId])

  useEffect(() => {
    if (!measurementId || !ready) return
    const pagePath = `${location.pathname}${location.search}`
    sendGaPageView(measurementId, pagePath)
  }, [measurementId, ready, location.pathname, location.search])

  return <>{children}</>
}
