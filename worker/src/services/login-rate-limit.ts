import type { Env } from "../types.ts";
import { hashRateLimitIdentifier, hashRequestIp } from "../security/crypto.ts";

export const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const ADMIN_LOGIN_IP_MAX_FAILURES = 5;
export const ADMIN_LOGIN_ACCOUNT_MAX_FAILURES = 50;
const ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;

interface AttemptRow {
  failed_count: number;
  window_started_at: number;
}

interface LimitDefinition {
  key: string;
  maximumFailures: number;
}

const definitionsFor = async (
  request: Request,
  username: string,
  env: Env,
): Promise<LimitDefinition[]> => {
  const normalizedUsername = username.trim().toLowerCase();
  const [ipHash, accountHash] = await Promise.all([
    hashRequestIp(request, env),
    hashRateLimitIdentifier("admin-account", normalizedUsername, env),
  ]);

  return [
    {
      key: `login:ip:${ipHash}`,
      maximumFailures: ADMIN_LOGIN_IP_MAX_FAILURES,
    },
    {
      key: `login:account:${accountHash}`,
      maximumFailures: ADMIN_LOGIN_ACCOUNT_MAX_FAILURES,
    },
  ];
};

const readAttempt = async (env: Env, key: string): Promise<AttemptRow | null> =>
  env.DB.prepare(
    `SELECT failed_count, window_started_at
     FROM admin_login_attempts
     WHERE key = ?`,
  )
    .bind(key)
    .first<AttemptRow>();

export const getAdminLoginRateLimit = async (
  request: Request,
  username: string,
  env: Env,
  now = Date.now(),
): Promise<{ blocked: true; retryAfterMs: number } | { blocked: false }> => {
  const definitions = await definitionsFor(request, username, env);
  const attempts = await Promise.all(
    definitions.map((definition) => readAttempt(env, definition.key)),
  );
  let retryAfterMs = 0;

  for (const [index, attempt] of attempts.entries()) {
    const definition = definitions[index];
    if (
      !attempt ||
      !definition ||
      attempt.failed_count < definition.maximumFailures
    ) {
      continue;
    }

    const windowEndsAt = attempt.window_started_at + ADMIN_LOGIN_WINDOW_MS;
    if (windowEndsAt > now) {
      retryAfterMs = Math.max(retryAfterMs, windowEndsAt - now);
    }
  }

  return retryAfterMs > 0
    ? { blocked: true, retryAfterMs }
    : { blocked: false };
};

export const recordAdminLoginFailure = async (
  request: Request,
  username: string,
  env: Env,
  now = Date.now(),
): Promise<{ blocked: true; retryAfterMs: number } | { blocked: false }> => {
  const definitions = await definitionsFor(request, username, env);
  const staleBefore = now - ADMIN_LOGIN_WINDOW_MS;
  let retryAfterMs = 0;

  for (const definition of definitions) {
    await env.DB.prepare(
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
      .bind(definition.key, now, staleBefore, staleBefore)
      .run();

    const attempt = await readAttempt(env, definition.key);
    if (attempt && attempt.failed_count >= definition.maximumFailures) {
      const windowEndsAt = attempt.window_started_at + ADMIN_LOGIN_WINDOW_MS;
      retryAfterMs = Math.max(retryAfterMs, Math.max(0, windowEndsAt - now));
    }
  }

  await env.DB.prepare(
    `DELETE FROM admin_login_attempts
     WHERE window_started_at < ?`,
  )
    .bind(now - ATTEMPT_RETENTION_MS)
    .run();

  return retryAfterMs > 0
    ? { blocked: true, retryAfterMs }
    : { blocked: false };
};

export const clearAdminLoginFailures = async (
  request: Request,
  username: string,
  env: Env,
): Promise<void> => {
  const definitions = await definitionsFor(request, username, env);
  await env.DB.batch(
    definitions.map((definition) =>
      env.DB.prepare(`DELETE FROM admin_login_attempts WHERE key = ?`).bind(
        definition.key,
      ),
    ),
  );
};
