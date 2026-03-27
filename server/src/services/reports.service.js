const {
  prisma,
  withDbRetry,
  defaultInteractiveTransactionOptions,
} = require('../db/prisma')

function normalizeStringId(v) {
  return typeof v === 'string' && v.trim() ? v.trim() : null
}

function normalizeEnum(v, allowed, fallback) {
  const val = typeof v === 'string' ? v.toLowerCase() : ''
  return allowed.includes(val) ? val : fallback
}

async function createReportAndUpdateCounts({
  userReportedId,
  userReporterId,
  issueType,
  issueDetail,
  severity,
  status,
}) {
  const safeUserReportedId = normalizeStringId(userReportedId)
  const safeUserReporterId = normalizeStringId(userReporterId)

  if (!issueType || typeof issueType !== 'string') {
    const err = new Error('issue_type is required')
    err.statusCode = 400
    throw err
  }

  if (!process.env.DATABASE_URL) {
    return { saved: false, report: null }
  }

  const safeSeverity = normalizeEnum(severity, ['very low', 'low', 'medium', 'high', 'very high'], 'low')
  const safeStatus = normalizeEnum(status, ['pending', 'under_review', 'resolved', 'dismissed'], 'pending')

  const report = await withDbRetry(() =>
    prisma.$transaction(async (tx) => {
      const created = await tx.report.create({
        data: {
          userReportedId: safeUserReportedId,
          userReporterId: safeUserReporterId,
          issueType,
          issueDetail: issueDetail || null,
          severity: safeSeverity,
          status: safeStatus,
        },
        select: { id: true, createdAt: true, status: true, severity: true },
      })

      if (safeUserReporterId) {
        await tx.user.update({
          where: { id: safeUserReporterId },
          data: { reportsCount: { increment: 1 } },
        })
      }

      if (safeUserReportedId) {
        await tx.user.update({
          where: { id: safeUserReportedId },
          data: { reportedCount: { increment: 1 } },
        })
      }

      return created
    }, defaultInteractiveTransactionOptions)
  )

  return { saved: true, report }
}

module.exports = { createReportAndUpdateCounts }

