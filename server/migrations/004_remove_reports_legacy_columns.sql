-- Remove legacy columns from the reports table.
-- This migration is safe to run multiple times (IF EXISTS).

ALTER TABLE reports DROP COLUMN IF EXISTS reporter_email;
ALTER TABLE reports DROP COLUMN IF EXISTS reported_email;
ALTER TABLE reports DROP COLUMN IF EXISTS call_id;
ALTER TABLE reports DROP COLUMN IF EXISTS source;

-- Drop any indexes that were created for removed columns.
DROP INDEX IF EXISTS idx_reports_reporter_email;
DROP INDEX IF EXISTS idx_reports_reported_email;

