const { prisma, withDbRetry } = require('../db/prisma')

function normalizeEnum(v, allowed, fallback) {
  const val = typeof v === 'string' ? v.toLowerCase() : ''
  return allowed.includes(val) ? val : fallback
}

/** Reports are an anonymous log: there are no user accounts to link them to. */
async function createReport({ issueType, issueDetail, severity }) {
  if (!issueType || typeof issueType !== 'string') {
    const err = new Error('issue_type is required')
    err.statusCode = 400
    throw err
  }

  if (!process.env.DATABASE_URL) {
    return { saved: false, report: null }
  }

  const safeSeverity = normalizeEnum(severity, ['very low', 'low', 'medium', 'high', 'very high'], 'low')
  const detail = typeof issueDetail === 'string' && issueDetail.trim() ? issueDetail.trim().slice(0, 2000) : null

  const report = await withDbRetry(() =>
    prisma.report.create({
      data: {
        issueType: issueType.slice(0, 100),
        issueDetail: detail,
        severity: safeSeverity,
        status: 'pending',
      },
      select: { id: true, createdAt: true, status: true, severity: true },
    })
  )

  return { saved: true, report }
}

module.exports = { createReport }
