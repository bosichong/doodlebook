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
import { getDataStore, getObjectStore } from "../platform/index.ts";
import type { CreateWorkRow, WorkRow } from "../platform/types.ts";
import { resolveAvatarHash } from "../security/avatar.ts";
import type { Env } from "../types.ts";

export type { CreateWorkRow, WorkRow } from "../platform/types.ts";

const normalizeLimit = (value: number, fallback = 20): number =>
  Number.isFinite(value)
    ? Math.min(50, Math.max(1, Math.floor(value)))
    : fallback;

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
  // 获取回放记录文件大小
  let recordingSize = 0;
  try {
    const store = getObjectStore(env);
    const object = await store.head(row.recording_key);
    if (object) {
      recordingSize = object.size;
    }
  } catch {
    // 获取失败时返回 0
  }
  return {
    ...publicWork,
    status: row.status,
    recordingUrl: `${getAppOrigin(env, request)}/api/works/${row.id}/recording`,
    hasEmail: Boolean(row.email_encrypted),
    recordingSize,
  };
};

export const getWorkById = async (
  env: Env,
  id: string,
): Promise<WorkRow | null> => getDataStore(env).getWork(id);

export const getPublishedWorkById = async (
  env: Env,
  id: string,
  viewerIpHash?: string,
): Promise<WorkRow | null> =>
  getDataStore(env).getPublishedWork(id, viewerIpHash);

export const listPublishedWorks = async (
  env: Env,
  request: Request,
  cursor: WorkCursor | null,
  requestedLimit: number,
  viewerIpHash: string,
): Promise<WorkListPayload> => {
  const limit = normalizeLimit(requestedLimit);
  const rows = await getDataStore(env).listPublishedWorks({
    limit,
    cursor,
    viewerIpHash,
  });
  const hasMore = rows.length > limit;
  const visibleRows = rows.slice(0, limit);
  const last = visibleRows.at(-1);

  return {
    items: await Promise.all(
      visibleRows.map((row) => workRowToPublicView(row, env, request)),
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
  const rows = await getDataStore(env).listAdminWorks({
    limit,
    cursor: options.cursor,
    status: options.status,
    query: options.query,
  });
  const hasMore = rows.length > limit;
  const visibleRows = rows.slice(0, limit);
  const last = visibleRows.at(-1);

  return {
    items: await Promise.all(
      visibleRows.map((row) => workRowToAdmin(row, env, request)),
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
  await getDataStore(env).insertWork(work);
};

export const updateWorkStatus = async (
  env: Env,
  id: string,
  status: WorkStatus,
): Promise<void> => {
  await getDataStore(env).updateWorkStatus(id, status, Date.now());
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
  await getDataStore(env).updateWorkContent(id, input, Date.now());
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
  return getDataStore(env).getWorkStats(startOfDay);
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
