const express = require('express')
const { requireAuth } = require('../middleware/requireAuth')
const {
  attachUserId,
  getList,
  getMine,
  postSuggestion,
  patchSuggestion,
  postVote,
  removeSuggestion,
} = require('../controllers/suggestions.controller')

function createSuggestionsRoutes() {
  const router = express.Router()
  const auth = [requireAuth, attachUserId]

  router.get('/api/suggestions/my', auth, getMine)
  router.get('/api/suggestions', auth, getList)
  router.post('/api/suggestions', auth, postSuggestion)
  router.patch('/api/suggestions/:id', auth, patchSuggestion)
  router.post('/api/suggestions/:id/vote', auth, postVote)
  router.delete('/api/suggestions/:id', auth, removeSuggestion)

  return router
}

module.exports = { createSuggestionsRoutes }
