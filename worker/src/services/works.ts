import type {
  AdminStats,
  AdminWork,
  AdminWorkListPayload,
  PublicWork,
  PublicWorkView,
  WorkListPayload,
  WorkStatus,
} from "@doodlebook/data-model";
import { encodeWorkCursor, type WorkCursor } from "../http/cursor.ts";
import { resolveAvatarHash } from "../security/avatar.ts";
import type { Env } from "../types.ts";

const normalizeLimit = (value: number, fallback = 20): number =>
  Number.isFinite(value)
    ? Math.min(50, Math.max(1, Math.floor(value)))
    : fallback;

const escapeLikePattern = (value: string): string =>
  value.replaceAll("\\", "\\\\").replaceAll("%", "\\%").replaceAll("_", "\\_");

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

export const getAppOrigin = (env: Env, request: Request): string =>
  (env.PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/u, "");

export const workRowToPublic = async (
  row: WorkRow,
  env: Env,
  request: Request,
): Promise<PublicWork> => {
  const origin = getAppOrigin(env, request);
  const avatarHash = await resolveAvatarHash(row.email_encrypted, env);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    nickname: row.nickname,
    website: row.website,
    avatarHash,
    likeCount: row.like_count,
    imageUrl: `${origin}/media/${row.id}/original.png`,
    thumbnailUrl: `${origin}/media/${row.id}/thumbnail.webp`,
    canvasWidth: row.canvas_width,
    canvasHeight: row.canvas_height,
    duration: row.duration,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const workRowToPublicView = async (
  row: WorkRow,
  env: Env,
  request: Request,
): Promise<PublicWorkView> => ({
  ...(await workRowToPublic(row, env, request)),
  liked: Boolean(row.liked),
});

export const workRowToAdmin = async (
  row: WorkRow,
  env: Env,
  request: Request,
): Promise<AdminWork> => {
  const publicWork = await workRowToPublic(row, env, request);
  return {
    ...publicWork,
    status: row.status,
    recordingUrl: `${getAppOrigin(env, request)}/api/works/${row.id}/recording`,
    hasEmail: Boolean(row.email_encrypted),
  };
};

export const getWorkById = async (
  env: Env,
  id: string,
): Promise<WorkRow | null> =>
  env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS}
     FROM works
     WHERE id = ?`,
  )
    .bind(id)
    .first<WorkRow>();

export const getPublishedWorkById = async (
  env: Env,
  id: string,
  viewerIpHash?: string,
): Promise<WorkRow | null> => {
  if (viewerIpHash) {
    return env.DB.prepare(
      `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
       FROM works
       WHERE id = ? AND status = 'published'`,
    )
      .bind(viewerIpHash, id)
      .first<WorkRow>();
  }

  return env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS}
     FROM works
     WHERE id = ? AND status = 'published'`,
  )
    .bind(id)
    .first<WorkRow>();
};

export const listPublishedWorks = async (
  env: Env,
  request: Request,
  cursor: WorkCursor | null,
  requestedLimit: number,
  viewerIpHash: string,
): Promise<WorkListPayload> => {
  const limit = normalizeLimit(requestedLimit);
  const statement = cursor
    ? env.DB.prepare(
        `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
         FROM works
         WHERE status = 'published'
           AND (created_at < ? OR (created_at = ? AND id < ?))
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(
        viewerIpHash,
        cursor.createdAt,
        cursor.createdAt,
        cursor.id,
        limit + 1,
      )
    : env.DB.prepare(
        `SELECT ${PUBLIC_COLUMNS}, ${VIEWER_LIKE_COLUMN}
         FROM works
         WHERE status = 'published'
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(viewerIpHash, limit + 1);
  const result = await statement.all<WorkRow>();
  const hasMore = result.results.length > limit;
  const rows = result.results.slice(0, limit);
  const last = rows.at(-1);

  return {
    items: await Promise.all(
      rows.map((row) => workRowToPublicView(row, env, request)),
    ),
    nextCursor:
      hasMore && last
        ? encodeWorkCursor({
            createdAt: last.created_at,
            id: last.id,
          })
        : null,
  };
};

export const listAdminWorks = async (
  env: Env,
  request: Request,
  options: {
    cursor: WorkCursor | null;
    limit: number;
    status?: WorkStatus | "all";
    query?: string;
  },
): Promise<AdminWorkListPayload> => {
  const limit = normalizeLimit(options.limit);
  const clauses: string[] = [];
  const bindings: Array<string | number> = [];

  if (options.status && options.status !== "all") {
    clauses.push("status = ?");
    bindings.push(options.status);
  }

  if (options.query?.trim()) {
    clauses.push(
      `(title LIKE ? ESCAPE '\\' OR nickname LIKE ? ESCAPE '\\' OR description LIKE ? ESCAPE '\\')`,
    );
    const pattern = `%${escapeLikePattern(options.query.trim())}%`;
    bindings.push(pattern, pattern, pattern);
  }

  if (options.cursor) {
    clauses.push("(created_at < ? OR (created_at = ? AND id < ?))");
    bindings.push(
      options.cursor.createdAt,
      options.cursor.createdAt,
      options.cursor.id,
    );
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  bindings.push(limit + 1);
  const result = await env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS}
     FROM works
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT ?`,
  )
    .bind(...bindings)
    .all<WorkRow>();
  const hasMore = result.results.length > limit;
  const rows = result.results.slice(0, limit);
  const last = rows.at(-1);

  return {
    items: await Promise.all(
      rows.map((row) => workRowToAdmin(row, env, request)),
    ),
    nextCursor:
      hasMore && last
        ? encodeWorkCursor({
            createdAt: last.created_at,
            id: last.id,
          })
        : null,
  };
};

export const createWork = async (
  env: Env,
  work: CreateWorkRow,
): Promise<void> => {
  await env.DB.prepare(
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
};

export const updateWorkStatus = async (
  env: Env,
  id: string,
  status: WorkStatus,
): Promise<void> => {
  await env.DB.prepare(
    `UPDATE works
     SET status = ?, updated_at = ?
     WHERE id = ?`,
  )
    .bind(status, Date.now(), id)
    .run();
};

export const updateWorkContent = async (
  env: Env,
  id: string,
  input: {
    title: string;
    description: string;
    nickname: string;
    website: string;
  },
): Promise<void> => {
  await env.DB.prepare(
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
      Date.now(),
      id,
    )
    .run();
};

export const getStartOfDayTimestamp = (
  now: number,
  utcOffsetMinutes: number,
): number => {
  const safeOffset = Number.isInteger(utcOffsetMinutes)
    ? Math.min(840, Math.max(-720, utcOffsetMinutes))
    : 0;
  const offsetMs = safeOffset * 60 * 1000;
  return Math.floor((now + offsetMs) / 86_400_000) * 86_400_000 - offsetMs;
};

export const getAdminStats = async (env: Env): Promise<AdminStats> => {
  const parsedOffset = Number(env.STATS_UTC_OFFSET_MINUTES ?? 0);
  const startOfDay = getStartOfDayTimestamp(
    Date.now(),
    Number.isFinite(parsedOffset) ? parsedOffset : 0,
  );
  const row = await env.DB.prepare(
    `SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) AS published,
      SUM(CASE WHEN status = 'hidden' THEN 1 ELSE 0 END) AS hidden,
      SUM(CASE WHEN status = 'deleted' THEN 1 ELSE 0 END) AS deleted,
      SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) AS today
     FROM works`,
  )
    .bind(startOfDay)
    .first<{
      total: number;
      published: number | null;
      hidden: number | null;
      deleted: number | null;
      today: number | null;
    }>();

  return {
    total: row?.total ?? 0,
    published: row?.published ?? 0,
    hidden: row?.hidden ?? 0,
    deleted: row?.deleted ?? 0,
    today: row?.today ?? 0,
  };
};

export const parseSnapshotKeys = (value: string | null): string[] => {
  if (!value) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (
      Array.isArray(parsed) &&
      parsed.every((item) => typeof item === "string")
    ) {
      return parsed;
    }
  } catch {
    // Older records may use comma-separated object keys.
  }

  return value
    .split(",")
    .map((key) => key.trim())
    .filter(Boolean);
};
