-- 作品审核模式：works.status 扩展 pending / rejected；system_settings 新增 moderation_enabled。

-- 1) works 表重建（SQLite 无法直接修改 CHECK 约束）
CREATE TABLE works_v12 (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  nickname TEXT NOT NULL,
  website TEXT NOT NULL DEFAULT '',
  email_encrypted TEXT,
  image_key TEXT NOT NULL,
  thumbnail_key TEXT NOT NULL,
  share_key TEXT NOT NULL DEFAULT '',
  recording_key TEXT NOT NULL,
  snapshot_key TEXT,
  canvas_width INTEGER NOT NULL DEFAULT 640,
  canvas_height INTEGER NOT NULL DEFAULT 480,
  duration INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published'
    CHECK (status IN ('published', 'pending', 'rejected', 'hidden', 'deleted')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

INSERT INTO works_v12 (
  id, title, description, nickname, website, email_encrypted,
  image_key, thumbnail_key, share_key, recording_key, snapshot_key,
  canvas_width, canvas_height, duration, status, created_at, updated_at
)
SELECT
  id, title, description, nickname, website, email_encrypted,
  image_key, thumbnail_key, share_key, recording_key, snapshot_key,
  canvas_width, canvas_height, duration, status, created_at, updated_at
FROM works;

DROP TABLE works;
ALTER TABLE works_v12 RENAME TO works;

CREATE INDEX IF NOT EXISTS idx_works_status
  ON works (status);
CREATE INDEX IF NOT EXISTS idx_works_status_created_at_id
  ON works (status, created_at DESC, id DESC);

-- 2) system_settings 新增审核开关（旧库补列，新库由 schema.sql 带）
ALTER TABLE system_settings ADD COLUMN moderation_enabled INTEGER NOT NULL DEFAULT 0;
