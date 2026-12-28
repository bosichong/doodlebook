import type { Env } from "../types.ts";

const splitOrigins = (value: string | undefined): string[] =>
  (value ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);

const normalizeOrigin = (value: string): string | null => {
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

export const normalizeEmbedAllowedOrigins = (value: string): string | null => {
  const configuredValues = splitOrigins(value);
  if (configuredValues.length === 0) {
    return "";
  }
  if (configuredValues.includes("*")) {
    return configuredValues.every((origin) => origin === "*") ? "*" : null;
  }

  const normalized: string[] = [];
  for (const configuredValue of configuredValues) {
    let url: URL;
    try {
      url = new URL(configuredValue);
    } catch {
      return null;
    }
    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      url.username ||
      url.password
    ) {
      return null;
    }
    normalized.push(url.origin);
  }
  return Array.from(new Set(normalized)).join(",");
};

export const getAllowedEmbedOrigins = (
  env: Env,
  request: Request,
  configuredValue = env.EMBED_ALLOWED_ORIGINS,
): string[] => {
  const requestOrigin = new URL(request.url).origin;
  const configuredValues = splitOrigins(configuredValue);
  if (configuredValues.includes("*")) {
    return ["*"];
  }
  const configured = configuredValues
    .map(normalizeOrigin)
    .filter((origin): origin is string => origin !== null);
  return Array.from(new Set([requestOrigin, ...configured]));
};

// 可能出现在宿主 iframe 里的页面：嵌入页 /embed 和作品详情页 /works/*。
export const allowsEmbedFraming = (path: string): boolean =>
  path === "/embed" ||
  path === "/embed/" ||
  path.startsWith("/embed/") ||
  path === "/works" ||
  path === "/works/" ||
  path.startsWith("/works/");

export const getPublicApiOrigin = (
  env: Env,
  request: Request,
): string | null => {
  const origin = request.headers.get("origin");

  if (!origin) {
    return null;
  }

  const requestOrigin = new URL(request.url).origin;
  if (new URL(request.url).pathname.startsWith("/api/admin/")) {
    return origin === requestOrigin ? origin : null;
  }
  const allowed = new Set([
    requestOrigin,
    ...splitOrigins(env.PUBLIC_API_ALLOWED_ORIGINS)
      .map(normalizeOrigin)
      .filter((value): value is string => value !== null),
  ]);

  return allowed.has(origin) ? origin : null;
};

export const isTrustedAdminOrigin = (request: Request, env?: Env): boolean => {
  const origin = request.headers.get("origin");
  if (!origin) {
    return true;
  }

  let originUrl: URL;
  let requestUrl: URL;
  try {
    originUrl = new URL(origin);
    requestUrl = new URL(request.url);
  } catch {
    return false;
  }

  if (originUrl.origin === requestUrl.origin) {
    return true;
  }

  // Behind a TLS-terminating proxy the reconstructed request URL can keep the
  // internal scheme/host (http://intranet) while the browser sends the public
  // origin; the deployer-declared public URL is trusted as well.
  return splitOrigins(env?.PUBLIC_APP_URL)
    .map(normalizeOrigin)
    .includes(originUrl.origin);
};

export const applyCors = (
  response: Response,
  env: Env,
  request: Request,
): Response => {
  const path = new URL(request.url).pathname;
  if (!path.startsWith("/api/")) {
    return response;
  }

  const allowedOrigin = getPublicApiOrigin(env, request);
  const headers = new Headers(response.headers);
  headers.append("vary", "Origin");

  if (allowedOrigin) {
    headers.set("access-control-allow-origin", allowedOrigin);
    headers.set(
      "access-control-allow-methods",
      "GET, POST, PATCH, DELETE, OPTIONS",
    );
    headers.set(
      "access-control-allow-headers",
      "content-type, x-dev-admin-email",
    );
    headers.set("access-control-max-age", "86400");
  }

  if (request.method === "OPTIONS" && path.startsWith("/api/")) {
    return new Response(null, {
      status: allowedOrigin ? 204 : 403,
      headers,
    });
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};

const cspForPath = (
  path: string,
  env: Env,
  request: Request,
  contentType: string,
  embedAllowedOrigins: string | undefined,
): string | null => {
  if (!contentType.includes("text/html")) {
    return null;
  }

  const frameAncestors = allowsEmbedFraming(path)
    ? getAllowedEmbedOrigins(env, request, embedAllowedOrigins).join(" ")
    : path.startsWith("/admin")
      ? "'none'"
      : "'self'";

  return [
    "default-src 'self'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "style-src 'self' 'unsafe-inline'",
    "script-src 'self' https://challenges.cloudflare.com",
    "frame-src 'self' https://challenges.cloudflare.com",
    "connect-src 'self' https://challenges.cloudflare.com",
    `frame-ancestors ${frameAncestors}`,
  ].join("; ");
};

export const applySecurityHeaders = (
  response: Response,
  env: Env,
  request: Request,
  options: { embedAllowedOrigins?: string } = {},
): Response =>
  applyCors(
    (() => {
      const headers = new Headers(response.headers);
      const contentType = headers.get("content-type") ?? "";
      const path = new URL(request.url).pathname;
      const csp = cspForPath(
        path,
        env,
        request,
        contentType,
        options.embedAllowedOrigins,
      );

      headers.set("x-content-type-options", "nosniff");
      headers.set("referrer-policy", "strict-origin-when-cross-origin");
      headers.set(
        "permissions-policy",
        "camera=(), microphone=(), geolocation=()",
      );
      headers.set(
        "cross-origin-resource-policy",
        path === "/embed.js" ? "cross-origin" : "same-origin",
      );
      if (new URL(request.url).protocol === "https:") {
        headers.set(
          "strict-transport-security",
          "max-age=31536000; includeSubDomains",
        );
      }

      if (csp) {
        headers.set("content-security-policy", csp);
        headers.set("cache-control", "no-cache");
      }

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    })(),
    env,
    request,
  );
