const {
  prisma,
  withDbRetry,
  defaultInteractiveTransactionOptions,
} = require('../db/prisma')
const { ensureUserIdFromDb } = require('../services/auth.service')

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function isUuid(s) {
  return typeof s === 'string' && UUID_RE.test(s)
}

async function getMe(req, res) {
  await ensureUserIdFromDb(req)
  if (!process.env.DATABASE_URL || !req.user.userId) {
    return res.json({ user: req.user })
  }

  try {
    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { gender: true, country: true, onboardedAt: true },
      })
    )
    return res.json({
      user: {
        ...req.user,
        gender: user?.gender || null,
        country: user?.country || null,
        onboarded_at: user?.onboardedAt || null,
      },
    })
  } catch (_e) {
    return res.json({ user: req.user })
  }
}

async function getReportStatus(req, res) {
  await ensureUserIdFromDb(req)
  if (!process.env.DATABASE_URL || !req.user.userId) {
    return res.json({ reported_count: 0 })
  }

  try {
    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { reportedCount: true },
      })
    )
    return res.json({ reported_count: user?.reportedCount ?? 0 })
  } catch (_e) {
    // Fail-open: allow access if schema/DB is unavailable
    return res.json({ reported_count: 0 })
  }
}

async function postOnboarding(req, res) {
  await ensureUserIdFromDb(req)
  const { gender, country } = req.body || {}

  if (!req.user.userId) {
    return res.status(400).json({ error: 'No database user ID in session. Sign in again.' })
  }
  if (!process.env.DATABASE_URL) {
    return res.json({ ok: true, saved: false })
  }

  try {
    await withDbRetry(() =>
      prisma.user.update({
        where: { id: req.user.userId },
        data: { gender: gender || null, country: country || null, onboardedAt: new Date() },
      })
    )
    return res.json({ ok: true, saved: true })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Failed to save onboarding data:', e.message || e)
    return res.status(500).json({ error: 'Failed to save onboarding data' })
  }
}

async function getPeerRatingStats(req, res) {
  const { userId } = req.params
  if (!isUuid(userId)) {
    return res.status(400).json({ error: 'Invalid user id' })
  }
  if (!process.env.DATABASE_URL) {
    return res.json({ rated_sum: 0, no_of_user_rated: 0 })
  }

  try {
    const user = await withDbRetry(() =>
      prisma.user.findUnique({
        where: { id: userId },
        select: { ratedSum: true, noOfUserRated: true },
      })
    )
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    return res.json({
      rated_sum: user.ratedSum,
      no_of_user_rated: user.noOfUserRated,
    })
  } catch (_e) {
    return res.status(500).json({ error: 'Failed to load peer rating' })
  }
}

async function getMyPeerRating(req, res) {
  await ensureUserIdFromDb(req)
  const { userId: ratedId } = req.params

  if (!isUuid(ratedId)) {
    return res.status(400).json({ error: 'Invalid user id' })
  }
  if (!req.user.userId) {
    return res.status(401).json({ error: 'Unauthorized' })
  }
  if (!process.env.DATABASE_URL) {
    return res.json({ my_rating: null })
  }

  try {
    const row = await withDbRetry(() =>
      prisma.peerRating.findUnique({
        where: {
          raterId_ratedId: { raterId: req.user.userId, ratedId },
        },
        select: { rating: true },
      })
    )
    return res.json({ my_rating: row?.rating ?? null })
  } catch (_e) {
    return res.status(500).json({ error: 'Failed to load your rating' })
  }
}

async function postRatePeer(req, res) {
  await ensureUserIdFromDb(req)
  const { userId: ratedId } = req.params
  const { rating: rawRating } = req.body || {}

  if (!isUuid(ratedId)) {
    return res.status(400).json({ error: 'Invalid user id' })
  }
  if (!req.user.userId) {
    return res.status(401).json({ error: 'Sign in to rate a peer.' })
  }
  if (ratedId === req.user.userId) {
    return res.status(400).json({ error: 'You cannot rate yourself.' })
  }

  const rating = typeof rawRating === 'string' ? parseInt(rawRating, 10) : rawRating
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) {
    return res.status(400).json({ error: 'Rating must be an integer from 1 to 10.' })
  }

  if (!process.env.DATABASE_URL) {
    return res.status(503).json({ error: 'Database not configured.' })
  }

  try {
    const result = await withDbRetry(() =>
      prisma.$transaction(async (tx) => {
        const ratedExists = await tx.user.findUnique({
          where: { id: ratedId },
          select: { id: true },
        })
        if (!ratedExists) {
          return { notFound: true }
        }

        const existing = await tx.peerRating.findUnique({
          where: {
            raterId_ratedId: { raterId: req.user.userId, ratedId },
          },
        })

        if (existing) {
          const delta = rating - existing.rating
          if (delta !== 0) {
            await tx.user.update({
              where: { id: ratedId },
              data: { ratedSum: { increment: delta } },
            })
          }
          await tx.peerRating.update({
            where: { id: existing.id },
            data: { rating },
          })
        } else {
          await tx.user.update({
            where: { id: ratedId },
            data: {
              ratedSum: { increment: rating },
              noOfUserRated: { increment: 1 },
            },
          })
          await tx.peerRating.create({
            data: {
              raterId: req.user.userId,
              ratedId,
              rating,
            },
          })
        }

        const updated = await tx.user.findUnique({
          where: { id: ratedId },
          select: { ratedSum: true, noOfUserRated: true },
        })
        return { user: updated }
      }, defaultInteractiveTransactionOptions)
    )

    if (result.notFound) {
      return res.status(404).json({ error: 'User not found' })
    }

    return res.json({
      rated_sum: result.user.ratedSum,
      no_of_user_rated: result.user.noOfUserRated,
    })
  } catch (e) {
    // eslint-disable-next-line no-console
    console.error('Failed to save peer rating:', e.message || e)
    return res.status(500).json({ error: 'Failed to save peer rating' })
  }
}

module.exports = {
  getMe,
  getReportStatus,
  postOnboarding,
  getPeerRatingStats,
  getMyPeerRating,
  postRatePeer,
}

