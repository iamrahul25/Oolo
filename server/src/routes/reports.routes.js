const express = require('express')
const { postReport } = require('../controllers/reports.controller')

function createReportsRoutes({ log, notifyDbUserById }) {
  const router = express.Router()
  router.post('/api/reports', (req, res) => postReport(req, res, { log, notifyDbUserById }))
  return router
}

module.exports = { createReportsRoutes }

