require('dotenv').config()
const { PrismaClient } = require('@prisma/client')

// Singleton PrismaClient for the whole process.
// Keep logging minimal by default; enable query logs only when needed.
const prisma = new PrismaClient({
  log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
})

/**
 * Postgres / poolers often close idle TCP connections. Prisma may then hand out a dead
 * socket and the engine logs: Error { kind: Closed, cause: None }.
 * Reconnect and retry the whole operation once (safe for idempotent flows and full transactions).
 */
function isRecoverableConnectionError(err, depth = 0) {
  if (!err || depth > 5) return false
  const msg = String(err.message || '')
  if (msg.includes('Closed') || msg.includes('kind: Closed')) return true
  if (/connection.*closed/i.test(msg) || /connection.*terminated/i.test(msg)) return true
  if (err.code === 'P1017') return true
  if (err.code === 'ECONNRESET' || err.code === 'EPIPE') return true
  // Prisma default maxWait is 2s; pool contention (e.g. Neon) can exceed that transiently.
  if (msg.includes('Unable to start a transaction in the given time')) return true
  if (err.cause && isRecoverableConnectionError(err.cause, depth + 1)) return true
  return false
}

async function reconnectPrisma() {
  await prisma.$disconnect().catch(() => {})
  await prisma.$connect()
}

async function withDbRetry(fn) {
  try {
    return await fn()
  } catch (err) {
    if (!isRecoverableConnectionError(err)) throw err
    await reconnectPrisma()
    return await fn()
  }
}

/** Options for interactive $transaction — avoid failing at default 2000ms maxWait under pool load. */
const defaultInteractiveTransactionOptions = {
  maxWait: 10_000,
  timeout: 15_000,
}

module.exports = { prisma, withDbRetry, defaultInteractiveTransactionOptions }

