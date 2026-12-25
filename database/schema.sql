PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS works (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL,
  website TEXT NOT NULL DEFAULT '',
  email_encrypted TEXT,
  image_key TEXT NOT NULL,
  thumbnail_key TEXT NOT NULL,
  share_key TEXT NOT NULL,
  recording_key TEXT NOT NULL,
  snapshot_key TEXT,
  canvas_width INTEGER NOT NULL DEFAULT 800,
  canvas_height INTEGER NOT NULL DEFAULT 600,
  duration INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'hidden', 'deleted')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS work_likes (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (work_id, ip_hash)
);

CREATE TABLE IF NOT EXISTS admin_sessions (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  operation TEXT NOT NULL,
  work_id TEXT,
  actor TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  result TEXT NOT NULL,
  details TEXT
);

CREATE TABLE IF NOT EXISTS system_settings (
  id TEXT PRIMARY KEY CHECK (id = 'global'),
  submission_enabled INTEGER NOT NULL DEFAULT 1,
  turnstile_enabled INTEGER NOT NULL DEFAULT 0,
  submission_cooldown_ms INTEGER NOT NULL DEFAULT 30000,
  max_recording_bytes INTEGER NOT NULL DEFAULT 2097152,
  max_image_bytes INTEGER NOT NULL DEFAULT 3145728,
  gallery_page_size INTEGER NOT NULL DEFAULT 20,
  page_title TEXT NOT NULL DEFAULT 'Doodlebook',
  project_id TEXT NOT NULL DEFAULT 'doodlebook',
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_works_created_at
  ON works (created_at DESC);

CREATE INDEX IF NOT EXISTS idx_works_status
  ON works (status);

CREATE INDEX IF NOT EXISTS idx_works_status_created_at_id
  ON works (status, created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_works_id
  ON works (id);

CREATE INDEX IF NOT EXISTS idx_work_likes_work_id
  ON work_likes (work_id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_operation_result
  ON audit_logs (operation, result, id);

CREATE INDEX IF NOT EXISTS idx_audit_logs_work_id
  ON audit_logs (work_id);

INSERT OR IGNORE INTO system_settings (
  id,
  submission_enabled,
  turnstile_enabled,
  submission_cooldown_ms,
  max_recording_bytes,
  max_image_bytes,
  gallery_page_size,
  page_title,
  project_id,
  updated_at
) VALUES (
  'global',
  1,
  0,
  30000,
  2097152,
  3145728,
  20,
  'Doodlebook',
  'doodlebook',
  0
);
