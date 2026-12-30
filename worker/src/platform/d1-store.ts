import type {
  AdminStats,
  BackupWork,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import type {
  AuditLogFilter,
  AuditLogRow,
  DataStore,
  NewAuditLogRow,
  NewAdminSessionRow,
  AdminSessionRow,
  LoginAttemptRow,
  RateLimitRow,
  SettingsRow,
  WorkContentUpdate,
  WorkRow,
  CreateWorkRow,
} from "./types.ts";

const PUBLIC_COLUMNS = `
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
  (SELECT COUNT(*) FROM work_likes WHERE work_likes.work_id = works.id) AS like_count,
  canvas_width,
  canvas_height,
  duration,
  status,
  created_at,
  updated_at
`;

const VIEWER_LIKE_COLUMN = `
  EXISTS (
    SELECT 1
    FROM work_likes
    WHERE work_likes.work_id = works.id
      AND work_likes.ip_hash = ?
  ) AS liked
`;

const escapeLikePattern = (value: string): string =>
  value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");

const auditFilterSql = (
  filter: AuditLogFilter,
): { where: string; values: Array<string | number> } => {
  const clauses: string[] = [];
  const values: Array<string | number> = [];
  const operation = filter.operation?.trim();
  if (operation && operation !== "all") {
    clauses.push("operation = ?");
    values.push(operation);
  }
  const query = filter.query?.trim().slice(0, 200);
  if (query) {
    const pattern = `%${escapeLikePattern(query)}%`;
    clauses.push(
      "(operation LIKE ? ESCAPE '\\' OR actor LIKE ? ESCAPE '\\' OR IFNULL(work_id, '') LIKE ? ESCAPE '\\' OR IFNULL(details, '') LIKE ? ESCAPE '\\')",
    );
    values.push(pattern, pattern, pattern, pattern);
  }
  if (typeof filter.from === "number") {
    clauses.push("created_at >= ?");
    values.push(filter.from);
  }
  if (typeof filter.to === "number") {
    clauses.push("created_at <= ?");
    values.push(filter.to);
  }
  return {
    where: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    values,
  };
};

export const settingsUpsertSql = `INSERT INTO system_settings (
      id,
      submission_enabled,
      turnstile_enabled,
      moderation_enabled,
      standalone_site_enabled,
      host_embed_url,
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
      embed_theme,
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
    ) VALUES ('global', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      submission_enabled = excluded.submission_enabled,
      turnstile_enabled = excluded.turnstile_enabled,
      moderation_enabled = excluded.moderation_enabled,
      standalone_site_enabled = excluded.standalone_site_enabled,
      host_embed_url = excluded.host_embed_url,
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
      embed_theme = excluded.embed_theme,
      home_eyebrow = excluded.home_eyebrow,
      home_title = excluded.home_title,
      home_lead = excluded.home_lead,
      page_copy = excluded.page_copy,
      gallery_eyebrow = excluded.gallery_eyebrow,
      gallery_heading = excluded.gallery_heading,
      gallery_lead = excluded.gallery_lead,
      gallery_title = excluded.gallery_title,
      gallery_description = excluded.gallery_description,
      updated_at = excluded.updated_at`;

const settingsValues = (
  next: SystemSettings,
  updatedAt: number,
): Array<string | number> => [
  next.submissionEnabled ? 1 : 0,
  next.turnstileEnabled ? 1 : 0,
  next.moderationEnabled ? 1 : 0,
  next.standaloneSiteEnabled ? 1 : 0,
  next.hostEmbedUrl,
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
  next.embedTheme,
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
];

const listWorkIds = async (db: D1Database): Promise<string[]> => {
  const result = await db.prepare("SELECT id FROM works").all<{ id: string }>();
  return result.results.map((row) => row.id);
};

export const createD1DataStore = (db: D1Database): DataStore => ({
  ping: async () => {
    await db.prepare("SELECT 1 AS healthy").first();
  },

  getWork: async (id: string): Promise<WorkRow | null> =>
    db
      .prepare(
        `SELECT ${PUBLIC_COLUMNS}
     FROM works
     WHERE id = ?`,
      )
      .bind(id)
      .first<WorkRow>(),

  getPublishedWork: async (
    id: string,
    viewerIpHash?: string,
  ): Promise<WorkRow | null> => {
    if (viewerIpHash) {
      return db
        .prepare(
          `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
       FROM works
       WHERE id = ? AND status = 'published'`,
        )
        .bind(viewerIpHash, id)
        .first<WorkRow>();
    }

    return db
      .prepare(
        `SELECT ${PUBLIC_COLUMNS}
     FROM works
     WHERE id = ? AND status = 'published'`,
      )
      .bind(id)
      .first<WorkRow>();
  },

  listPublishedWorks: async ({
    limit,
    cursor,
    viewerIpHash,
  }): Promise<WorkRow[]> => {
    const statement: D1PreparedStatement = cursor
      ? db
          .prepare(
            `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
         FROM works
         WHERE status = 'published'
           AND (created_at < ? OR (created_at = ? AND id < ?))
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
          )
          .bind(
            viewerIpHash,
            cursor.createdAt,
            cursor.createdAt,
            cursor.id,
            limit + 1,
          )
      : db
          .prepare(
            `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
         FROM works
         WHERE status = 'published'
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
          )
          .bind(viewerIpHash, limit + 1);
    const result = await statement.all<WorkRow>();
    return result.results;
  },

  listAdminWorks: async ({
    limit,
    cursor,
    status,
    query,
  }): Promise<WorkRow[]> => {
    const clauses: string[] = [];
    const bindings: Array<string | number> = [];

    if (status && status !== "all") {
      clauses.push("status = ?");
      bindings.push(status);
    }

    if (query?.trim()) {
      clauses.push(
        `(title LIKE ? ESCAPE '\\' OR nickname LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')`,
      );
      const pattern = `%${escapeLikePattern(query.trim())}%`;
      bindings.push(pattern, pattern, pattern);
    }

    if (cursor) {
      clauses.push("(created_at < ? OR (created_at = ? AND id < ?))");
      bindings.push(cursor.createdAt, cursor.createdAt, cursor.id);
    }

    const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    bindings.push(limit + 1);
    const result = await db
      .prepare(
        `SELECT ${PUBLIC_COLUMNS}
     FROM works
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
      )
      .bind(...bindings)
      .all<WorkRow>();
    return result.results;
  },

  insertWork: async (work: CreateWorkRow): Promise<void> => {
    await db
      .prepare(
        `INSERT INTO works (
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
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, '', ?, NULL, ?, ?, ?, 'published', ?, ?)`,
      )
      .bind(
        work.id,
        work.title,
        work.description,
        work.nickname,
        work.website,
        work.emailEncrypted,
        work.imageKey,
        work.thumbnailKey,
        work.recordingKey,
        work.canvasWidth,
        work.canvasHeight,
        work.duration,
        work.createdAt,
        work.createdAt,
      )
      .run();
  },

  updateWorkStatus: async (
    id: string,
    status: WorkStatus,
    updatedAt: number,
  ): Promise<void> => {
    await db
      .prepare(
        `UPDATE works
     SET status = ?, updated_at = ?
     WHERE id = ?`,
      )
      .bind(status, updatedAt, id)
      .run();
  },

  updateWorkContent: async (
    id: string,
    input: WorkContentUpdate,
    updatedAt: number,
  ): Promise<void> => {
    await db
      .prepare(
        `UPDATE works
     SET title = ?,
         description = ?,
         nickname = ?,
         website = ?,
         updated_at = ?
     WHERE id = ?`,
      )
      .bind(
        input.title,
        input.description,
        input.nickname,
        input.website,
        updatedAt,
        id,
      )
      .run();
  },

  getWorkStats: async (startOfDay: number): Promise<AdminStats> => {
    const row = await db
      .prepare(
        `SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
      SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
      SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden,
      SUM(CASE WHEN status = 'deleted' THEN 1 ELSE 0 END) AS deleted,
      SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS today
     FROM works`,
      )
      .bind(startOfDay)
      .first<{
        total: number;
        published: number | null;
        pending: number | null;
        hidden: number | null;
        deleted: number | null;
        today: number | null;
      }>();

    return {
      total: row?.total ?? 0,
      published: row?.published ?? 0,
      pending: row?.pending ?? 0,
      hidden: row?.hidden ?? 0,
      deleted: row?.deleted ?? 0,
      today: row?.today ?? 0,
    };
  },

  addWorkLike: async (
    workId: string,
    ipHash: string,
    createdAt: number,
  ): Promise<boolean> => {
    const inserted = await db
      .prepare(
        `INSERT OR IGNORE INTO work_likes (work_id, ip_hash, created_at)
     VALUES (?, ?, ?)`,
      )
      .bind(workId, ipHash, createdAt)
      .run();
    return Number(inserted.meta.changes ?? 0) > 0;
  },

  countWorkLikes: async (workId: string): Promise<number> => {
    const row = await db
      .prepare(
        `SELECT COUNT(*) AS count
     FROM work_likes
     WHERE work_id = ?`,
      )
      .bind(workId)
      .first<{ count: number }>();
    return row?.count ?? 0;
  },

  getSettingsRow: async (): Promise<SettingsRow | null> =>
    db
      .prepare(
        `SELECT
      submission_enabled,
      turnstile_enabled,
      standalone_site_enabled,
      host_embed_url,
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
      embed_theme,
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
      )
      .first<SettingsRow>(),

  saveSettings: async (settings: SystemSettings, updatedAt: number) => {
    await db
      .prepare(settingsUpsertSql)
      .bind(...settingsValues(settings, updatedAt))
      .run();
  },

  insertAuditLog: async (row: NewAuditLogRow): Promise<number> => {
    const result = await db
      .prepare(
        `INSERT INTO audit_logs (
      operation,
      work_id,
      actor,
      created_at,
      result,
      details
    ) VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        row.operation,
        row.work_id,
        row.actor,
        row.created_at,
        row.result,
        row.details,
      )
      .run();
    return Number(result.meta.last_row_id ?? 0);
  },

  updateAuditLog: async (
    id: number,
    result: string,
    details: string | null,
  ): Promise<void> => {
    await db
      .prepare(
        `UPDATE audit_logs
     SET result = ?, details = COALESCE(?, details)
     WHERE id = ?`,
      )
      .bind(result, details, id)
      .run();
  },

  listAuditLogs: async ({
    limit,
    beforeId,
    filter,
  }): Promise<AuditLogRow[]> => {
    const { where, values } = auditFilterSql(filter);
    const clauses = where ? [where.replace(/^WHERE /u, "")] : [];
    if (beforeId) {
      clauses.push("id < ?");
      values.push(beforeId);
    }
    const fullWhere =
      clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
    const result = await db
      .prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     ${fullWhere}
     ORDER BY id DESC
     LIMIT ?`,
      )
      .bind(...values, limit)
      .all<AuditLogRow>();
    return result.results;
  },

  listAuditLogsAsc: async ({ limit, filter }): Promise<AuditLogRow[]> => {
    const { where, values } = auditFilterSql(filter);
    const result = await db
      .prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     ${where}
     ORDER BY id ASC
     LIMIT ?`,
      )
      .bind(...values, limit)
      .all<AuditLogRow>();
    return result.results;
  },

  findPendingCleanupLogs: async (limit: number): Promise<AuditLogRow[]> => {
    const result = await db
      .prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     WHERE operation = 'cleanup_pending' AND result IN ('pending', 'failed')
     ORDER BY id ASC
     LIMIT ?`,
      )
      .bind(limit)
      .all<AuditLogRow>();
    return result.results;
  },

  getLatestWorkAudit: async (
    workId: string,
    operation: string,
  ): Promise<AuditLogRow | null> =>
    db
      .prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     WHERE work_id = ? AND operation = ?
     ORDER BY id DESC
     LIMIT 1`,
      )
      .bind(workId, operation)
      .first<AuditLogRow>(),

  purgeExpiredAdminSessions: async (now: number): Promise<void> => {
    await db
      .prepare(`DELETE FROM admin_sessions WHERE expires_at <= ?`)
      .bind(now)
      .run();
  },

  insertAdminSession: async (row: NewAdminSessionRow): Promise<void> => {
    await db
      .prepare(
        `INSERT INTO admin_sessions (
       id,
       email,
       credential_version,
       created_at,
       expires_at
     ) VALUES (?, ?, ?, ?, ?)`,
      )
      .bind(
        row.id,
        row.email,
        row.credential_version,
        row.created_at,
        row.expires_at,
      )
      .run();
  },

  getAdminSession: async (id: string): Promise<AdminSessionRow | null> =>
    db
      .prepare(
        `SELECT email, credential_version, expires_at
     FROM admin_sessions
     WHERE id = ?`,
      )
      .bind(id)
      .first<AdminSessionRow>(),

  deleteAdminSession: async (id: string): Promise<void> => {
    await db.prepare(`DELETE FROM admin_sessions WHERE id = ?`).bind(id).run();
  },

  getLoginAttempt: async (key: string): Promise<LoginAttemptRow | null> =>
    db
      .prepare(
        `SELECT failed_count, window_started_at
     FROM admin_login_attempts
     WHERE key = ?`,
      )
      .bind(key)
      .first<LoginAttemptRow>(),

  recordLoginFailure: async (
    key: string,
    now: number,
    staleBefore: number,
  ): Promise<void> => {
    await db
      .prepare(
        `INSERT INTO admin_login_attempts (
         key,
         failed_count,
         window_started_at
       ) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         failed_count = CASE
           WHEN admin_login_attempts.window_started_at <= ?
             THEN 1
           ELSE admin_login_attempts.failed_count + 1
         END,
         window_started_at = CASE
           WHEN admin_login_attempts.window_started_at <= ?
             THEN excluded.window_started_at
           ELSE admin_login_attempts.window_started_at
         END`,
      )
      .bind(key, now, staleBefore, staleBefore)
      .run();
  },

  deleteLoginAttempts: async (keys: string[]): Promise<void> => {
    if (keys.length === 0) {
      return;
    }
    await db.batch(
      keys.map((key) =>
        db.prepare(`DELETE FROM admin_login_attempts WHERE key = ?`).bind(key),
      ),
    );
  },

  purgeLoginAttempts: async (before: number): Promise<void> => {
    await db
      .prepare(
        `DELETE FROM admin_login_attempts
     WHERE window_started_at < ?`,
      )
      .bind(before)
      .run();
  },

  incrementRateLimit: async (
    key: string,
    expiresAt: number,
  ): Promise<RateLimitRow> => {
    const row = await db
      .prepare(
        `INSERT INTO request_rate_limits (key, hits, expires_at)
     VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET hits = request_rate_limits.hits + 1
     RETURNING hits, expires_at`,
      )
      .bind(key, expiresAt)
      .first<RateLimitRow>();
    return row ?? { hits: 1, expires_at: expiresAt };
  },

  purgeRateLimits: async (now: number): Promise<void> => {
    await db
      .prepare(
        `DELETE FROM request_rate_limits
     WHERE expires_at <= ?`,
      )
      .bind(now)
      .run();
  },

  listAllWorks: async (): Promise<WorkRow[]> => {
    const result = await db
      .prepare(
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
          0 AS like_count,
          canvas_width,
          canvas_height,
          duration,
          status,
          created_at,
          updated_at
        FROM works
        ORDER BY created_at ASC, id ASC`,
      )
      .all<WorkRow>();
    return result.results;
  },

  listAllLikes: async (): Promise<
    Array<{ work_id: string; ip_hash: string }>
  > => {
    const result = await db
      .prepare("SELECT work_id, ip_hash FROM work_likes ORDER BY work_id ASC")
      .all<{ work_id: string; ip_hash: string }>();
    return result.results;
  },

  listWorkIds: async (): Promise<string[]> => listWorkIds(db),

  applyBackupImport: async ({ works, settings, updatedAt }) => {
    const existingIds = new Set(await listWorkIds(db));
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
    for (const work of works as BackupWork[]) {
      const existed = existingIds.has(work.id);
      statements.push(
        db
          .prepare(upsertSql)
          .bind(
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
        db.prepare("DELETE FROM work_likes WHERE work_id = ?").bind(work.id),
      );
      for (const hash of work.likeIpHashes) {
        statements.push(
          db
            .prepare(
              "INSERT OR IGNORE INTO work_likes (work_id, ip_hash, created_at) VALUES (?, ?, ?)",
            )
            .bind(work.id, hash, work.createdAt),
        );
      }
      if (existed) {
        updated += 1;
      } else {
        created += 1;
      }
    }

    statements.push(
      db
        .prepare(settingsUpsertSql)
        .bind(...settingsValues(settings, updatedAt)),
    );
    await db.batch(statements);
    return { created, updated };
  },
});
