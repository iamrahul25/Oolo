const express = require('express')
const { requireAuth } = require('../middleware/requireAuth')
const { getMe, getReportStatus, postOnboarding } = require('../controllers/users.controller')

function createUsersRoutes() {
  const router = express.Router()
  router.get('/api/me', requireAuth, getMe)
  router.get('/api/report-status', requireAuth, getReportStatus)
  router.post('/api/onboarding', requireAuth, postOnboarding)
  return router
}

module.exports = { createUsersRoutes }

