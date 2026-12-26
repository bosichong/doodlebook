import type { WorkLikeResult } from "@doodlebook/data-model";
import type { Env } from "../types.ts";

export const addWorkLike = async (
  env: Env,
  workId: string,
  ipHash: string,
  createdAt = Date.now(),
): Promise<WorkLikeResult & { added: boolean }> => {
  const inserted = await env.DB.prepare(
    `INSERT OR IGNORE INTO work_likes (work_id, ip_hash, created_at)
     VALUES (?, ?, ?)`,
  )
    .bind(workId, ipHash, createdAt)
    .run();

  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS count
     FROM work_likes
     WHERE work_id = ?`,
  )
    .bind(workId)
    .first<{ count: number }>();

  return {
    liked: true,
    likeCount: row?.count ?? 0,
    added: Number(inserted.meta.changes ?? 0) > 0,
  };
};
