import {
  DEFAULT_LOCALES,
  type DefaultLocale,
  type SystemSettings,
} from "@doodlebook/data-model";
import { PAGE_COPY_FIELDS } from "@doodlebook/shared";
import { getDataStore } from "../platform/index.ts";
import type { SettingsRow } from "../platform/types.ts";
import type { Env } from "../types.ts";

export type { SettingsRow } from "../platform/types.ts";

export const DEFAULT_SETTINGS: SystemSettings = {
  submissionEnabled: true,
  turnstileEnabled: false,
  moderationEnabled: false,
  standaloneSiteEnabled: false,
  hostEmbedUrl: "",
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
  embedTheme: "light",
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
  moderationEnabled: row.moderation_enabled === 1,
  standaloneSiteEnabled: row.standalone_site_enabled === 1,
  hostEmbedUrl: row.host_embed_url ?? "",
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
  embedTheme: row.embed_theme === "dark" ? "dark" : "light",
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
  const row = await getDataStore(env).getSettingsRow();

  return row
    ? rowToSettings(row, env)
    : {
        ...DEFAULT_SETTINGS,
        embedAllowedOrigins:
          env.EMBED_ALLOWED_ORIGINS ?? DEFAULT_SETTINGS.embedAllowedOrigins,
      };
};

export const updateSettings = async (
  env: Env,
  next: SystemSettings,
): Promise<SystemSettings> => {
  await getDataStore(env).saveSettings(next, Date.now());
  return next;
};
