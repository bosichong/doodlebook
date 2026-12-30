import type {
  AdminStats,
  BackupWork,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import type { WorkCursor } from "../http/cursor.ts";

export interface WorkRow {
  id: string;
  title: string;
  description: string;
  nickname: string;
  website: string;
  email_encrypted: string | null;
  image_key: string;
  thumbnail_key: string;
  share_key: string;
  recording_key: string;
  snapshot_key: string | null;
  like_count: number;
  canvas_width: number;
  canvas_height: number;
  duration: number;
  status: WorkStatus;
  created_at: number;
  updated_at: number;
  liked?: number;
}

export interface CreateWorkRow {
  id: string;
  title: string;
  description: string;
  nickname: string;
  website: string;
  emailEncrypted: string | null;
  imageKey: string;
  thumbnailKey: string;
  recordingKey: string;
  canvasWidth: number;
  canvasHeight: number;
  duration: number;
  createdAt: number;
}

export interface SettingsRow {
  submission_enabled: number;
  turnstile_enabled: number;
  moderation_enabled: number;
  standalone_site_enabled: number;
  host_embed_url: string | null;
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
  embed_theme: string | null;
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

export interface AuditLogRow {
  id: number;
  operation: string;
  work_id: string | null;
  actor: string;
  created_at: number;
  result: string;
  details: string | null;
}

export interface AuditLogFilter {
  query?: string | undefined;
  operation?: string | undefined;
  from?: number | null | undefined;
  to?: number | null | undefined;
}

export interface AdminSessionRow {
  email: string;
  credential_version: string;
  expires_at: number;
}

export interface NewAdminSessionRow {
  id: string;
  email: string;
  credential_version: string;
  created_at: number;
  expires_at: number;
}

export interface LoginAttemptRow {
  failed_count: number;
  window_started_at: number;
}

export interface RateLimitRow {
  hits: number;
  expires_at: number;
}

export interface LikeRow {
  work_id: string;
  ip_hash: string;
}

export interface NewAuditLogRow {
  operation: string;
  work_id: string | null;
  actor: string;
  created_at: number;
  result: string;
  details: string | null;
}

export interface WorkContentUpdate {
  title: string;
  description: string;
  nickname: string;
  website: string;
}

// Every persistence backend (Cloudflare D1, MongoDB) implements this
// row-oriented interface; the services keep the domain logic.
export interface DataStore {
  ping(): Promise<void>;

  getWork(id: string): Promise<WorkRow | null>;
  getPublishedWork(id: string, viewerIpHash?: string): Promise<WorkRow | null>;
  listPublishedWorks(input: {
    limit: number;
    cursor: WorkCursor | null;
    viewerIpHash: string;
  }): Promise<WorkRow[]>;
  listAdminWorks(input: {
    limit: number;
    cursor: WorkCursor | null;
    status?: WorkStatus | "all" | undefined;
    query?: string | undefined;
  }): Promise<WorkRow[]>;
  insertWork(work: CreateWorkRow): Promise<void>;
  updateWorkStatus(
    id: string,
    status: WorkStatus,
    updatedAt: number,
  ): Promise<void>;
  updateWorkContent(
    id: string,
    input: WorkContentUpdate,
    updatedAt: number,
  ): Promise<void>;
  getWorkStats(startOfDay: number): Promise<AdminStats>;

  addWorkLike(
    workId: string,
    ipHash: string,
    createdAt: number,
  ): Promise<boolean>;
  countWorkLikes(workId: string): Promise<number>;

  getSettingsRow(): Promise<SettingsRow | null>;
  saveSettings(settings: SystemSettings, updatedAt: number): Promise<void>;

  insertAuditLog(row: NewAuditLogRow): Promise<number>;
  updateAuditLog(
    id: number,
    result: string,
    details: string | null,
  ): Promise<void>;
  listAuditLogs(input: {
    limit: number;
    beforeId: number | null;
    filter: AuditLogFilter;
  }): Promise<AuditLogRow[]>;
  listAuditLogsAsc(input: {
    limit: number;
    filter: AuditLogFilter;
  }): Promise<AuditLogRow[]>;
  findPendingCleanupLogs(limit: number): Promise<AuditLogRow[]>;
  getLatestWorkAudit(
    workId: string,
    operation: string,
  ): Promise<AuditLogRow | null>;

  purgeExpiredAdminSessions(now: number): Promise<void>;
  insertAdminSession(row: NewAdminSessionRow): Promise<void>;
  getAdminSession(id: string): Promise<AdminSessionRow | null>;
  deleteAdminSession(id: string): Promise<void>;

  getLoginAttempt(key: string): Promise<LoginAttemptRow | null>;
  recordLoginFailure(
    key: string,
    now: number,
    staleBefore: number,
  ): Promise<void>;
  deleteLoginAttempts(keys: string[]): Promise<void>;
  purgeLoginAttempts(before: number): Promise<void>;

  incrementRateLimit(key: string, expiresAt: number): Promise<RateLimitRow>;
  purgeRateLimits(now: number): Promise<void>;

  listAllWorks(): Promise<WorkRow[]>;
  listAllLikes(): Promise<LikeRow[]>;
  listWorkIds(): Promise<string[]>;
  applyBackupImport(input: {
    works: BackupWork[];
    settings: SystemSettings;
    updatedAt: number;
  }): Promise<{ created: number; updated: number }>;
}

export interface ObjectWriteOptions {
  contentType: string;
  cacheControl: string;
}

export interface StoredObjectHead {
  key: string;
  size: number;
  etag: string;
  httpMetadata: { contentType?: string; cacheControl?: string };
}

export interface StoredObject extends StoredObjectHead {
  httpEtag: string;
  body: ReadableStream | null;
  arrayBuffer(): Promise<ArrayBuffer>;
  bytes(): Promise<Uint8Array>;
  text(): Promise<string>;
  json(): Promise<unknown>;
}

// Object storage backend (Cloudflare R2, MongoDB GridFS).
export interface ObjectStore {
  put(
    key: string,
    body: Blob | ArrayBuffer | Uint8Array | string,
    options: ObjectWriteOptions,
  ): Promise<void>;
  get(key: string): Promise<StoredObject | null>;
  head(key: string): Promise<StoredObjectHead | null>;
  delete(key: string): Promise<void>;
}
