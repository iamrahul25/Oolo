-- Remove block flag (typo-safe) and add counts to users

ALTER TABLE users DROP COLUMN IF EXISTS is_block;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS reports_count INTEGER NOT NULL DEFAULT 0;

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS reported_count INTEGER NOT NULL DEFAULT 0;

