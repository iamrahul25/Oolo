const express = require('express')
const { requireAuth } = require('../middleware/requireAuth')
const {
  getMe,
  getReportStatus,
  postOnboarding,
  getPeerRatingStats,
  getMyPeerRating,
  postRatePeer,
} = require('../controllers/users.controller')

function createUsersRoutes() {
  const router = express.Router()
  router.get('/api/me', requireAuth, getMe)
  router.get('/api/report-status', requireAuth, getReportStatus)
  router.post('/api/onboarding', requireAuth, postOnboarding)
  router.get('/api/users/:userId/peer-rating-stats', getPeerRatingStats)
  router.get('/api/users/:userId/my-peer-rating', requireAuth, getMyPeerRating)
  router.post('/api/users/:userId/rate-peer', requireAuth, postRatePeer)
  return router
}

module.exports = { createUsersRoutes }

