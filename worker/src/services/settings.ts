import {
  DEFAULT_LOCALES,
  type DefaultLocale,
  type SystemSettings,
} from "@doodlebook/data-model";
import { PAGE_COPY_FIELDS } from "@doodlebook/shared";
import type { Env } from "../types.ts";

interface SettingsRow {
  submission_enabled: number;
  turnstile_enabled: number;
  standalone_site_enabled: number;
  default_locale: string;
  submission_cooldown_ms: number;
  max_recording_bytes: number;
  max_image_bytes: number;
  max_description_length: number;
  gallery_page_size: number;
  canvas_width: number;
  canvas_height: number;
  page_title: string;
  page_width: number;
  embed_allowed_origins: string | null;
  accent_color: string;
  border_color: string;
  home_eyebrow: string;
  home_title: string;
  home_lead: string;
  page_copy: string;
  gallery_eyebrow: string;
  gallery_heading: string;
  gallery_lead: string;
  gallery_title: string;
  gallery_description: string;
  updated_at: number;
}

export const DEFAULT_SETTINGS: SystemSettings = {
  submissionEnabled: true,
  turnstileEnabled: false,
  standaloneSiteEnabled: false,
  defaultLocale: "auto",
  submissionCooldownMs: 30_000,
  maxRecordingBytes: 2 * 1024 * 1024,
  maxImageBytes: 3 * 1024 * 1024,
  maxDescriptionLength: 500,
  galleryPageSize: 9,
  canvasWidth: 640,
  canvasHeight: 480,
  pageTitle: "Doodlebook",
  pageWidth: 700,
  embedAllowedOrigins: "*",
  accentColor: "#557694",
  borderColor: "#546474",
  homeEyebrow: "",
  homeTitle: "",
  homeLead: "",
  pageCopy: {},
  galleryEyebrow: "",
  galleryHeading: "",
  galleryLead: "",
  galleryTitle: "",
  galleryDescription: "",
};

const parseStoredPageCopy = (value: string): Record<string, string> => {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }

    return Object.fromEntries(
      Object.entries(parsed).filter(
        ([key, copy]) =>
          key in PAGE_COPY_FIELDS &&
          typeof copy === "string" &&
          copy.length > 0,
      ),
    );
  } catch {
    return {};
  }
};

const rowToSettings = (row: SettingsRow, env: Env): SystemSettings => ({
  submissionEnabled: row.submission_enabled === 1,
  turnstileEnabled: row.turnstile_enabled === 1,
  standaloneSiteEnabled: row.standalone_site_enabled === 1,
  defaultLocale: DEFAULT_LOCALES.includes(row.default_locale as DefaultLocale)
    ? (row.default_locale as DefaultLocale)
    : DEFAULT_SETTINGS.defaultLocale,
  submissionCooldownMs: row.submission_cooldown_ms,
  maxRecordingBytes: row.max_recording_bytes,
  maxImageBytes: row.max_image_bytes,
  maxDescriptionLength: row.max_description_length,
  galleryPageSize: row.gallery_page_size,
  canvasWidth: row.canvas_width,
  canvasHeight: row.canvas_height,
  pageTitle: row.page_title,
  pageWidth: row.page_width,
  embedAllowedOrigins:
    row.embed_allowed_origins ??
    env.EMBED_ALLOWED_ORIGINS ??
    DEFAULT_SETTINGS.embedAllowedOrigins,
  accentColor: row.accent_color,
  borderColor: row.border_color,
  homeEyebrow: row.home_eyebrow,
  homeTitle: row.home_title,
  homeLead: row.home_lead,
  pageCopy: parseStoredPageCopy(row.page_copy),
  galleryEyebrow: row.gallery_eyebrow,
  galleryHeading: row.gallery_heading,
  galleryLead: row.gallery_lead,
  galleryTitle: row.gallery_title,
  galleryDescription: row.gallery_description,
});

export const getSettings = async (env: Env): Promise<SystemSettings> => {
  const row = await env.DB.prepare(
    `SELECT
      submission_enabled,
      turnstile_enabled,
      standalone_site_enabled,
      default_locale,
      submission_cooldown_ms,
      max_recording_bytes,
      max_image_bytes,
      max_description_length,
      gallery_page_size,
      canvas_width,
      canvas_height,
      page_title,
      page_width,
      embed_allowed_origins,
      accent_color,
      border_color,
      home_eyebrow,
      home_title,
      home_lead,
      page_copy,
      gallery_eyebrow,
      gallery_heading,
      gallery_lead,
      gallery_title,
      gallery_description,
      updated_at
    FROM system_settings
    WHERE id = 'global'`,
  ).first<SettingsRow>();

  return row
    ? rowToSettings(row, env)
    : {
        ...DEFAULT_SETTINGS,
        embedAllowedOrigins:
          env.EMBED_ALLOWED_ORIGINS ?? DEFAULT_SETTINGS.embedAllowedOrigins,
      };
};

export const settingsUpdateStatement = (
  env: Env,
  next: SystemSettings,
): D1PreparedStatement => {
  const updatedAt = Date.now();
  return env.DB.prepare(
    `INSERT INTO system_settings (
      id,
      submission_enabled,
      turnstile_enabled,
      standalone_site_enabled,
      default_locale,
      submission_cooldown_ms,
      max_recording_bytes,
      max_image_bytes,
      max_description_length,
      gallery_page_size,
      canvas_width,
      canvas_height,
      page_title,
      page_width,
      embed_allowed_origins,
      accent_color,
      border_color,
      home_eyebrow,
      home_title,
      home_lead,
      page_copy,
      gallery_eyebrow,
      gallery_heading,
      gallery_lead,
      gallery_title,
      gallery_description,
      updated_at
    ) VALUES ('global', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      submission_enabled = excluded.submission_enabled,
      turnstile_enabled = excluded.turnstile_enabled,
      standalone_site_enabled = excluded.standalone_site_enabled,
      default_locale = excluded.default_locale,
      submission_cooldown_ms = excluded.submission_cooldown_ms,
      max_recording_bytes = excluded.max_recording_bytes,
      max_image_bytes = excluded.max_image_bytes,
      max_description_length = excluded.max_description_length,
      gallery_page_size = excluded.gallery_page_size,
      canvas_width = excluded.canvas_width,
      canvas_height = excluded.canvas_height,
      page_title = excluded.page_title,
      page_width = excluded.page_width,
      embed_allowed_origins = excluded.embed_allowed_origins,
      accent_color = excluded.accent_color,
      border_color = excluded.border_color,
      home_eyebrow = excluded.home_eyebrow,
      home_title = excluded.home_title,
      home_lead = excluded.home_lead,
      page_copy = excluded.page_copy,
      gallery_eyebrow = excluded.gallery_eyebrow,
      gallery_heading = excluded.gallery_heading,
      gallery_lead = excluded.gallery_lead,
      gallery_title = excluded.gallery_title,
      gallery_description = excluded.gallery_description,
      updated_at = excluded.updated_at`,
  ).bind(
    next.submissionEnabled ? 1 : 0,
    next.turnstileEnabled ? 1 : 0,
    next.standaloneSiteEnabled ? 1 : 0,
    next.defaultLocale,
    next.submissionCooldownMs,
    next.maxRecordingBytes,
    next.maxImageBytes,
    next.maxDescriptionLength,
    next.galleryPageSize,
    next.canvasWidth,
    next.canvasHeight,
    next.pageTitle,
    next.pageWidth,
    next.embedAllowedOrigins,
    next.accentColor,
    next.borderColor,
    next.homeEyebrow,
    next.homeTitle,
    next.homeLead,
    JSON.stringify(next.pageCopy),
    next.galleryEyebrow,
    next.galleryHeading,
    next.galleryLead,
    next.galleryTitle,
    next.galleryDescription,
    updatedAt,
  );
};

export const updateSettings = async (
  env: Env,
  next: SystemSettings,
): Promise<SystemSettings> => {
  await settingsUpdateStatement(env, next).run();
  return next;
};
