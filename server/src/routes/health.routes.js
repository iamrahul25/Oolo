const express = require('express')
const { getHealth, getHealthAlias } = require('../controllers/health.controller')

function createHealthRoutes() {
  const router = express.Router()
  router.get('/api/health', getHealth)
  router.get('/health', getHealthAlias)
  return router
}

module.exports = { createHealthRoutes }

