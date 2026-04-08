require('dotenv').config()

const http = require('http')
const webpush = require('web-push')

const { prisma, withDbRetry } = require('./db/prisma')
const { log } = require('./lib/log')
const { createApp } = require('./app')
const { setupKeypressToggle } = require('./middleware/requestLogger')
const { attachWebSocketServer } = require('./realtime/ws')

const PORT = process.env.PORT || 4001

if (!process.env.ALLOWED_ORIGINS) {
  throw new Error('ALLOWED_ORIGINS environment variable is required. Please set it in your .env file.')
}
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())

function verifyOrigin(origin) {
  if (!origin) {
    log('Accepting connection with no origin (e.g. same-server request or non-browser client)', 'info')
    return true
  }
  const isAllowed = ALLOWED_ORIGINS.some((allowedOrigin) => {
    if (allowedOrigin.includes('*')) {
      const pattern = allowedOrigin.replace(/\*/g, '.*')
      const regex = new RegExp(`^${pattern}$`)
      return regex.test(origin)
    }
    return origin === allowedOrigin
  })

  if (!isAllowed) {
    log(`🚫 Origin REJECTED: ${origin}. Not in ALLOWED_ORIGINS: ${ALLOWED_ORIGINS.join(', ')}`, 'warning')
  } else {
    log(`✅ Origin accepted: ${origin}`, 'info')
  }

  return isAllowed
}

// Web Push VAPID
let vapidPublicKey = process.env.VAPID_PUBLIC_KEY
let vapidPrivateKey = process.env.VAPID_PRIVATE_KEY
if (!vapidPublicKey || !vapidPrivateKey) {
  const keys = webpush.generateVAPIDKeys()
  vapidPublicKey = keys.publicKey
  vapidPrivateKey = keys.privateKey
  // eslint-disable-next-line no-console
  console.warn('VAPID keys not in .env. Generated temporary keys (add to .env for production):')
  // eslint-disable-next-line no-console
  console.warn('VAPID_PUBLIC_KEY=' + vapidPublicKey)
  // eslint-disable-next-line no-console
  console.warn('VAPID_PRIVATE_KEY=' + vapidPrivateKey)
}
webpush.setVapidDetails('mailto:support@Oolo.app', vapidPublicKey, vapidPrivateKey)

async function ensureDatabaseConnection() {
  if (!process.env.DATABASE_URL) {
    log('DATABASE_URL is not set. Set it in .env to connect to Postgres.', 'error')
    process.exit(1)
  }
  try {
    await withDbRetry(() => prisma.$queryRaw`SELECT 1`)
    log('Database connection successful (Prisma).', 'success')
  } catch (err) {
    log('Failed to connect to database.', 'error')
    // eslint-disable-next-line no-console
    console.error('Error:', err.message)
    process.exit(1)
  }
}

async function start() {
  await ensureDatabaseConnection()

  // notify function is wired after WS attaches; keep a stable wrapper for routes.
  let notifyDbUserById = () => {}
  const notifyWrapper = (...args) => notifyDbUserById(...args)

  const app = createApp({
    allowedOrigins: ALLOWED_ORIGINS,
    verifyOrigin,
    log,
    notifyDbUserById: notifyWrapper,
  })

  const server = http.createServer(app)

  const ws = attachWebSocketServer({
    server,
    verifyOrigin,
    log,
    prisma,
    withDbRetry,
    vapidPublicKey,
    webpush,
  })
  notifyDbUserById = ws.notifyDbUserById

  server.listen(PORT, () => {
    log(`🚀 HTTP + WebSocket server on port ${PORT}`, 'success')
    log(`   REST: GET /health  GET /api/health  POST /auth/google  GET /api/me (Bearer JWT)`, 'info')
    log(`   WS:   ws://0.0.0.0:${PORT}`, 'info')
    log(`🌐 Allowed origins: ${ALLOWED_ORIGINS.join(', ')}`, 'info')
    setupKeypressToggle()
    log(`   Request log JSON: F=full expanded, L=summary only (stdin)`, 'info')
  })

  async function shutdown(signal) {
    log(`Received ${signal}, closing server…`, 'info')
    await new Promise((resolve) => server.close(resolve))
    await prisma.$disconnect().catch(() => {})
    process.exit(0)
  }
  process.once('SIGINT', () => shutdown('SIGINT'))
  process.once('SIGTERM', () => shutdown('SIGTERM'))
}

start().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Startup failed:', err)
  process.exit(1)
})

