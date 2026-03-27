const express = require('express')
const { getMetrics } = require('../controllers/metrics.controller')
const { requireMetricsAuth } = require('../middleware/requireMetricsAuth')

function createMetricsRoutes() {
  const router = express.Router()
  router.get('/api/metrics', requireMetricsAuth, getMetrics)
  return router
}

module.exports = { createMetricsRoutes }
