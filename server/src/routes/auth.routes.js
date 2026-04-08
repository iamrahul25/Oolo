const express = require('express')
const { postGoogleAuth, postRefreshAuth } = require('../controllers/auth.controller')

function createAuthRoutes({ log }) {
  const router = express.Router()
  router.post('/auth/google', (req, res) => postGoogleAuth(req, res, { log }))
  router.post('/auth/refresh', (req, res) => postRefreshAuth(req, res, { log }))
  return router
}

module.exports = { createAuthRoutes }
