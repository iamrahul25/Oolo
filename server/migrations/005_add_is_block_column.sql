-- Add is_block flag to users
-- Default: false

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS is_block BOOLEAN NOT NULL DEFAULT false;

