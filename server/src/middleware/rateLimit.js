/**
 * Client IP for rate limiting. The backend runs behind Cloudflare and then Traefik:
 * Cloudflare puts the visitor's address in CF-Connecting-IP; without it, the first
 * X-Forwarded-For entry is the original client; last resort is the socket address.
 */
function clientIp(req) {
  const cf = req.headers['cf-connecting-ip']
  if (typeof cf === 'string' && cf.trim()) return cf.trim()
  const xff = req.headers['x-forwarded-for']
  if (typeof xff === 'string' && xff.trim()) return xff.split(',')[0].trim()
  return req.socket?.remoteAddress || 'unknown'
}

/**
 * In-memory fixed-window rate limiter (single backend instance, so no shared store needed).
 *
 * perKey limits each client IP. `global` caps the whole route across all clients, so the
 * route stays bounded even if someone reaches the origin directly with forged IP headers.
 *
 * @param {object} options
 * @param {number} options.windowMs   window length
 * @param {number} options.max        requests per key per window
 * @param {number} [options.globalMax] requests across all keys per window (0 = no global cap)
 * @param {(req) => string} [options.keyFn]
 * @param {() => number} [options.now]
 */
function createRateLimiter({ windowMs, max, globalMax = 0, keyFn = clientIp, now = Date.now }) {
  const hits = new Map() // key -> { count, resetAt }
  let globalWindow = { count: 0, resetAt: 0 }

  // Drop expired entries now and then so the map cannot grow without bound.
  const sweep = setInterval(() => {
    const t = now()
    for (const [key, entry] of hits) if (entry.resetAt <= t) hits.delete(key)
  }, windowMs)
  sweep.unref?.()

  function limited(res, resetAt, t) {
    const retryAfter = Math.max(1, Math.ceil((resetAt - t) / 1000))
    res.set('Retry-After', String(retryAfter))
    return res.status(429).json({ error: 'Too many requests', retryAfter })
  }

  return function rateLimit(req, res, next) {
    const t = now()

    if (globalMax > 0) {
      if (globalWindow.resetAt <= t) globalWindow = { count: 0, resetAt: t + windowMs }
      if (globalWindow.count >= globalMax) return limited(res, globalWindow.resetAt, t)
    }

    const key = keyFn(req)
    let entry = hits.get(key)
    if (!entry || entry.resetAt <= t) {
      entry = { count: 0, resetAt: t + windowMs }
      hits.set(key, entry)
    }
    if (entry.count >= max) return limited(res, entry.resetAt, t)

    entry.count += 1
    if (globalMax > 0) globalWindow.count += 1
    res.set('RateLimit-Remaining', String(max - entry.count))
    return next()
  }
}

module.exports = { createRateLimiter, clientIp }
