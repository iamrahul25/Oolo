const express = require('express')
const { getTurnCredentials } = require('../controllers/turn.controller')
const { createRateLimiter } = require('../middleware/rateLimit')

// Each response mints a TURN credential, so limit how fast one client can mint them.
// Generous per IP because many mobile users share one carrier (CGNAT) address; the client
// also reuses a credential for a few calls. The global cap bounds the route even if the
// per-IP key is forged by someone bypassing Cloudflare.
const TEN_MINUTES = 10 * 60 * 1000

function createTurnRoutes() {
  const router = express.Router()
  const limit = createRateLimiter({ windowMs: TEN_MINUTES, max: 60, globalMax: 3000 })
  router.get('/api/turn-credentials', limit, getTurnCredentials)
  return router
}

module.exports = { createTurnRoutes }
