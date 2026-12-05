-- No more sign-in: anyone can connect to anyone, so there are no user accounts.
-- Removes users (Google/guest identity, gender, country, onboarding, refresh tokens),
-- peer ratings and suggestions. Reports stay as an anonymous log.

-- Reports: drop the links to users
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_user_reporter_id_fkey";
ALTER TABLE "reports" DROP CONSTRAINT IF EXISTS "reports_user_reported_id_fkey";
DROP INDEX IF EXISTS "idx_reports_user_reporter_id";
DROP INDEX IF EXISTS "idx_reports_user_reported_id";
ALTER TABLE "reports" DROP COLUMN IF EXISTS "user_reporter_id";
ALTER TABLE "reports" DROP COLUMN IF EXISTS "user_reported_id";

-- Account-only features
DROP TABLE IF EXISTS "peer_ratings";
DROP TABLE IF EXISTS "suggestion_votes";
DROP TABLE IF EXISTS "suggestions";

-- Accounts
DROP TABLE IF EXISTS "users";
