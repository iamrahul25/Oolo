const { pool } = require('../db');

/**
 * Ensure the legacy email-based reports table exists.
 * This mirrors the structure from 003_create_reports_table.sql so that
 * /api/reports can work even if migrations were not run yet.
 */
async function ensureReportsTable(client) {
  const db = client || (await pool.connect());
  let release = false;
  if (!client) {
    release = true;
  }

  try {
    await db.query(`
      CREATE TABLE IF NOT EXISTS reports (
        id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        reporter_email  VARCHAR(255),
        reported_email  VARCHAR(255),
        issue_type      VARCHAR(100) NOT NULL,
        issue_detail    TEXT,
        severity        VARCHAR(20) NOT NULL DEFAULT 'low',
        status          VARCHAR(50) NOT NULL DEFAULT 'pending',
        call_id         VARCHAR(255),
        source          VARCHAR(100),
        created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
      );
    `);
    await db.query(
      `CREATE INDEX IF NOT EXISTS idx_reports_reporter_email ON reports (reporter_email);`
    );
    await db.query(
      `CREATE INDEX IF NOT EXISTS idx_reports_reported_email ON reports (reported_email);`
    );
    await db.query(`CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);`);
    await db.query(
      `CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at);`
    );
    await db.query(`
      CREATE OR REPLACE FUNCTION set_updated_at()
      RETURNS TRIGGER AS $$
      BEGIN
        NEW.updated_at = now();
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await db.query(`DROP TRIGGER IF EXISTS reports_updated_at ON reports;`);
    await db.query(`
      CREATE TRIGGER reports_updated_at
        BEFORE UPDATE ON reports
        FOR EACH ROW
        EXECUTE PROCEDURE set_updated_at();
    `);
  } finally {
    if (release) {
      db.release();
    }
  }
}

module.exports = { ensureReportsTable };

