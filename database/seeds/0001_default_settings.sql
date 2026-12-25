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

