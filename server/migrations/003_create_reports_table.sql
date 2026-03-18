-- Reports table for user safety reports

CREATE TABLE IF NOT EXISTS reports (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_email  VARCHAR(255),
  reported_email  VARCHAR(255),
  user_reported_id UUID,
  user_reporter_id UUID,
  issue_type      VARCHAR(100) NOT NULL,
  issue_detail    TEXT,
  severity        VARCHAR(20) NOT NULL DEFAULT 'low',
  status          VARCHAR(50) NOT NULL DEFAULT 'pending',
  call_id         VARCHAR(255),
  source          VARCHAR(100),
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Support existing installs (in case reports table was created before these columns existed)
ALTER TABLE reports ADD COLUMN IF NOT EXISTS user_reported_id UUID;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS user_reporter_id UUID;
ALTER TABLE reports ADD COLUMN IF NOT EXISTS call_id VARCHAR(255);
ALTER TABLE reports ADD COLUMN IF NOT EXISTS source VARCHAR(100);

CREATE INDEX IF NOT EXISTS idx_reports_reporter_email ON reports (reporter_email);
CREATE INDEX IF NOT EXISTS idx_reports_reported_email ON reports (reported_email);
CREATE INDEX IF NOT EXISTS idx_reports_user_reported_id ON reports (user_reported_id);
CREATE INDEX IF NOT EXISTS idx_reports_user_reporter_id ON reports (user_reporter_id);
CREATE INDEX IF NOT EXISTS idx_reports_status ON reports (status);
CREATE INDEX IF NOT EXISTS idx_reports_created_at ON reports (created_at);

-- Keep updated_at in sync
DROP TRIGGER IF EXISTS reports_updated_at ON reports;
CREATE TRIGGER reports_updated_at
  BEFORE UPDATE ON reports
  FOR EACH ROW
  EXECUTE PROCEDURE set_updated_at();

