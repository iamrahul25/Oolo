const { requireAuth } = require('./requireAuth')

/**
 * If METRICS_SECRET is set, require matching X-Metrics-Secret (for ops / monitoring).
 * Otherwise fall back to JWT requireAuth (same as other protected API routes).
 */
function requireMetricsAuth(req, res, next) {
  const secret = process.env.METRICS_SECRET
  if (typeof secret === 'string' && secret.length > 0) {
    const header = req.headers['x-metrics-secret']
    if (header === secret) return next()
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or missing X-Metrics-Secret' })
  }
  return requireAuth(req, res, next)
}

module.exports = { requireMetricsAuth }
