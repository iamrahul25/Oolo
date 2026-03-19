const {
  assertAuthConfig,
  verifyGoogleIdToken,
  upsertUserFromGooglePayload,
  signAppJwt,
} = require('../services/auth.service')

async function postGoogleAuth(req, res, { log }) {
  try {
    assertAuthConfig()
  } catch (e) {
    return res.status(503).json({ error: 'Auth not configured', message: e.message })
  }

  const credential = req.body && req.body.credential
  if (!credential || typeof credential !== 'string') {
    return res.status(400).json({ error: 'Bad Request', message: 'Missing credential (Google ID token)' })
  }

  try {
    const payload = await verifyGoogleIdToken(credential)
    const userRow = await upsertUserFromGooglePayload(payload)
    const token = signAppJwt(userRow)

    if (log && userRow.id) {
      log(`✅ Google sign-in for user ${userRow.email} (${userRow.id})`, 'success')
    }

    return res.json({
      token,
      user: {
        sub: userRow.google_id,
        id: userRow.id ?? undefined,
        email: userRow.email,
        name: userRow.name,
        picture: userRow.picture,
      },
    })
  } catch (e) {
    if (e.message === 'Google token missing required fields') {
      return res.status(400).json({ error: 'Bad Request', message: e.message })
    }
    // eslint-disable-next-line no-console
    console.error('Google token verify / auth failed:', e.message || e)
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid Google credential' })
  }
}

module.exports = { postGoogleAuth }

