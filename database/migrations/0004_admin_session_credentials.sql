CREATE TABLE admin_sessions_v2 (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  credential_version TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL
);

INSERT INTO admin_sessions_v2 (
  id,
  email,
  credential_version,
  created_at,
  expires_at
)
SELECT
  id,
  email,
  '',
  created_at,
  expires_at
FROM admin_sessions;

DROP TABLE admin_sessions;
ALTER TABLE admin_sessions_v2 RENAME TO admin_sessions;
