import type { SystemSettings } from "@doodlebook/data-model";
import type { Env } from "../types.ts";

interface SettingsRow {
  submission_enabled: number;
  turnstile_enabled: number;
  submission_cooldown_ms: number;
  max_recording_bytes: number;
  max_image_bytes: number;
  gallery_page_size: number;
  page_title: string;
  project_id: string;
  updated_at: number;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  submissionEnabled: true,
  turnstileEnabled: false,
  submissionCooldownMs: 30_000,
  maxRecordingBytes: 2 * 1024 * 1024,
  maxImageBytes: 3 * 1024 * 1024,
  galleryPageSize: 20,
  pageTitle: "Doodlebook",
  projectId: "doodlebook",
};

const rowToSettings = (row: SettingsRow): SystemSettings => ({
  submissionEnabled: row.submission_enabled === 1,
  turnstileEnabled: row.turnstile_enabled === 1,
  submissionCooldownMs: row.submission_cooldown_ms,
  maxRecordingBytes: row.max_recording_bytes,
  maxImageBytes: row.max_image_bytes,
  galleryPageSize: row.gallery_page_size,
  pageTitle: row.page_title,
  projectId: row.project_id,
});

export const getSettings = async (env: Env): Promise<SystemSettings> => {
  const row = await env.DB.prepare(
    `SELECT
      submission_enabled,
      turnstile_enabled,
      submission_cooldown_ms,
      max_recording_bytes,
      max_image_bytes,
      gallery_page_size,
      page_title,
      project_id,
      updated_at
    FROM system_settings
    WHERE id = 'global'`,
  ).first<SettingsRow>();

  return row ? rowToSettings(row) : { ...DEFAULT_SETTINGS };
};

export const updateSettings = async (
  env: Env,
  next: SystemSettings,
): Promise<SystemSettings> => {
  const updatedAt = Date.now();
  await env.DB.prepare(
    `INSERT INTO system_settings (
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
    ) VALUES ('global', ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      submission_enabled = excluded.submission_enabled,
      turnstile_enabled = excluded.turnstile_enabled,
      submission_cooldown_ms = excluded.submission_cooldown_ms,
      max_recording_bytes = excluded.max_recording_bytes,
      max_image_bytes = excluded.max_image_bytes,
      gallery_page_size = excluded.gallery_page_size,
      page_title = excluded.page_title,
      project_id = excluded.project_id,
      updated_at = excluded.updated_at`,
  )
    .bind(
      next.submissionEnabled ? 1 : 0,
      next.turnstileEnabled ? 1 : 0,
      next.submissionCooldownMs,
      next.maxRecordingBytes,
      next.maxImageBytes,
      next.galleryPageSize,
      next.pageTitle,
      next.projectId,
      updatedAt,
    )
    .run();
  return next;
};
