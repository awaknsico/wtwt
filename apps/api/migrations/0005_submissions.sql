-- 0005_submissions.sql
-- Filmmaker IP submissions, editor audit sessions, and DMCA claims.

CREATE TABLE IF NOT EXISTS ip_submissions (
  id TEXT PRIMARY KEY,
  submitter_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  youtube_url TEXT NOT NULL,
  youtube_video_id TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  format TEXT NOT NULL CHECK (format IN ('short', 'feature', 'series', 'documentary')),
  ip_type TEXT NOT NULL CHECK (ip_type IN ('copyright_owner', 'exclusive_license', 'creative_commons', 'public_domain_curator')),
  proof_document_r2 TEXT,
  proof_notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_review', 'approved', 'rejected', 'dmca_removed')),
  reviewer_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  reviewed_at TEXT,
  promoted_film_id TEXT REFERENCES films(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS editor_sessions (
  id TEXT PRIMARY KEY,
  editor_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT NOT NULL,
  details TEXT,
  ip_address TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS dmca_claims (
  id TEXT PRIMARY KEY,
  claimant_name TEXT NOT NULL,
  claimant_email TEXT NOT NULL,
  film_id TEXT REFERENCES films(id) ON DELETE SET NULL,
  submission_id TEXT REFERENCES ip_submissions(id) ON DELETE SET NULL,
  description TEXT NOT NULL,
  proof_r2_key TEXT,
  status TEXT NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'reviewing', 'upheld', 'rejected', 'counter_notice')),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_ip_submissions_submitter_id ON ip_submissions(submitter_id);
CREATE INDEX IF NOT EXISTS idx_ip_submissions_status ON ip_submissions(status);
CREATE INDEX IF NOT EXISTS idx_ip_submissions_youtube_video_id ON ip_submissions(youtube_video_id);
CREATE INDEX IF NOT EXISTS idx_editor_sessions_editor_id ON editor_sessions(editor_id);
CREATE INDEX IF NOT EXISTS idx_editor_sessions_target ON editor_sessions(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_dmca_claims_status ON dmca_claims(status);
CREATE INDEX IF NOT EXISTS idx_dmca_claims_film_id ON dmca_claims(film_id);
CREATE INDEX IF NOT EXISTS idx_dmca_claims_submission_id ON dmca_claims(submission_id);
