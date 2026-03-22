const { prisma, withDbRetry } = require('../db/prisma')
const { ensureUserIdFromDb } = require('../services/auth.service')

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

module.exports = { getMe, getReportStatus, postOnboarding }

