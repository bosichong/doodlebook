import {
  validateRecording,
  DEFAULT_LOCALES,
  type BackupFile,
  type BackupImportResult,
  type BackupWork,
  type DefaultLocale,
  type Recording,
  type SystemSettings,
  type WorkStatus,
} from "@doodlebook/data-model";
import {
  PAGE_COPY_FIELDS,
  normalizeWorkFields,
  validateWorkFields,
} from "@doodlebook/shared";
import { normalizeEmbedAllowedOrigins } from "../http/security.ts";
import { base64ToBytes, bytesToBase64 } from "../security/crypto.ts";
import type { Env } from "../types.ts";
import {
  getExpectedThumbnailDimensions,
  inspectPng,
  inspectWebp,
} from "../validators/image.ts";
import { getSettings, settingsUpdateStatement } from "./settings.ts";
import { putObject } from "./storage.ts";
import { parseSnapshotKeys, type WorkRow } from "./works.ts";

export const BACKUP_FORMAT = "doodlebook-backup";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_BYTES = 64 * 1024 * 1024;
export const MAX_EXPORT_OBJECT_BYTES = 32 * 1024 * 1024;
export const MAX_WORK_LIKES = 100_000;
const MAX_LIKE_HASH_LENGTH = 128;
const KEY_PREFIX = "doodlebook/";
const STATUSES = new Set<WorkStatus>(["published", "hidden", "deleted"]);
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/iu;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export class BackupValidationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = "BackupValidationError";
    this.code = code;
  }
}

export type BackupExportResult =
  | {
      serialized: string;
      bytes: number;
      works: number;
      objects: number;
    }
  | { tooLarge: { bytes: number; limit: number } }
  | { missingObjects: string[] };

export const utf8ByteLength = (value: string): number => {
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code < 0x80) {
      bytes += 1;
    } else if (code < 0x800) {
      bytes += 2;
    } else if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else {
        bytes += 3;
      }
    } else {
      bytes += 3;
    }
  }
  return bytes;
};

const objectKeysForRow = (row: WorkRow): string[] =>
  [
    row.image_key,
    row.thumbnail_key,
    row.share_key,
    row.recording_key,
    ...parseSnapshotKeys(row.snapshot_key),
  ].filter((key): key is string => Boolean(key));

export const exportBackup = async (env: Env): Promise<BackupExportResult> => {
  const settings = await getSettings(env);
  const rows =
    (
      await env.DB.prepare(
        `SELECT
          id,
          title,
          description,
          nickname,
          website,
          email_encrypted,
          image_key,
          thumbnail_key,
          share_key,
          recording_key,
          snapshot_key,
          canvas_width,
          canvas_height,
          duration,
          status,
          created_at,
          updated_at
        FROM works
        ORDER BY created_at ASC, id ASC`,
      ).all<WorkRow>()
    ).results ?? [];

  const likeRows =
    (
      await env.DB.prepare(
        "SELECT work_id, ip_hash FROM work_likes ORDER BY work_id ASC",
      ).all<{ work_id: string; ip_hash: string }>()
    ).results ?? [];
  const likesByWork = new Map<string, string[]>();
  for (const row of likeRows) {
    const list = likesByWork.get(row.work_id) ?? [];
    list.push(row.ip_hash);
    likesByWork.set(row.work_id, list);
  }

  const keys = new Set<string>();
  const requiredKeys = new Set<string>();
  for (const row of rows) {
    for (const key of objectKeysForRow(row)) {
      keys.add(key);
    }
    if (row.status !== "deleted") {
      requiredKeys.add(row.image_key);
      requiredKeys.add(row.thumbnail_key);
      requiredKeys.add(row.recording_key);
    }
  }

  const objects: Record<string, string> = {};
  const missingObjects: string[] = [];
  let totalBytes = 0;
  for (const key of keys) {
    const object = await env.BUCKET.get(key);
    if (!object) {
      if (requiredKeys.has(key)) {
        missingObjects.push(key);
      }
      continue;
    }
    const bytes = new Uint8Array(await object.arrayBuffer());
    totalBytes += bytes.byteLength;
    if (totalBytes > MAX_EXPORT_OBJECT_BYTES) {
      return {
        tooLarge: { bytes: totalBytes, limit: MAX_EXPORT_OBJECT_BYTES },
      };
    }
    objects[key] = bytesToBase64(bytes);
  }
  if (missingObjects.length > 0) {
    return { missingObjects };
  }

  const works: BackupWork[] = rows.map((row) => ({
    id: row.id,
    title: row.title,
    description: row.description,
    nickname: row.nickname,
    website: row.website,
    emailEncrypted: row.email_encrypted,
    imageKey: row.image_key,
    thumbnailKey: row.thumbnail_key,
    shareKey: row.share_key,
    recordingKey: row.recording_key,
    snapshotKey: row.snapshot_key,
    canvasWidth: row.canvas_width,
    canvasHeight: row.canvas_height,
    duration: row.duration,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    likeIpHashes: likesByWork.get(row.id) ?? [],
  }));

  const backup: BackupFile = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    works,
    objects,
  };
  const serialized = JSON.stringify(backup);
  const bytes = utf8ByteLength(serialized);
  if (bytes > MAX_BACKUP_BYTES) {
    return {
      tooLarge: { bytes, limit: MAX_BACKUP_BYTES },
    };
  }
  return {
    serialized,
    bytes,
    works: works.length,
    objects: Object.keys(objects).length,
  };
};

const requireString = (
  value: unknown,
  field: string,
  options: { maxLength: number; minLength?: number; allowEmpty?: boolean },
): string => {
  if (typeof value !== "string") {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${field} must be a string.`,
    );
  }
  if (value.length > options.maxLength) {
    throw new BackupValidationError("INVALID_BACKUP", `${field} is too long.`);
  }
  if (!options.allowEmpty && value.length < (options.minLength ?? 1)) {
    throw new BackupValidationError("INVALID_BACKUP", `${field} is required.`);
  }
  return value;
};

const requireNumber = (
  value: unknown,
  field: string,
  min: number,
  max: number,
  integer = true,
): number => {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (integer && !Number.isInteger(value))
  ) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${field} is out of range.`,
    );
  }
  return value;
};

const requireObjectKey = (value: unknown, field: string): string => {
  const key = requireString(value, field, { maxLength: 512 });
  if (!key.startsWith(KEY_PREFIX) || key.includes("..")) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${field} is not a valid object key.`,
    );
  }
  return key;
};

const validateWork = (value: unknown, index: number): BackupWork => {
  const label = `works[${index}]`;
  if (!isRecord(value)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${label} must be an object.`,
    );
  }
  const id = requireString(value.id, `${label}.id`, { maxLength: 64 });
  if (!UUID_PATTERN.test(id)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${label}.id must be a UUID.`,
    );
  }
  const status = value.status;
  if (typeof status !== "string" || !STATUSES.has(status as WorkStatus)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${label}.status is invalid.`,
    );
  }
  const emailEncrypted =
    value.emailEncrypted === null || value.emailEncrypted === undefined
      ? null
      : requireString(value.emailEncrypted, `${label}.emailEncrypted`, {
          maxLength: 4096,
        });
  if (emailEncrypted !== null && !emailEncrypted.startsWith("v1.")) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${label}.emailEncrypted has an unsupported format.`,
    );
  }
  const snapshotKey =
    value.snapshotKey === null || value.snapshotKey === undefined
      ? null
      : requireString(value.snapshotKey, `${label}.snapshotKey`, {
          maxLength: 8192,
        });
  if (snapshotKey !== null) {
    for (const key of parseSnapshotKeys(snapshotKey)) {
      if (!key.startsWith(KEY_PREFIX) || key.includes("..")) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `${label}.snapshotKey is not a valid object key.`,
        );
      }
    }
  }
  const likeIpHashesRaw = value.likeIpHashes ?? [];
  if (
    !Array.isArray(likeIpHashesRaw) ||
    likeIpHashesRaw.length > MAX_WORK_LIKES
  ) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      `${label}.likeIpHashes is invalid.`,
    );
  }
  const likeIpHashes = likeIpHashesRaw.map((hash, hashIndex) =>
    requireString(hash, `${label}.likeIpHashes[${hashIndex}]`, {
      maxLength: MAX_LIKE_HASH_LENGTH,
    }),
  );
  const fields = normalizeWorkFields({
    title: requireString(value.title, `${label}.title`, {
      maxLength: 120,
      allowEmpty: true,
    }),
    description: requireString(value.description, `${label}.description`, {
      maxLength: 2000,
      allowEmpty: true,
    }),
    nickname: requireString(value.nickname, `${label}.nickname`, {
      maxLength: 60,
    }),
    website: requireString(value.website ?? "", `${label}.website`, {
      maxLength: 254,
      allowEmpty: true,
    }),
    email: "",
  });
  const fieldErrors = validateWorkFields(fields, {
    emailRequired: false,
    nicknameMaxLength: 60,
    descriptionMaxLength: 2000,
  });
  const firstFieldError = Object.values(fieldErrors)[0];
  if (firstFieldError) {
    throw new BackupValidationError("INVALID_BACKUP", firstFieldError);
  }

  return {
    id,
    title: fields.title,
    description: fields.description,
    nickname: fields.nickname,
    website: fields.website,
    emailEncrypted,
    imageKey: requireObjectKey(value.imageKey, `${label}.imageKey`),
    thumbnailKey: requireObjectKey(value.thumbnailKey, `${label}.thumbnailKey`),
    shareKey:
      value.shareKey === "" || value.shareKey === undefined
        ? ""
        : requireObjectKey(value.shareKey, `${label}.shareKey`),
    recordingKey: requireObjectKey(value.recordingKey, `${label}.recordingKey`),
    snapshotKey,
    canvasWidth: requireNumber(
      value.canvasWidth,
      `${label}.canvasWidth`,
      1,
      4096,
    ),
    canvasHeight: requireNumber(
      value.canvasHeight,
      `${label}.canvasHeight`,
      1,
      4096,
    ),
    duration: requireNumber(value.duration, `${label}.duration`, 0, 3_600_000),
    status: status as WorkStatus,
    createdAt: requireNumber(value.createdAt, `${label}.createdAt`, 0, 1e15),
    updatedAt: requireNumber(value.updatedAt, `${label}.updatedAt`, 0, 1e15),
    likeIpHashes,
  };
};

const validateSettings = (
  value: unknown,
  current: SystemSettings,
): SystemSettings => {
  if (value === undefined) {
    return current;
  }
  if (!isRecord(value)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "settings must be an object.",
    );
  }
  const next: SystemSettings = { ...current };
  const bool = (key: keyof SystemSettings): void => {
    if (key in value) {
      const raw = value[key];
      if (typeof raw !== "boolean") {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `settings.${String(key)} must be a boolean.`,
        );
      }
      (next[key] as boolean) = raw;
    }
  };
  const num = (
    key: keyof SystemSettings,
    min: number,
    max: number,
    integer = true,
  ): void => {
    if (key in value) {
      (next[key] as number) = requireNumber(
        value[key],
        `settings.${String(key)}`,
        min,
        max,
        integer,
      );
    }
  };
  const str = (
    key: keyof SystemSettings,
    maxLength: number,
    allowEmpty = true,
  ): void => {
    if (key in value) {
      (next[key] as string) = requireString(
        value[key],
        `settings.${String(key)}`,
        { maxLength, allowEmpty },
      );
    }
  };

  bool("submissionEnabled");
  bool("turnstileEnabled");
  bool("standaloneSiteEnabled");
  if ("defaultLocale" in value) {
    if (
      typeof value.defaultLocale !== "string" ||
      !DEFAULT_LOCALES.includes(value.defaultLocale as DefaultLocale)
    ) {
      throw new BackupValidationError(
        "INVALID_BACKUP",
        "settings.defaultLocale is invalid.",
      );
    }
    next.defaultLocale = value.defaultLocale as DefaultLocale;
  }
  num("submissionCooldownMs", 0, 3_600_000);
  num("maxRecordingBytes", 10_000, 4 * 1024 * 1024);
  num("maxImageBytes", 100_000, 5 * 1024 * 1024);
  num("maxDescriptionLength", 10, 2000);
  num("galleryPageSize", 4, 50);
  num("canvasWidth", 320, 1600);
  num("canvasHeight", 240, 1200);
  str("pageTitle", 60, false);
  num("pageWidth", 320, 1920);
  if ("embedAllowedOrigins" in value) {
    const rawOrigins = requireString(
      value.embedAllowedOrigins,
      "settings.embedAllowedOrigins",
      { maxLength: 2048, allowEmpty: true },
    );
    const normalized = normalizeEmbedAllowedOrigins(rawOrigins);
    if (normalized === null) {
      throw new BackupValidationError(
        "INVALID_BACKUP",
        "settings.embedAllowedOrigins is invalid.",
      );
    }
    next.embedAllowedOrigins = normalized;
  }
  str("accentColor", 7, false);
  str("borderColor", 7, false);
  str("homeEyebrow", 60);
  str("homeTitle", 60);
  str("homeLead", 200);
  str("galleryEyebrow", 30);
  str("galleryHeading", 60);
  str("galleryLead", 160);
  str("galleryTitle", 60);
  str("galleryDescription", 160);
  if (
    !/^#[0-9a-f]{6}$/iu.test(next.accentColor) ||
    !/^#[0-9a-f]{6}$/iu.test(next.borderColor)
  ) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "settings accentColor and borderColor must be 6-digit hex colors.",
    );
  }
  if ("pageCopy" in value) {
    if (!isRecord(value.pageCopy)) {
      throw new BackupValidationError(
        "INVALID_BACKUP",
        "settings.pageCopy must be an object.",
      );
    }
    const pageCopy: Record<string, string> = {};
    for (const [key, copy] of Object.entries(value.pageCopy)) {
      const field =
        key in PAGE_COPY_FIELDS
          ? PAGE_COPY_FIELDS[key as keyof typeof PAGE_COPY_FIELDS]
          : null;
      if (
        !field ||
        typeof copy !== "string" ||
        copy.length === 0 ||
        Array.from(copy).length > field.maxLength
      ) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `settings.pageCopy.${key} is invalid.`,
        );
      }
      const normalized = field.multiline
        ? copy.replace(/\r\n?/gu, "\n").trim()
        : copy.replace(/\s+/gu, " ").trim();
      if (!normalized) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `settings.pageCopy.${key} is invalid.`,
        );
      }
      pageCopy[key] = normalized;
    }
    next.pageCopy = pageCopy;
  }
  return next;
};

const contentTypeForKey = (key: string): string => {
  if (key.endsWith(".png")) {
    return "image/png";
  }
  if (key.endsWith(".webp")) {
    return "image/webp";
  }
  if (key.endsWith(".json")) {
    return "application/json; charset=utf-8";
  }
  return "application/octet-stream";
};

export const importBackup = async (
  env: Env,
  payload: unknown,
): Promise<BackupImportResult> => {
  if (!isRecord(payload)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "Backup file must be a JSON object.",
    );
  }
  if (payload.format !== BACKUP_FORMAT) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "This file is not a Doodlebook backup.",
    );
  }
  if (payload.version !== BACKUP_VERSION) {
    throw new BackupValidationError(
      "UNSUPPORTED_BACKUP_VERSION",
      "Unsupported backup version.",
    );
  }
  if (!Array.isArray(payload.works)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "works must be an array.",
    );
  }
  if (!isRecord(payload.objects)) {
    throw new BackupValidationError(
      "INVALID_BACKUP",
      "objects must be an object.",
    );
  }

  const works = payload.works.map((work, index) => validateWork(work, index));
  const currentSettings = await getSettings(env);
  const settings = validateSettings(payload.settings, currentSettings);
  if (
    settings.turnstileEnabled &&
    (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY)
  ) {
    throw new BackupValidationError(
      "TURNSTILE_UNCONFIGURED",
      "The backup enables Turnstile, but this environment has no Turnstile keys.",
    );
  }

  const seenIds = new Set<string>();
  const objects = new Map<string, Uint8Array>();
  for (const work of works) {
    if (seenIds.has(work.id)) {
      throw new BackupValidationError(
        "INVALID_BACKUP",
        `Duplicate work id in backup: ${work.id}`,
      );
    }
    seenIds.add(work.id);
    const workKeys = [
      work.imageKey,
      work.thumbnailKey,
      work.shareKey,
      work.recordingKey,
      ...parseSnapshotKeys(work.snapshotKey),
    ].filter((key): key is string => Boolean(key));
    for (const key of workKeys) {
      if (objects.has(key)) {
        continue;
      }
      const encoded = payload.objects[key];
      if (typeof encoded !== "string") {
        if (key === work.recordingKey && work.status !== "deleted") {
          throw new BackupValidationError(
            "INVALID_BACKUP",
            `Missing recording object for work ${work.id}.`,
          );
        }
        continue;
      }
      try {
        objects.set(key, base64ToBytes(encoded));
        delete payload.objects[key];
      } catch {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Object ${key} is not valid base64.`,
        );
      }
    }
    if (work.status !== "deleted") {
      const imageBytes = objects.get(work.imageKey);
      if (!imageBytes) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Missing original image for work ${work.id}.`,
        );
      }
      const imageDimensions = inspectPng(imageBytes);
      if (
        !imageDimensions ||
        imageDimensions.width !== work.canvasWidth ||
        imageDimensions.height !== work.canvasHeight
      ) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Original image for work ${work.id} is invalid or has the wrong dimensions.`,
        );
      }

      const thumbnailBytes = objects.get(work.thumbnailKey);
      if (!thumbnailBytes) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Missing thumbnail for work ${work.id}.`,
        );
      }
      const thumbnailDimensions = inspectWebp(thumbnailBytes);
      const expectedThumbnail = getExpectedThumbnailDimensions(
        work.canvasWidth,
        work.canvasHeight,
      );
      if (
        !thumbnailDimensions ||
        thumbnailDimensions.width !== expectedThumbnail.width ||
        thumbnailDimensions.height !== expectedThumbnail.height
      ) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Thumbnail for work ${work.id} is invalid or has the wrong dimensions.`,
        );
      }

      const recordingBytes = objects.get(work.recordingKey);
      if (!recordingBytes) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Missing recording object for work ${work.id}.`,
        );
      }
      let recording: unknown;
      try {
        recording = JSON.parse(new TextDecoder().decode(recordingBytes));
      } catch {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Recording for work ${work.id} is not valid JSON.`,
        );
      }
      const check = validateRecording(recording, {
        canvasWidth: work.canvasWidth,
        canvasHeight: work.canvasHeight,
      });
      if (!check.valid) {
        throw new BackupValidationError(
          "INVALID_BACKUP",
          `Recording for work ${work.id} is invalid: ${check.errors[0] ?? "unknown error"}`,
        );
      }
      const normalizedRecording: Recording = {
        ...(recording as Recording),
        snapshots: Array.isArray((recording as Recording).snapshots)
          ? (recording as Recording).snapshots
          : [],
      };
      objects.set(
        work.recordingKey,
        new TextEncoder().encode(JSON.stringify(normalizedRecording)),
      );
    }
  }

  // All validation passed; now write objects and rows.
  let writtenObjects = 0;
  for (const [key, bytes] of objects) {
    await putObject(
      env,
      key,
      bytes,
      contentTypeForKey(key),
      key.endsWith(".json")
        ? "public, max-age=86400"
        : "public, max-age=604800",
    );
    writtenObjects += 1;
  }

  const existingRows =
    (await env.DB.prepare("SELECT id FROM works").all<{ id: string }>())
      .results ?? [];
  const existingIds = new Set(existingRows.map((row) => row.id));

  const upsertSql = `INSERT INTO works (
      id, title, description, nickname, website, email_encrypted,
      image_key, thumbnail_key, share_key, recording_key, snapshot_key,
      canvas_width, canvas_height, duration, status, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      nickname = excluded.nickname,
      website = excluded.website,
      email_encrypted = excluded.email_encrypted,
      image_key = excluded.image_key,
      thumbnail_key = excluded.thumbnail_key,
      share_key = excluded.share_key,
      recording_key = excluded.recording_key,
      snapshot_key = excluded.snapshot_key,
      canvas_width = excluded.canvas_width,
      canvas_height = excluded.canvas_height,
      duration = excluded.duration,
      status = excluded.status,
      created_at = excluded.created_at,
      updated_at = excluded.updated_at`;

  let created = 0;
  let updated = 0;
  const statements: D1PreparedStatement[] = [];
  for (const work of works) {
    const existed = existingIds.has(work.id);
    statements.push(
      env.DB.prepare(upsertSql).bind(
        work.id,
        work.title,
        work.description,
        work.nickname,
        work.website,
        work.emailEncrypted,
        work.imageKey,
        work.thumbnailKey,
        work.shareKey,
        work.recordingKey,
        work.snapshotKey,
        work.canvasWidth,
        work.canvasHeight,
        work.duration,
        work.status,
        work.createdAt,
        work.updatedAt,
      ),
    );
    statements.push(
      env.DB.prepare("DELETE FROM work_likes WHERE work_id = ?").bind(work.id),
    );
    for (const hash of work.likeIpHashes) {
      statements.push(
        env.DB.prepare(
          "INSERT OR IGNORE INTO work_likes (work_id, ip_hash, created_at) VALUES (?, ?, ?)",
        ).bind(work.id, hash, work.createdAt),
      );
    }
    if (existed) {
      updated += 1;
    } else {
      created += 1;
    }
  }

  statements.push(settingsUpdateStatement(env, settings));
  await env.DB.batch(statements);

  return {
    works: works.length,
    created,
    updated,
    objects: writtenObjects,
    skippedObjects: [],
  };
};
