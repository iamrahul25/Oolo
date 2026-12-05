const crypto = require('crypto')

const STUN_URLS = ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302']
const DEFAULT_TTL_SECONDS = 3600

/**
 * ICE servers for one call.
 *
 * TURN uses the coturn "REST API" scheme (`use-auth-secret` in coturn): the username is
 * `<expiry-unix-seconds>:<label>` and the password is base64(HMAC-SHA1(TURN_SECRET, username)).
 * The secret never leaves the server, and each credential expires after TURN_TTL_SECONDS.
 *
 * The label is random per request, so every credential is a distinct coturn user. coturn's
 * `user-quota` then caps how many relay ports one credential can hold, and one leaked or
 * abused credential cannot drain the whole relay port pool.
 *
 * Env:
 *   TURN_SECRET        shared secret configured in coturn (static-auth-secret / use-auth-secret)
 *   TURN_URLS          comma-separated, e.g. turn:turn.example.com:3478?transport=udp,turns:turn.example.com:5349
 *   TURN_TTL_SECONDS   optional, default 3600
 * If either TURN_SECRET or TURN_URLS is missing, only STUN is returned.
 */
function buildIceServers({ env = process.env, now = Date.now() } = {}) {
  const iceServers = [{ urls: STUN_URLS }]
  const secret = (env.TURN_SECRET || '').trim()
  const turnUrls = (env.TURN_URLS || '')
    .split(',')
    .map((url) => url.trim())
    .filter(Boolean)

  if (!secret || turnUrls.length === 0) {
    return { iceServers, turnEnabled: false, ttl: null }
  }

  const configuredTtl = Number(env.TURN_TTL_SECONDS)
  const ttl = Number.isFinite(configuredTtl) && configuredTtl > 0 ? configuredTtl : DEFAULT_TTL_SECONDS
  const expiry = Math.floor(now / 1000) + ttl
  const username = `${expiry}:${crypto.randomBytes(8).toString('hex')}`
  const credential = crypto.createHmac('sha1', secret).update(username).digest('base64')

  iceServers.push({ urls: turnUrls, username, credential })
  return { iceServers, turnEnabled: true, ttl }
}

module.exports = { buildIceServers }
