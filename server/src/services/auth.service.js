const { OAuth2Client } = require('google-auth-library')
const jwt = require('jsonwebtoken')
const { prisma, withDbRetry } = require('../db/prisma')

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID
const JWT_SECRET = process.env.JWT_SECRET

function assertAuthConfig() {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID is required for Google Sign-In')
  }
  if (!JWT_SECRET || JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET is required (min 16 chars) for signing session tokens')
  }
}

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null

async function verifyGoogleIdToken(idToken) {
  if (!googleClient) throw new Error('Google client not configured')
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: GOOGLE_CLIENT_ID,
  })
  const payload = ticket.getPayload()
  if (!payload) throw new Error('Invalid Google token')
  return payload
}

async function upsertUserFromGooglePayload(payload) {
  const googleId = payload.sub
  const email = payload.email
  const name = payload.name || payload.given_name || null
  const picture = payload.picture || null
  const emailVerified = !!payload.email_verified

  if (!googleId || !email) {
    throw new Error('Google token missing required fields')
  }

  if (!process.env.DATABASE_URL) {
    return {
      id: null,
      google_id: googleId,
      email,
      name,
      picture,
      email_verified: emailVerified,
    }
  }

  const user = await withDbRetry(() =>
    prisma.user.upsert({
      where: { googleId },
      update: { email, name, picture, emailVerified },
      create: { googleId, email, name, picture, emailVerified },
    })
  )

  return {
    id: user.id,
    google_id: user.googleId,
    email: user.email,
    name: user.name,
    picture: user.picture,
    email_verified: user.emailVerified,
  }
}

/**
 * Sign a short-lived access token (e.g. 1 hour).
 */
function signAccessJwt(userRow) {
  return jwt.sign(
    {
      sub: userRow.google_id,
      userId: userRow.id,
      email: userRow.email,
      name: userRow.name,
      picture: userRow.picture,
    },
    JWT_SECRET,
    { expiresIn: '3d' }
  )
}

/**
 * Sign a long-lived refresh token (e.g. 30 days).
 */
function signRefreshJwt(userRow) {
  return jwt.sign(
    {
      sub: userRow.google_id,
      userId: userRow.id,
    },
    JWT_SECRET,
    { expiresIn: '30d' }
  )
}

/**
 * Verify a refresh token and return the payload.
 */
function verifyRefreshJwt(token) {
  try {
    return jwt.verify(token, JWT_SECRET)
  } catch (_e) {
    return null
  }
}

/**
 * Save the refresh token to the database for a user.
 */
async function saveRefreshToken(userId, refreshToken) {
  if (!process.env.DATABASE_URL || !userId) return
  await withDbRetry(() =>
    prisma.user.update({
      where: { id: userId },
      data: { refreshToken },
    })
  )
}

async function ensureUserIdFromDb(req) {
  if (req.user.userId || !req.user.sub || !process.env.DATABASE_URL) return

  await withDbRetry(async () => {
    const existing = await prisma.user.findUnique({
      where: { googleId: req.user.sub },
      select: { id: true },
    })
    if (existing?.id) {
      req.user.userId = existing.id
      return
    }

    const user = await prisma.user.upsert({
      where: { googleId: req.user.sub },
      update: {
        email: req.user.email || '',
        name: req.user.name,
        picture: req.user.picture,
      },
      create: {
        googleId: req.user.sub,
        email: req.user.email || '',
        name: req.user.name,
        picture: req.user.picture,
        emailVerified: false,
      },
      select: { id: true },
    })
    if (user?.id) req.user.userId = user.id
  })
}

module.exports = {
  assertAuthConfig,
  verifyGoogleIdToken,
  upsertUserFromGooglePayload,
  signAccessJwt,
  signRefreshJwt,
  verifyRefreshJwt,
  saveRefreshToken,
  ensureUserIdFromDb,
}

