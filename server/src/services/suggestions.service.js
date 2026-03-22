const { prisma, withDbRetry } = require('../db/prisma')

const MAX_DETAILS_WORDS = 1000

function wordCount(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length
}

function isModeratorEmail(email) {
  const raw = process.env.SUGGESTIONS_ADMIN_EMAILS
  if (!email || !raw) return false
  const set = new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  )
  return set.has(String(email).toLowerCase())
}

function serialize(row, hasVoted) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    details: row.details,
    authorId: row.authorId,
    authorName: row.authorName,
    authorImageUrl: row.authorImageUrl,
    upvotes: row.upvotes,
    hasVoted: !!hasVoted,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

async function listSuggestions({ skip, limit, userId }) {
  const take = Math.min(Math.max(Number(limit) || 50, 1), 100)
  const sk = Math.max(Number(skip) || 0, 0)

  const [rows, total] = await withDbRetry(() =>
    Promise.all([
      prisma.suggestion.findMany({
        skip: sk,
        take,
        orderBy: [{ createdAt: 'desc' }],
      }),
      prisma.suggestion.count(),
    ])
  )

  const ids = rows.map((r) => r.id)
  let votedSet = new Set()
  if (userId && ids.length) {
    const votes = await withDbRetry(() =>
      prisma.suggestionVote.findMany({
        where: { userId, suggestionId: { in: ids } },
        select: { suggestionId: true },
      })
    )
    votedSet = new Set(votes.map((v) => v.suggestionId))
  }

  const suggestions = rows.map((r) => serialize(r, votedSet.has(r.id)))
  return { suggestions, total }
}

async function listMySuggestions(userId) {
  const rows = await withDbRetry(() =>
    prisma.suggestion.findMany({
      where: { authorId: userId },
      orderBy: [{ createdAt: 'desc' }],
    })
  )
  const ids = rows.map((r) => r.id)
  let votedSet = new Set()
  if (ids.length) {
    const votes = await withDbRetry(() =>
      prisma.suggestionVote.findMany({
        where: { userId, suggestionId: { in: ids } },
        select: { suggestionId: true },
      })
    )
    votedSet = new Set(votes.map((v) => v.suggestionId))
  }
  return rows.map((r) => serialize(r, votedSet.has(r.id)))
}

async function createSuggestion({
  userId,
  title,
  category,
  details,
  authorName,
  authorImageUrl,
}) {
  const t = String(title || '').trim()
  if (!t) {
    const err = new Error('Title is required')
    err.statusCode = 400
    throw err
  }
  if (t.length > 500) {
    const err = new Error('Title is too long')
    err.statusCode = 400
    throw err
  }
  const wc = wordCount(details)
  if (wc > MAX_DETAILS_WORDS) {
    const err = new Error(`Details must be ${MAX_DETAILS_WORDS} words or fewer`)
    err.statusCode = 400
    throw err
  }
  const row = await withDbRetry(() =>
    prisma.suggestion.create({
      data: {
        title: t,
        category: String(category || '').trim() || 'Other',
        details: String(details || '').trim(),
        authorId: userId,
        authorName: String(authorName || 'Anonymous').slice(0, 255),
        authorImageUrl: String(authorImageUrl || '').slice(0, 2000),
      },
    })
  )
  return serialize(row, false)
}

async function getSuggestionById(id) {
  return withDbRetry(() => prisma.suggestion.findUnique({ where: { id } }))
}

async function updateSuggestionContent({ id, userId, title, category, details }) {
  const existing = await getSuggestionById(id)
  if (!existing) {
    const err = new Error('Suggestion not found')
    err.statusCode = 404
    throw err
  }
  if (existing.authorId !== userId) {
    const err = new Error('Forbidden')
    err.statusCode = 403
    throw err
  }
  const t = String(title || '').trim()
  if (!t) {
    const err = new Error('Title is required')
    err.statusCode = 400
    throw err
  }
  if (t.length > 500) {
    const err = new Error('Title is too long')
    err.statusCode = 400
    throw err
  }
  const wc = wordCount(details)
  if (wc > MAX_DETAILS_WORDS) {
    const err = new Error(`Details must be ${MAX_DETAILS_WORDS} words or fewer`)
    err.statusCode = 400
    throw err
  }
  const row = await withDbRetry(() =>
    prisma.suggestion.update({
      where: { id },
      data: {
        title: t,
        category: String(category || '').trim() || 'Other',
        details: String(details || '').trim(),
      },
    })
  )
  const voted = await withDbRetry(() =>
    prisma.suggestionVote.findUnique({
      where: { suggestionId_userId: { suggestionId: id, userId } },
    })
  )
  return serialize(row, !!voted)
}

async function toggleVote({ suggestionId, userId }) {
  const existing = await getSuggestionById(suggestionId)
  if (!existing) {
    const err = new Error('Suggestion not found')
    err.statusCode = 404
    throw err
  }

  return withDbRetry(async () => {
    const vote = await prisma.suggestionVote.findUnique({
      where: {
        suggestionId_userId: { suggestionId, userId },
      },
    })

    if (vote) {
      await prisma.$transaction([
        prisma.suggestionVote.delete({ where: { id: vote.id } }),
        prisma.suggestion.update({
          where: { id: suggestionId },
          data: { upvotes: { decrement: 1 } },
        }),
      ])
      const row = await prisma.suggestion.findUnique({ where: { id: suggestionId } })
      return { upvotes: row.upvotes, hasVoted: false }
    }

    await prisma.$transaction([
      prisma.suggestionVote.create({
        data: { suggestionId, userId },
      }),
      prisma.suggestion.update({
        where: { id: suggestionId },
        data: { upvotes: { increment: 1 } },
      }),
    ])
    const row = await prisma.suggestion.findUnique({ where: { id: suggestionId } })
    return { upvotes: row.upvotes, hasVoted: true }
  })
}

async function deleteSuggestion({ id, userId, moderatorEmail }) {
  const existing = await getSuggestionById(id)
  if (!existing) {
    const err = new Error('Suggestion not found')
    err.statusCode = 404
    throw err
  }
  const mod = isModeratorEmail(moderatorEmail)
  if (existing.authorId !== userId && !mod) {
    const err = new Error('Forbidden')
    err.statusCode = 403
    throw err
  }
  await withDbRetry(() => prisma.suggestion.delete({ where: { id } }))
}

module.exports = {
  MAX_DETAILS_WORDS,
  isModeratorEmail,
  listSuggestions,
  listMySuggestions,
  createSuggestion,
  updateSuggestionContent,
  toggleVote,
  deleteSuggestion,
  serialize,
  getSuggestionById,
}
