import type { Env } from "../types.ts";

export const PUBLIC_SUBMISSION_RATE_WINDOW_MS = 10 * 60 * 1000;
export const DEFAULT_PUBLIC_SUBMISSION_LIMIT = 20;
export const PUBLIC_LIKE_RATE_WINDOW_MS = 10 * 60 * 1000;
export const DEFAULT_PUBLIC_LIKE_LIMIT = 120;
const MAX_CONFIGURED_LIMIT = 100_000;

interface RateLimitRow {
  hits: number;
  expires_at: number;
}

export type RateLimitDecision =
  | { allowed: true; remaining: number; limit: number }
  | {
      allowed: false;
      remaining: 0;
      limit: number;
      retryAfterMs: number;
    };

export const configuredRateLimit = (
  value: string | undefined,
  fallback: number,
): number => {
  const parsed = Number(value);
  return Number.isInteger(parsed) &&
    parsed >= 1 &&
    parsed <= MAX_CONFIGURED_LIMIT
    ? parsed
    : fallback;
};

export const consumeFixedWindowRateLimit = async (
  env: Env,
  scope: string,
  identifier: string,
  limit: number,
  windowMs: number,
  now = Date.now(),
): Promise<RateLimitDecision> => {
  const safeLimit = Math.max(1, Math.floor(limit));
  const safeWindowMs = Math.max(1_000, Math.floor(windowMs));
  const windowStartedAt = Math.floor(now / safeWindowMs) * safeWindowMs;
  const expiresAt = windowStartedAt + safeWindowMs;
  const key = `${scope}:${identifier}:${windowStartedAt}`;

  const row = await env.DB.prepare(
    `INSERT INTO request_rate_limits (key, hits, expires_at)
     VALUES (?, 1, ?)
     ON CONFLICT(key) DO UPDATE SET hits = request_rate_limits.hits + 1
     RETURNING hits, expires_at`,
  )
    .bind(key, expiresAt)
    .first<RateLimitRow>();

  await env.DB.prepare(
    `DELETE FROM request_rate_limits
     WHERE expires_at <= ?`,
  )
    .bind(now)
    .run();

  const hits = row?.hits ?? 1;
  if (hits <= safeLimit) {
    return {
      allowed: true,
      remaining: safeLimit - hits,
      limit: safeLimit,
    };
  }

  return {
    allowed: false,
    remaining: 0,
    limit: safeLimit,
    retryAfterMs: Math.max(1, (row?.expires_at ?? expiresAt) - now),
  };
};
