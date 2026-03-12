/**
 * Google Sign-In verification + JWT session for protected HTTP routes.
 * Client sends Google ID token (credential) to POST /auth/google; server verifies
 * with Google and returns an app JWT. Protected routes use requireAuth middleware.
 */
const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');

const GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID;
const JWT_SECRET = process.env.JWT_SECRET;

function assertAuthConfig() {
  if (!GOOGLE_CLIENT_ID) {
    throw new Error('GOOGLE_CLIENT_ID is required for Google Sign-In');
  }
  if (!JWT_SECRET || JWT_SECRET.length < 16) {
    throw new Error('JWT_SECRET is required (min 16 chars) for signing session tokens');
  }
}

const googleClient = GOOGLE_CLIENT_ID ? new OAuth2Client(GOOGLE_CLIENT_ID) : null;

/**
 * Verify Google ID token and return payload (sub, email, name, picture).
 */
async function verifyGoogleIdToken(idToken) {
  if (!googleClient) throw new Error('Google client not configured');
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: GOOGLE_CLIENT_ID,
  });
  return ticket.getPayload();
}

function signAppJwt(payload) {
  return jwt.sign(
    {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      picture: payload.picture,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * Express middleware: Authorization: Bearer <app-jwt>
 * Sets req.user = { sub, email, name, picture } from JWT payload.
 */
function requireAuth(req, res, next) {
  const auth = req.headers.authorization;
  if (!auth || typeof auth !== 'string' || !auth.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing or invalid Authorization header' });
  }
  const token = auth.slice(7).trim();
  if (!token) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Missing token' });
  }
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = {
      sub: decoded.sub,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
}

function createAuthRouter() {
  const router = express.Router();

  // Exchange Google ID token for app JWT
  router.post('/auth/google', async (req, res) => {
    try {
      assertAuthConfig();
    } catch (e) {
      return res.status(503).json({ error: 'Auth not configured', message: e.message });
    }
    const credential = req.body && req.body.credential;
    if (!credential || typeof credential !== 'string') {
      return res.status(400).json({ error: 'Bad Request', message: 'Missing credential (Google ID token)' });
    }
    try {
      const payload = await verifyGoogleIdToken(credential);
      const token = signAppJwt(payload);
      return res.json({
        token,
        user: {
          sub: payload.sub,
          email: payload.email,
          name: payload.name,
          picture: payload.picture,
        },
      });
    } catch (e) {
      console.error('Google token verify failed:', e.message);
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid Google credential' });
    }
  });

  // Example protected route — requires valid app JWT (issued after Google sign-in)
  router.get('/api/me', requireAuth, (req, res) => {
    res.json({ user: req.user });
  });

  // Health for load balancers
  router.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  return router;
}

module.exports = {
  createAuthRouter,
  requireAuth,
  assertAuthConfig,
};
