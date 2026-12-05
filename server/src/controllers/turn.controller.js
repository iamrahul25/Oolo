const { buildIceServers } = require('../services/turn.service')

/** GET /api/turn-credentials — ICE servers (STUN, plus short-lived TURN when configured). */
function getTurnCredentials(_req, res) {
  const { iceServers, turnEnabled, ttl } = buildIceServers()
  res.set('Cache-Control', 'no-store')
  return res.json({ iceServers, turnEnabled, ttl })
}

module.exports = { getTurnCredentials }
