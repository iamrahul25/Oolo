#!/usr/bin/env node
/**
 * Run pending SQL migrations in order.
 * Uses schema_migrations table to track applied migrations.
 * Usage: node scripts/run-migrations.js (or npm run db:migrate from server/)
 */

const path = require('path');
const fs = require('fs');
const { pool } = require('../db');

const MIGRATIONS_DIR = path.join(__dirname, '..', 'migrations');

async function ensureSchemaMigrations(client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id         SERIAL PRIMARY KEY,
      name       VARCHAR(255) NOT NULL UNIQUE,
      run_at     TIMESTAMPTZ NOT NULL DEFAULT now()
    )
  `);
}

async function getAppliedMigrations(client) {
  const res = await client.query('SELECT name FROM schema_migrations ORDER BY id');
  return new Set(res.rows.map((r) => r.name));
}

function getMigrationFiles() {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort();
}

async function runMigrations() {
  if (!process.env.DATABASE_URL) {
    console.error('DATABASE_URL is not set. Set it in server/.env');
    process.exit(1);
  }

  const client = await pool.connect();
  try {
    await ensureSchemaMigrations(client);
    const applied = await getAppliedMigrations(client);
    const files = getMigrationFiles();

    if (files.length === 0) {
      console.log('No migration files found in server/migrations/');
      return;
    }

    for (const file of files) {
      const name = file;
      if (applied.has(name)) {
        console.log('Skip (already applied):', name);
        continue;
      }

      const filePath = path.join(MIGRATIONS_DIR, file);
      const sql = fs.readFileSync(filePath, 'utf8');

      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
        await client.query('COMMIT');
        console.log('Applied:', name);
      } catch (err) {
        await client.query('ROLLBACK');
        console.error('Migration failed:', name, err.message);
        throw err;
      }
    }
  } finally {
    client.release();
    await pool.end();
  }
}

runMigrations().catch((err) => {
  console.error(err);
  process.exit(1);
});
