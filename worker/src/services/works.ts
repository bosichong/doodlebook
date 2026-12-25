import type {
  AdminStats,
  AdminWork,
  AdminWorkListPayload,
  PublicWork,
  WorkListPayload,
  WorkStatus,
} from "@doodlebook/data-model";
import { encodeWorkCursor, type WorkCursor } from "../http/cursor.ts";
import type { Env } from "../types.ts";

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
  shareKey: string;
  recordingKey: string;
  snapshotKeys: string[];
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

export const getAppOrigin = (env: Env, request: Request): string =>
  (env.PUBLIC_APP_URL ?? new URL(request.url).origin).replace(/\/$/u, "");

export const workRowToPublic = (
  row: WorkRow,
  env: Env,
  request: Request,
): PublicWork => {
  const origin = getAppOrigin(env, request);
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    nickname: row.nickname,
    website: row.website,
    likeCount: row.like_count,
    imageUrl: `${origin}/media/${row.id}/original.png`,
    thumbnailUrl: `${origin}/media/${row.id}/thumbnail.webp`,
    shareCardUrl: `${origin}/media/${row.id}/share-card.png?v=${row.updated_at}`,
    canvasWidth: row.canvas_width,
    canvasHeight: row.canvas_height,
    duration: row.duration,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

export const workRowToAdmin = (
  row: WorkRow,
  env: Env,
  request: Request,
): AdminWork => {
  const publicWork = workRowToPublic(row, env, request);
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
): Promise<WorkRow | null> =>
  env.DB.prepare(
    `SELECT ${PUBLIC_COLUMNS}
     FROM works
     WHERE id = ? AND status = 'published'`,
  )
    .bind(id)
    .first<WorkRow>();

export const listPublishedWorks = async (
  env: Env,
  request: Request,
  cursor: WorkCursor | null,
  requestedLimit: number,
): Promise<WorkListPayload> => {
  const limit = Math.min(50, Math.max(1, Math.floor(requestedLimit)));
  const statement = cursor
    ? env.DB.prepare(
        `SELECT ${PUBLIC_COLUMNS}
         FROM works
         WHERE status = 'published'
           AND (created_at < ? OR (created_at = ? AND id < ?))
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(cursor.createdAt, cursor.createdAt, cursor.id, limit + 1)
    : env.DB.prepare(
        `SELECT ${PUBLIC_COLUMNS}
         FROM works
         WHERE status = 'published'
         ORDER BY created_at DESC, id DESC
         LIMIT ?`,
      ).bind(limit + 1);
  const result = await statement.all<WorkRow>();
  const hasMore = result.results.length > limit;
  const rows = result.results.slice(0, limit);
  const last = rows.at(-1);

  return {
    items: rows.map((row) => workRowToPublic(row, env, request)),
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
  const limit = Math.min(50, Math.max(1, Math.floor(options.limit)));
  const clauses: string[] = [];
  const bindings: Array<string | number> = [];

  if (options.status && options.status !== "all") {
    clauses.push("status = ?");
    bindings.push(options.status);
  }

  if (options.query?.trim()) {
    clauses.push("(title LIKE ? OR nickname LIKE ? OR description LIKE ?)");
    const pattern = `%${options.query.trim()}%`;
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
    items: rows.map((row) => workRowToAdmin(row, env, request)),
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
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'published', ?, ?)`,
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
      work.shareKey,
      work.recordingKey,
      work.snapshotKeys.length > 0 ? JSON.stringify(work.snapshotKeys) : null,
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
    shareKey?: string;
  },
): Promise<void> => {
  await env.DB.prepare(
    `UPDATE works
     SET title = ?,
         description = ?,
         nickname = ?,
         website = ?,
         share_key = COALESCE(?, share_key),
         updated_at = ?
     WHERE id = ?`,
  )
    .bind(
      input.title,
      input.description,
      input.nickname,
      input.website,
      input.shareKey ?? null,
      Date.now(),
      id,
    )
    .run();
};

export const getAdminStats = async (env: Env): Promise<AdminStats> => {
  const startOfDay = Math.floor(Date.now() / 86_400_000) * 86_400_000;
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
