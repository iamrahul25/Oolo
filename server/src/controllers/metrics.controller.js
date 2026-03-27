const { buildMetricsPayload } = require('../services/metrics.service')

async function getMetrics(_req, res) {
  try {
    const payload = await buildMetricsPayload()
    return res.json(payload)
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Failed to collect metrics:', e.message || e)
    return res.status(500).json({ error: 'Failed to collect metrics' })
  }
}

module.exports = { getMetrics }
