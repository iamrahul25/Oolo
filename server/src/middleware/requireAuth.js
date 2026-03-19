const jwt = require('jsonwebtoken')

const JWT_SECRET = process.env.JWT_SECRET

function requireAuth(req, res, next) {
  const auth = req.headers.authorization
  if (!auth || typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing or invalid Authorization header' })
  }
  const token = auth.slice(7).trim()
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing token' })
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET)
    req.user = {
      sub: decoded.sub,
      userId: decoded.userId || null,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    }
    return next()
  } catch (_e) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' })
  }
}

module.exports = { requireAuth }

