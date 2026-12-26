import { getDataStore } from "../platform/index.ts";
import type { Env } from "../types.ts";
import { hashRateLimitIdentifier, hashRequestIp } from "../security/crypto.ts";

export const ADMIN_LOGIN_WINDOW_MS = 15 * 60 * 1000;
export const ADMIN_LOGIN_IP_MAX_FAILURES = 5;
export const ADMIN_LOGIN_ACCOUNT_MAX_FAILURES = 50;
const ATTEMPT_RETENTION_MS = 24 * 60 * 60 * 1000;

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

export const getAdminLoginRateLimit = async (
  request: Request,
  username: string,
  env: Env,
  now = Date.now(),
): Promise<{ blocked: true; retryAfterMs: number } | { blocked: false }> => {
  const definitions = await definitionsFor(request, username, env);
  const store = getDataStore(env);
  const attempts = await Promise.all(
    definitions.map((definition) => store.getLoginAttempt(definition.key)),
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
  const store = getDataStore(env);
  let retryAfterMs = 0;

  for (const definition of definitions) {
    await store.recordLoginFailure(definition.key, now, staleBefore);

    const attempt = await store.getLoginAttempt(definition.key);
    if (attempt && attempt.failed_count >= definition.maximumFailures) {
      const windowEndsAt = attempt.window_started_at + ADMIN_LOGIN_WINDOW_MS;
      retryAfterMs = Math.max(retryAfterMs, Math.max(0, windowEndsAt - now));
    }
  }

  await store.purgeLoginAttempts(now - ATTEMPT_RETENTION_MS);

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
  await getDataStore(env).deleteLoginAttempts(
    definitions.map((definition) => definition.key),
  );
};
