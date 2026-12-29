import { failure } from "./http/response.ts";
import {
  allowsEmbedFraming,
  applySecurityHeaders,
  isTrustedAdminOrigin,
} from "./http/security.ts";
import { handleAdminAuth } from "./routes/admin-auth.ts";
import { handleAdminApi } from "./routes/admin.ts";
import { handleMedia } from "./routes/media.ts";
import { handlePublicApi } from "./routes/public.ts";
import { handleWorkPage } from "./routes/work-page.ts";
import { authenticateAdmin } from "./security/access.ts";
import { getSettings } from "./services/settings.ts";
import type { Env } from "./types.ts";

const isEmbedPagePath = (path: string): boolean => allowsEmbedFraming(path);

// Standalone app pages hidden when `standaloneSiteEnabled` is off (the default):
// the drawing board is then served only through the embed views; /docs, /about and
// /privacy stay reachable as plain information pages.
const STANDALONE_PAGE_PATHS = new Set([
  "/",
  "/index.html",
  "/gallery",
  "/gallery/",
]);

const serveStandaloneRedirect = (
  request: Request,
  hostEmbedUrl?: string,
): Response => {
  const url = new URL(request.url);
  const hasHost = Boolean(hostEmbedUrl && hostEmbedUrl.length > 0);
  const target = hasHost
    ? hostEmbedUrl!
    : new URL("/embed/full", url).toString();
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
${hasHost ? `<meta http-equiv="refresh" content="3; url=${target}">` : ""}
<title>${hasHost ? "正在跳转" : "站点页面已关闭"}</title>
<style>
  body { margin:0; display:flex; align-items:center; justify-content:center; min-height:100vh; font-family:system-ui,sans-serif; background:#f5f5f5; color:#333; }
  .box { text-align:center; padding:2rem; }
  .box h1 { font-size:1.25rem; font-weight:600; margin:0 0 .5rem; }
  .box p { margin:0; color:#888; font-size:.9rem; }
  .box a { color:#3b82f6; text-decoration:none; }
</style>
</head>
<body>
  <div class="box">
    ${
      hasHost
        ? `<h1>独立站点页面未启用</h1>
    <p>3 秒后自动跳转到画板…</p>
    <p><a href="${target}">立即跳转</a></p>`
        : `<h1>站点页面已关闭展示</h1>
    <p>请联系管理员开启独立站点页面。</p>`
    }
  </div>
</body>
</html>`;
  return new Response(html, {
    status: 200,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store",
    },
  });
};

const route = async (request: Request, env: Env): Promise<Response> => {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "OPTIONS" && path.startsWith("/api/")) {
    return new Response(null, { status: 204 });
  }

  if (path.startsWith("/api/admin/") && !isTrustedAdminOrigin(request, env)) {
    return failure(
      403,
      "CROSS_ORIGIN_ADMIN_REQUEST",
      "Admin API requests must come from the application origin.",
    );
  }

  if (path === "/api/admin/login" || path === "/api/admin/logout") {
    const response = await handleAdminAuth(request, env);
    if (response) {
      return response;
    }
  }

  if (path.startsWith("/api/admin/")) {
    const identity = await authenticateAdmin(request, env);
    if (!identity) {
      return failure(
        401,
        "UNAUTHORIZED",
        "Cloudflare Access authentication is required.",
        undefined,
        {
          headers: {
            "www-authenticate": 'Bearer realm="Cloudflare Access"',
          },
        },
      );
    }

    const response = await handleAdminApi(request, env, identity, path);
    return response ?? failure(404, "NOT_FOUND", "Admin API route not found.");
  }

  if (path === "/api" || path.startsWith("/api/")) {
    const response = await handlePublicApi(request, env, path);
    return response ?? failure(404, "NOT_FOUND", "API route not found.");
  }

  if (path === "/admin" || path === "/admin/" || path === "/admin/index.html") {
    const identity = await authenticateAdmin(request, env);
    if (!identity) {
      return Response.redirect(
        new URL("/admin/login", request.url).toString(),
        302,
      );
    }
  }

  const embedMode = url.searchParams.get("mode");
  const isEmbedBuilder =
    (path === "/embed" || path === "/embed/") &&
    !(
      embedMode === "full" ||
      embedMode === "canvas" ||
      embedMode === "gallery"
    );
  if (isEmbedBuilder) {
    const identity = await authenticateAdmin(request, env);
    if (!identity) {
      const loginUrl = new URL("/admin/login", request.url);
      loginUrl.searchParams.set("next", path);
      return Response.redirect(loginUrl.toString(), 302);
    }
  }

  if (
    (request.method === "GET" || request.method === "HEAD") &&
    STANDALONE_PAGE_PATHS.has(path)
  ) {
    const settings = await getSettings(env);
    if (!settings.standaloneSiteEnabled) {
      return serveStandaloneRedirect(request, settings.hostEmbedUrl);
    }
  }

  const mediaResponse = await handleMedia(request, env);
  if (mediaResponse) {
    return mediaResponse;
  }

  const workPageResponse = await handleWorkPage(request, env);
  if (workPageResponse) {
    return workPageResponse;
  }

  return env.ASSETS.fetch(request);
};

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    try {
      const response = await route(request, env);
      const path = new URL(request.url).pathname;
      const contentType = response.headers.get("content-type") ?? "";
      let embedAllowedOrigins: string | undefined;
      if (isEmbedPagePath(path) && contentType.includes("text/html")) {
        try {
          embedAllowedOrigins = (await getSettings(env)).embedAllowedOrigins;
        } catch {
          // Fall back to the Worker variable when settings cannot be read.
        }
      }
      return applySecurityHeaders(
        response,
        env,
        request,
        embedAllowedOrigins === undefined ? {} : { embedAllowedOrigins },
      );
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "request_failed",
          method: request.method,
          path: new URL(request.url).pathname,
          message:
            error instanceof Error ? error.message : "Unknown request error",
        }),
      );

      const response = new URL(request.url).pathname.startsWith("/api/")
        ? failure(
            500,
            "INTERNAL_ERROR",
            "The service could not complete this request.",
          )
        : new Response(
            "<!doctype html><title>Doodlebook</title><h1>Temporary error</h1>",
            {
              status: 500,
              headers: {
                "content-type": "text/html; charset=utf-8",
                "cache-control": "no-store",
              },
            },
          );
      return applySecurityHeaders(response, env, request);
    }
  },
} satisfies ExportedHandler<Env>;
