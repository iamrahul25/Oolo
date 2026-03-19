/**
 * Google Sign-In verification + JWT session + Prisma user persistence.
 * POST /auth/google exchanges Google ID token for app JWT; protected routes use requireAuth.
 */
const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const { prisma } = require('./prisma');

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

async function verifyGoogleIdToken(idToken) {
  if (!googleClient) throw new Error('Google client not configured');
  const ticket = await googleClient.verifyIdToken({
    idToken,
    audience: GOOGLE_CLIENT_ID,
  });
  const payload = ticket.getPayload();
  if (!payload) throw new Error('Invalid Google token');
  return payload;
}

/**
 * Upsert user in DB using Prisma
 */
async function upsertUserFromPayload(payload) {
  const googleId = payload.sub;
  const email = payload.email;
  const name = payload.name || payload.given_name || null;
  const picture = payload.picture || null;
  const emailVerified = !!payload.email_verified;

  if (!googleId || !email) {
    throw new Error('Google token missing required fields');
  }

  const rowBase = {
    google_id: googleId,
    email,
    name,
    picture,
    email_verified: emailVerified,
    id: null,
  };

  if (!process.env.DATABASE_URL) {
    return rowBase;
  }

  try {
    const user = await prisma.user.upsert({
      where: { googleId },
      update: {
        email,
        name,
        picture,
        emailVerified,
      },
      create: {
        googleId,
        email,
        name,
        picture,
        emailVerified,
      },
    });

    return {
      id: user.id,
      google_id: user.googleId,
      email: user.email,
      name: user.name,
      picture: user.picture,
      email_verified: user.emailVerified,
    };
  } catch (dbErr) {
    console.warn('DB upsert skipped:', dbErr.message || dbErr);
    return rowBase;
  }
}

function signAppJwt(userRow) {
  return jwt.sign(
    {
      sub: userRow.google_id,
      userId: userRow.id,
      email: userRow.email,
      name: userRow.name,
      picture: userRow.picture,
    },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

/**
 * If req.user has sub (Google ID) but no userId, look up or upsert the user
 */
async function ensureUserIdFromDb(req) {
  if (req.user.userId || !req.user.sub || !process.env.DATABASE_URL) return;

  try {
    let user = await prisma.user.findUnique({
      where: { googleId: req.user.sub },
      select: { id: true },
    });

    if (user) {
      req.user.userId = user.id;
      return;
    }

    // No row yet — upsert
    user = await prisma.user.upsert({
      where: { googleId: req.user.sub },
      update: {
        email: req.user.email || '',
        name: req.user.name,
        picture: req.user.picture,
      },
      create: {
        googleId: req.user.sub,
        email: req.user.email || '',
        name: req.user.name,
        picture: req.user.picture,
        emailVerified: false,
      },
    });

    if (user) {
      req.user.userId = user.id;
    }
  } catch (e) {
    console.warn('Could not resolve userId from DB:', e.message || e);
  }
}

/**
 * Express middleware: Authorization: Bearer <app-jwt>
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
      userId: decoded.userId || null,
      email: decoded.email,
      name: decoded.name,
      picture: decoded.picture,
    };
    next();
  } catch (e) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
}

function createAuthRouter(log, notifyDbUserById) {
  const router = express.Router();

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
      const userRow = await upsertUserFromPayload(payload);
      const token = signAppJwt(userRow);
      if (log && userRow.id) {
        log(`✅ Google sign-in for user ${userRow.email} (${userRow.id})`, 'success');
      } else if (log && !process.env.DATABASE_URL) {
        log('⚠️ User not saved to DB: set DATABASE_URL and run migrations', 'info');
      }
      return res.json({
        token,
        user: {
          sub: userRow.google_id,
          id: userRow.id ?? undefined,
          email: userRow.email,
          name: userRow.name,
          picture: userRow.picture,
        },
      });
    } catch (e) {
      if (e.message === 'Google token missing required fields') {
        return res.status(400).json({ error: 'Bad Request', message: e.message });
      }
      console.error('Google token verify / auth failed:', e.message || e);
      return res.status(401).json({ error: 'Unauthorized', message: 'Invalid Google credential' });
    }
  });

  router.get('/api/me', requireAuth, async (req, res) => {
    await ensureUserIdFromDb(req);
    if (!process.env.DATABASE_URL || !req.user.userId) {
      return res.json({ user: req.user });
    }
    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { gender: true, country: true, onboardedAt: true },
      });

      return res.json({
        user: {
          ...req.user,
          gender: user?.gender || null,
          country: user?.country || null,
          onboarded_at: user?.onboardedAt || null,
        },
      });
    } catch (e) {
      console.warn('Failed to fetch user profile from DB:', e.message || e);
      return res.json({ user: req.user });
    }
  });

  router.get('/api/report-status', requireAuth, async (req, res) => {
    await ensureUserIdFromDb(req);
    if (!process.env.DATABASE_URL || !req.user.userId) {
      return res.json({ reported_count: 0 });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { id: req.user.userId },
        select: { reportedCount: true },
      });
      return res.json({ reported_count: user?.reportedCount ?? 0 });
    } catch (e) {
      return res.json({ reported_count: 0 });
    }
  });

  router.post('/api/onboarding', requireAuth, async (req, res) => {
    await ensureUserIdFromDb(req);
    const { gender, country } = req.body || {};
    if (!req.user.userId) {
      return res.status(400).json({ error: 'No database user ID in session. Sign in again.' });
    }
    if (!process.env.DATABASE_URL) {
      return res.json({ ok: true, saved: false });
    }
    try {
      await prisma.user.update({
        where: { id: req.user.userId },
        data: {
          gender: gender || null,
          country: country || null,
          onboardedAt: new Date(),
        },
      });
      return res.json({ ok: true, saved: true });
    } catch (e) {
      console.error('Failed to save onboarding data:', e.message || e);
      return res.status(500).json({ error: 'Failed to save onboarding data' });
    }
  });

  router.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', ok: true });
  });

  /**
   * Create a safety report
   */
  router.post('/api/reports', async (req, res) => {
    const {
      user_reported_id,
      user_reporter_id,
      issue_type,
      issue_detail,
      severity,
      status,
    } = req.body || {};

    const safeUserReportedId =
      typeof user_reported_id === 'string' && user_reported_id.trim() ? user_reported_id.trim() : null;
    const safeUserReporterId =
      typeof user_reporter_id === 'string' && user_reporter_id.trim() ? user_reporter_id.trim() : null;

    if (!issue_type || typeof issue_type !== 'string') {
      return res.status(400).json({ error: 'Bad Request', message: 'issue_type is required' });
    }

    if (!process.env.DATABASE_URL) {
      if (log) {
        log('⚠️ Received report but DATABASE_URL is not set; skipping DB save', 'warning');
      }
      return res.json({ ok: true, saved: false });
    }

    const safeSeverity = ['very low', 'low', 'medium', 'high', 'very high'].includes(
      (severity || '').toLowerCase()
    )
      ? severity.toLowerCase()
      : 'low';
    const safeStatus = ['pending', 'under_review', 'resolved', 'dismissed'].includes(
      (status || '').toLowerCase()
    )
      ? status.toLowerCase()
      : 'pending';

    try {
      const result = await prisma.$transaction(async (tx) => {
        // Create report
        const report = await tx.report.create({
          data: {
            userReportedId: safeUserReportedId,
            userReporterId: safeUserReporterId,
            issueType: issue_type,
            issueDetail: issue_detail || null,
            severity: safeSeverity,
            status: safeStatus,
          },
          select: {
            id: true,
            createdAt: true,
            status: true,
            severity: true,
          },
        });

        // Update reporter count
        if (safeUserReporterId) {
          await tx.user.update({
            where: { id: safeUserReporterId },
            data: { reportsCount: { increment: 1 } },
          });
        }

        // Update reported count
        if (safeUserReportedId) {
          await tx.user.update({
            where: { id: safeUserReportedId },
            data: { reportedCount: { increment: 1 } },
          });
        }

        return report;
      });

      // Notify the reported user to end the call
      try {
        if (typeof notifyDbUserById === 'function' && safeUserReportedId) {
          notifyDbUserById(safeUserReportedId, { type: 'force_end_call', reason: 'reported' });
        }
      } catch (_notifyErr) {
        // Best effort notification, ignore errors
      }

      if (log) {
        log(
          `🛡️ New report created (id=${result.id}, type=${issue_type}, severity=${safeSeverity})`,
          'info'
        );
      }

      return res.status(201).json({ ok: true, saved: true, report: result });
    } catch (e) {
      console.error('Failed to save report:', e.message || e);
      return res.status(500).json({ error: 'Failed to save report' });
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
  requireAuth,
  assertAuthConfig,
};
