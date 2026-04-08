const {
  assertAuthConfig,
  verifyGoogleIdToken,
  upsertUserFromGooglePayload,
  signAccessJwt,
  signRefreshJwt,
  verifyRefreshJwt,
  saveRefreshToken,
} = require('../services/auth.service')
const { prisma, withDbRetry } = require('../db/prisma')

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
    
    const token = signAccessJwt(userRow)
    const refreshToken = signRefreshJwt(userRow)

    if (userRow.id) {
      await saveRefreshToken(userRow.id, refreshToken)
    }

    if (log && userRow.id) {
      log(`✅ Google sign-in for user ${userRow.email} (${userRow.id})`, 'success')
    }

    return res.json({
      token,
      refreshToken,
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

async function postRefreshAuth(req, res, { log }) {
  const { refreshToken } = req.body
  if (!refreshToken) {
    return res.status(400).json({ error: 'Bad Request', message: 'Missing refresh token' })
  }

  const payload = verifyRefreshJwt(refreshToken)
  if (!payload || !payload.userId) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired refresh token' })
  }

  try {
    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: payload.userId },
      })
    )

    if (!user || user.refreshToken !== refreshToken) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Token revoked or user not found' })
    }

    const userRow = {
      id: user.id,
      google_id: user.googleId,
      email: user.email,
      name: user.name,
      picture: user.picture,
    }

    const newAccessToken = signAccessJwt(userRow)
    const newRefreshToken = signRefreshJwt(userRow)

    await saveRefreshToken(user.id, newRefreshToken)

    if (log) log(`🔄 Token refreshed for user ${user.email}`, 'info')

    return res.json({
      token: newAccessToken,
      refreshToken: newRefreshToken,
    })
  } catch (e) {
    console.error('Refresh token failed:', e)
    return res.status(500).json({ error: 'Internal Server Error' })
  }
}

module.exports = { postGoogleAuth, postRefreshAuth }

