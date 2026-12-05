/**
 * /api/metrics is for ops only: it needs METRICS_SECRET set on the server and a matching
 * X-Metrics-Secret header. Without METRICS_SECRET the endpoint is off.
 */
function requireMetricsAuth(req, res, next) {
  const secret = process.env.METRICS_SECRET
  if (typeof secret !== 'string' || secret.length === 0) {
    return res.status(503).json({ error: 'Metrics disabled', message: 'Set METRICS_SECRET on the server to enable metrics.' })
  }
  if (req.headers['x-metrics-secret'] === secret) return next()
  return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or missing X-Metrics-Secret' })
}

module.exports = { requireMetricsAuth }
