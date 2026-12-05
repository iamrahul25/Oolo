const express = require('express')
const { postReport } = require('../controllers/reports.controller')

function createReportsRoutes({ log, endCallForReport }) {
  const router = express.Router()
  router.post('/api/reports', (req, res) => postReport(req, res, { log, endCallForReport }))
  return router
}

module.exports = { createReportsRoutes }
