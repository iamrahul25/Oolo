const express = require('express')
const { postGoogleAuth } = require('../controllers/auth.controller')

function createAuthRoutes({ log }) {
  const router = express.Router()
  router.post('/auth/google', (req, res) => postGoogleAuth(req, res, { log }))
  return router
}

module.exports = { createAuthRoutes }

