const express = require('express')
const { getTurnCredentials } = require('../controllers/turn.controller')

function createTurnRoutes() {
  const router = express.Router()
  router.get('/api/turn-credentials', getTurnCredentials)
  return router
}

module.exports = { createTurnRoutes }
