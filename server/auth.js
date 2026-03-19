/**
 * Google Sign-In verification + JWT session + optional Postgres user persistence.
 * POST /auth/google exchanges Google ID token for app JWT; protected routes use requireAuth.
 * When DATABASE_URL is set, users are upserted into `users`; JWT still carries sub/email/name/picture for the client.
 */
const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const jwt = require('jsonwebtoken');
const { pool } = require('./db');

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
 * Upsert user in DB when DATABASE_URL is configured; returns row or null if DB unavailable.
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

  let client;
  try {
    client = await pool.connect();
    const upsertResult = await client.query(
      `
      INSERT INTO users (google_id, email, name, picture, email_verified)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (google_id)
      DO UPDATE SET
        email = EXCLUDED.email,
        name = EXCLUDED.name,
        picture = EXCLUDED.picture,
        email_verified = EXCLUDED.email_verified,
        updated_at = now()
      RETURNING id, google_id, email, name, picture, email_verified
    `,
      [googleId, email, name, picture, emailVerified]
    );
    return upsertResult.rows[0];
  } catch (dbErr) {
    console.warn('DB upsert skipped (run migrations or set DATABASE_URL):', dbErr.message || dbErr);
    return rowBase;
  } finally {
    if (client) client.release();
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
 * If req.user has sub (Google ID) but no userId (e.g. JWT issued when DB was down),
 * look up or upsert the user by google_id and set req.user.userId so the session is valid.
 */
async function ensureUserIdFromDb(req) {
  if (req.user.userId || !req.user.sub || !process.env.DATABASE_URL) return;
  let client;
  try {
    client = await pool.connect();
    let result = await client.query('SELECT id FROM users WHERE google_id = $1', [req.user.sub]);
    if (result.rows.length > 0) {
      req.user.userId = result.rows[0].id;
      return;
    }
    // No row yet (e.g. sign-in happened when DB was down) — upsert so this session gets a userId
    result = await client.query(
      `INSERT INTO users (google_id, email, name, picture, email_verified)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (google_id)
       DO UPDATE SET email = EXCLUDED.email, name = EXCLUDED.name, picture = EXCLUDED.picture, updated_at = now()
       RETURNING id`,
      [req.user.sub, req.user.email || null, req.user.name || null, req.user.picture || null, false]
    );
    if (result.rows.length > 0) {
      req.user.userId = result.rows[0].id;
    }
  } catch (e) {
    console.warn('Could not resolve userId from DB:', e.message || e);
  } finally {
    if (client) client.release();
  }
}

async function ensureReportsTable(client) {
  const db = client || (await pool.connect());
  const release = !client;

  try {
    // Ensure the trigger function exists even if migrations were not run yet.
    await db.query(`
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);

    // Only wire the trigger if the table already exists.
    // Schema creation should happen via migrations (db:migrate), not on request.
    await db.query(`
      DO $$
      BEGIN
        IF to_regclass('reports') IS NOT NULL THEN
          DROP TRIGGER IF EXISTS reports_updated_at ON reports;
          CREATE TRIGGER reports_updated_at
            BEFORE UPDATE ON reports
            FOR EACH ROW
            EXECUTE PROCEDURE set_updated_at();
        END IF;
      END;
      $$;
    `);
  } finally {
    if (release) {
      db.release();
    }
  }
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
      // Client AuthUser: sub, id (DB UUID when saved), email, name, picture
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
    let client;
    try {
      client = await pool.connect();
      const result = await client.query(
        'SELECT gender, country, onboarded_at FROM users WHERE id = $1',
        [req.user.userId]
      );
      const row = result.rows[0] || {};
      return res.json({
        user: {
          ...req.user,
          gender: row.gender || null,
          country: row.country || null,
          onboarded_at: row.onboarded_at || null,
        },
      });
    } catch (e) {
      console.warn('Failed to fetch user profile from DB:', e.message || e);
      return res.json({ user: req.user });
    } finally {
      if (client) client.release();
    }
  });

  // Check how many times the current user has been reported.
  // Used by SignInPage to block access when reported_count > 3.
  router.get('/api/report-status', requireAuth, async (req, res) => {
    await ensureUserIdFromDb(req);
    if (!process.env.DATABASE_URL || !req.user.userId) {
      return res.json({ reported_count: 0 });
    }

    let client;
    try {
      client = await pool.connect();
      const result = await client.query('SELECT reported_count FROM users WHERE id = $1', [req.user.userId]);
      const row = result.rows[0] || {};
      return res.json({ reported_count: row.reported_count ?? 0 });
    } catch (e) {
      // If schema is out of date or the column doesn't exist yet, allow access (fail-open).
      return res.json({ reported_count: 0 });
    } finally {
      if (client) client.release();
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
    let client;
    try {
      client = await pool.connect();
      await client.query(
        `UPDATE users
         SET gender = $1, country = $2, onboarded_at = now(), updated_at = now()
         WHERE id = $3`,
        [gender || null, country || null, req.user.userId]
      );
      return res.json({ ok: true, saved: true });
    } catch (e) {
      console.error('Failed to save onboarding data:', e.message || e);
      return res.status(500).json({ error: 'Failed to save onboarding data' });
    } finally {
      if (client) client.release();
    }
  });

  router.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  // Alias for load balancers that expect /health
  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', ok: true });
  });

  /**
   * Create a safety report from the client.
   * This endpoint is intentionally left unauthenticated because reports may be sent
   * even when JWT/session is not available. We still rely on server-side validation
   * and rate limiting should be added via middleware in front of this app (e.g. proxy).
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
      // If DB is not configured, accept but do not persist so UI does not break in dev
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

    let client;
    try {
      client = await pool.connect();
      // Ensure required DB function/trigger dependency exists.
      await ensureReportsTable(client);

      async function insertReport() {
        const result = await client.query(
          `
            INSERT INTO reports (
              user_reported_id,
              user_reporter_id,
              issue_type,
              issue_detail,
              severity,
              status
            )
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, created_at, status, severity
          `,
          [
            safeUserReportedId,
            safeUserReporterId,
            issue_type,
            issue_detail || null,
            safeSeverity,
            safeStatus
          ]
        );
        return result;
      }

      let result;
      await client.query('BEGIN');
      // Migrations must be run beforehand. If the schema is missing/outdated,
      // surface a clear error instead of attempting schema changes here.
      result = await insertReport();

      // Update report counters for both involved users:
      // - reporter: reports_count += 1
      // - reported: reported_count += 1
      if (safeUserReporterId) {
        await client.query(
          `
            UPDATE users
            SET reports_count = COALESCE(reports_count, 0) + 1,
                updated_at = now()
            WHERE id = $1
          `,
          [safeUserReporterId]
        );
      }

      if (safeUserReportedId) {
        await client.query(
          `
            UPDATE users
            SET reported_count = COALESCE(reported_count, 0) + 1,
                updated_at = now()
            WHERE id = $1
          `,
          [safeUserReportedId]
        );
      }

      await client.query('COMMIT');

      // Notify the reported user to end the call.
      // Best-effort only: if user isn't connected via websocket, we just skip.
      try {
        if (typeof notifyDbUserById === 'function' && safeUserReportedId) {
          notifyDbUserById(safeUserReportedId, { type: 'force_end_call', reason: 'reported' });
        }
      } catch (_notifyErr) {
        // never fail the HTTP request because websocket notification failed
      }
      if (log) {
        log(
          `🛡️ New report created (id=${result.rows[0].id}, type=${issue_type}, severity=${safeSeverity})`,
          'info'
        );
      }

      return res.status(201).json({ ok: true, saved: true, report: result.rows[0] });
    } catch (e) {
      try {
        if (client) await client.query('ROLLBACK');
      } catch (_rollbackErr) {
        // ignore rollback errors; original error will be returned below
      }
      const message = e && e.message ? e.message : String(e);
      const lower = message.toLowerCase();
      const reportsMissing =
        /relation\s+"?reports"?\s+does\s+not\s+exist/i.test(message) ||
        lower.includes('relation "reports"') && lower.includes('does not exist');
      const reportsColumnMissing =
        lower.includes('column') &&
        lower.includes('of relation "reports"') &&
        lower.includes('does not exist');

      if (reportsMissing || reportsColumnMissing) {
        const hint =
          "Reports database schema is missing or out of date. Please run `npm run db:migrate` in the `server` folder and restart the backend.";
        if (log) log(`⚠️ ${hint} (details: ${message})`, 'warning');
        return res.status(500).json({ error: 'Failed to save report', message: hint });
      }

      console.error('Failed to save report:', message);
      return res.status(500).json({ error: 'Failed to save report' });
    } finally {
      if (client) client.release();
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
  requireAuth,
  assertAuthConfig,
};
