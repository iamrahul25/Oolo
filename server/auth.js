const jwt = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');
const { pool } = require('./db');

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const jwtSecret = process.env.JWT_SECRET;

if (!googleClientId) {
  console.warn('GOOGLE_CLIENT_ID is not set. Google Sign-In REST API will not work until it is configured.');
}

if (!jwtSecret) {
  console.warn('JWT_SECRET is not set. Tokens will not be issued until it is configured.');
}

const googleClient = new OAuth2Client(googleClientId);

function attachAuthRoutes(app, log) {
  app.post('/auth/google', async (req, res) => {
    try {
      if (!googleClientId || !jwtSecret) {
        return res.status(500).json({ error: 'Auth not configured on server' });
      }

      const { credential } = req.body || {};
      if (!credential) {
        return res.status(400).json({ error: 'Missing credential' });
      }

      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId,
      });

      const payload = ticket.getPayload();
      if (!payload) {
        return res.status(401).json({ error: 'Invalid Google token' });
      }

      const googleId = payload.sub;
      const email = payload.email;
      const name = payload.name || payload.given_name || null;
      const picture = payload.picture || null;
      const emailVerified = !!payload.email_verified;

      if (!googleId || !email) {
        return res.status(400).json({ error: 'Google token missing required fields' });
      }

      const client = await pool.connect();
      let user;
      try {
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
          RETURNING id, google_id, email, name, picture, email_verified, created_at, updated_at
        `,
          [googleId, email, name, picture, emailVerified]
        );

        user = upsertResult.rows[0];
      } finally {
        client.release();
      }

      const token = jwt.sign(
        {
          userId: user.id,
          googleId: user.google_id,
        },
        jwtSecret,
        { expiresIn: '7d' }
      );

      log(`✅ Google sign-in for user ${user.email} (${user.id})`, 'success');

      return res.json({
        token,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          picture: user.picture,
          emailVerified: user.email_verified,
        },
      });
    } catch (err) {
      console.error('Google auth error:', err);
      return res.status(500).json({ error: 'Failed to authenticate with Google' });
    }
  });
}

module.exports = {
  attachAuthRoutes,
};

