import type { WorkLikeResult } from "@doodlebook/data-model";
import { getDataStore } from "../platform/index.ts";
import type { Env } from "../types.ts";

export const addWorkLike = async (
  env: Env,
  workId: string,
  ipHash: string,
  createdAt = Date.now(),
): Promise<WorkLikeResult & { added: boolean }> => {
  const store = getDataStore(env);
  const added = await store.addWorkLike(workId, ipHash, createdAt);
  const likeCount = await store.countWorkLikes(workId);

  return {
    liked: true,
    likeCount,
    added,
  };
};
