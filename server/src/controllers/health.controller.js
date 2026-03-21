function buildHealthPayload() {
  return {
    ok: true,
    status: 'ok',
    message: 'Server is running',
    uptimeSeconds: Math.floor(process.uptime()),
  }
}

/** GET /api/health */
function getHealth(_req, res) {
  return res.json(buildHealthPayload())
}

/** GET /health — same payload for load balancers & simple uptime checks */
function getHealthAlias(_req, res) {
  return res.json(buildHealthPayload())
}

module.exports = { getHealth, getHealthAlias }
