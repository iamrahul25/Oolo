const { ensureUserIdFromDb } = require('../services/auth.service')
const {
  listSuggestions,
  listMySuggestions,
  createSuggestion,
  updateSuggestionContent,
  toggleVote,
  deleteSuggestion,
  isModeratorEmail,
} = require('../services/suggestions.service')

async function attachUserId(req, res, next) {
  try {
    await ensureUserIdFromDb(req)
    if (!req.user.userId) {
      return res.status(403).json({ error: 'Complete sign-in to use suggestions (user id missing).' })
    }
    return next()
  } catch (e) {
    return next(e)
  }
}

async function getList(req, res) {
  try {
    const skip = req.query.skip
    const limit = req.query.limit
    const { suggestions, total } = await listSuggestions({
      skip,
      limit,
      userId: req.user.userId,
    })
    const moderator = isModeratorEmail(req.user.email)
    return res.json({ suggestions, total, moderator })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('suggestions list:', e)
    return res.status(500).json({ error: 'Failed to load suggestions' })
  }
}

async function getMine(req, res) {
  try {
    const suggestions = await listMySuggestions(req.user.userId)
    const moderator = isModeratorEmail(req.user.email)
    return res.json({ suggestions, moderator })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('suggestions mine:', e)
    return res.status(500).json({ error: 'Failed to load your suggestions' })
  }
}

async function postSuggestion(req, res) {
  try {
    const { title, category, details, authorName, authorImageUrl } = req.body || {}
    const row = await createSuggestion({
      userId: req.user.userId,
      title,
      category,
      details,
      authorName: authorName || req.user.name,
      authorImageUrl: authorImageUrl || req.user.picture || '',
    })
    return res.status(201).json(row)
  } catch (e) {
    const code = e.statusCode || 500
    if (code >= 500) {
      // eslint-disable-next-line no-console
      console.error('suggestions create:', e)
    }
    return res.status(code).json({ error: e.message || 'Failed to create suggestion' })
  }
}

async function patchSuggestion(req, res) {
  try {
    const { id } = req.params
    const { title, category, details } = req.body || {}
    const row = await updateSuggestionContent({
      id,
      userId: req.user.userId,
      title,
      category,
      details,
    })
    return res.json(row)
  } catch (e) {
    const code = e.statusCode || 500
    if (code >= 500) {
      // eslint-disable-next-line no-console
      console.error('suggestions patch:', e)
    }
    return res.status(code).json({ error: e.message || 'Failed to update suggestion' })
  }
}

async function postVote(req, res) {
  try {
    const { id } = req.params
    const result = await toggleVote({ suggestionId: id, userId: req.user.userId })
    return res.json(result)
  } catch (e) {
    const code = e.statusCode || 500
    if (code >= 500) {
      // eslint-disable-next-line no-console
      console.error('suggestions vote:', e)
    }
    return res.status(code).json({ error: e.message || 'Vote failed' })
  }
}

async function removeSuggestion(req, res) {
  try {
    const { id } = req.params
    await deleteSuggestion({
      id,
      userId: req.user.userId,
      moderatorEmail: req.user.email,
    })
    return res.status(204).send()
  } catch (e) {
    const code = e.statusCode || 500
    if (code >= 500) {
      // eslint-disable-next-line no-console
      console.error('suggestions delete:', e)
    }
    return res.status(code).json({ error: e.message || 'Failed to delete' })
  }
}

module.exports = {
  attachUserId,
  getList,
  getMine,
  postSuggestion,
  patchSuggestion,
  postVote,
  removeSuggestion,
}
