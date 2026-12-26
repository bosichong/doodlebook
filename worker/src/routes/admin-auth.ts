import {
  failure,
  methodNotAllowed,
  parseJsonBody,
  success,
} from "../http/response.ts";
import {
  ADMIN_SESSION_COOKIE,
  ADMIN_SESSION_TTL_SECONDS,
  adminPasswordConfigured,
  authenticateAdmin,
  createAdminSession,
  deleteAdminSession,
  verifyAdminCredentials,
} from "../security/access.ts";
import { writeAudit } from "../services/audit.ts";
import {
  clearAdminLoginFailures,
  getAdminLoginRateLimit,
  recordAdminLoginFailure,
} from "../services/login-rate-limit.ts";
import type { Env } from "../types.ts";

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const sessionCookie = (
  request: Request,
  env: Env,
  token: string,
  maxAge: number,
): string => {
  const secure =
    new URL(request.url).protocol === "https:" ||
    env.ENVIRONMENT === "production";
  return [
    `${ADMIN_SESSION_COOKIE}=${token}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${maxAge}`,
    ...(secure ? ["Secure"] : []),
    ...(maxAge === 0 ? ["Expires=Thu, 01 Jan 1970 00:00:00 GMT"] : []),
  ].join("; ");
};

const rateLimited = (retryAfterMs: number): Response =>
  failure(
    429,
    "LOGIN_RATE_LIMITED",
    "Too many failed login attempts. Please wait before trying again.",
    { retryAfterMs },
    {
      headers: {
        "retry-after": String(Math.max(1, Math.ceil(retryAfterMs / 1000))),
      },
    },
  );

export const handleAdminAuth = async (
  request: Request,
  env: Env,
): Promise<Response | null> => {
  const path = new URL(request.url).pathname;

  if (path === "/api/admin/login") {
    if (request.method !== "POST") {
      return methodNotAllowed(["POST"]);
    }
    if (!adminPasswordConfigured(env)) {
      return failure(
        500,
        "ADMIN_AUTH_UNCONFIGURED",
        "Admin username and password are not configured.",
      );
    }

    const body = await parseJsonBody(request);
    if (body instanceof Response) {
      return body;
    }
    if (!isRecord(body)) {
      return failure(
        400,
        "INVALID_BODY",
        "Login body must contain username and password.",
      );
    }

    const username =
      typeof body.username === "string"
        ? body.username.trim().toLowerCase()
        : "";
    const password = typeof body.password === "string" ? body.password : "";

    const currentRateLimit = await getAdminLoginRateLimit(
      request,
      username,
      env,
    );
    if (currentRateLimit.blocked) {
      try {
        await writeAudit(env, {
          operation: "admin_login",
          actor: username || "unknown",
          result: "failed",
          request,
          details: { reason: "rate_limited" },
        });
      } catch {
        // Logging must not break login handling.
      }
      return rateLimited(currentRateLimit.retryAfterMs);
    }

    if (!(await verifyAdminCredentials(username, password, env))) {
      const failureRateLimit = await recordAdminLoginFailure(
        request,
        username,
        env,
      );
      try {
        await writeAudit(env, {
          operation: "admin_login",
          actor: username || "unknown",
          result: "failed",
          request,
          details: { reason: "invalid_credentials" },
        });
      } catch {
        // Logging must not break login handling.
      }
      if (failureRateLimit.blocked) {
        return rateLimited(failureRateLimit.retryAfterMs);
      }
      return failure(
        401,
        "INVALID_CREDENTIALS",
        "The username or password is incorrect.",
      );
    }

    await clearAdminLoginFailures(request, username, env);
    const session = await createAdminSession(env, username);
    try {
      await writeAudit(env, {
        operation: "admin_login",
        actor: username,
        result: "success",
        request,
      });
    } catch {
      // Logging must not break login handling.
    }
    return success(
      { username },
      {
        headers: {
          "set-cookie": sessionCookie(
            request,
            env,
            session.token,
            ADMIN_SESSION_TTL_SECONDS,
          ),
          "cache-control": "no-store",
        },
      },
    );
  }

  if (path === "/api/admin/logout") {
    if (request.method !== "POST") {
      return methodNotAllowed(["POST"]);
    }

    const identity = await authenticateAdmin(request, env).catch(() => null);
    await deleteAdminSession(request, env);
    try {
      await writeAudit(env, {
        operation: "admin_logout",
        actor: identity?.email ?? "admin",
        result: "success",
        request,
      });
    } catch {
      // Logging must not break logout.
    }
    return success(
      { loggedOut: true },
      {
        headers: {
          "set-cookie": sessionCookie(request, env, "", 0),
          "cache-control": "no-store",
        },
      },
    );
  }

  return null;
};
