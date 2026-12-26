import { failure } from "./http/response.ts";
import { applySecurityHeaders, isTrustedAdminOrigin } from "./http/security.ts";
import { handleAdminAuth } from "./routes/admin-auth.ts";
import { handleAdminApi } from "./routes/admin.ts";
import { handleMedia } from "./routes/media.ts";
import { handlePublicApi } from "./routes/public.ts";
import { handleWorkPage } from "./routes/work-page.ts";
import { authenticateAdmin } from "./security/access.ts";
import { getSettings } from "./services/settings.ts";
import type { Env } from "./types.ts";

const isEmbedPagePath = (path: string): boolean =>
  path === "/embed" || path === "/embed/" || path.startsWith("/embed/");

// Standalone app pages hidden when `standaloneSiteEnabled` is off (the default):
// the drawing board is then served only through the embed views; /docs, /about and
// /privacy stay reachable as plain information pages.
const STANDALONE_PAGE_PATHS = new Set([
  "/",
  "/index.html",
  "/gallery",
  "/gallery/",
]);

const serveNotFoundPage = async (
  request: Request,
  env: Env,
): Promise<Response> => {
  const url = new URL(request.url);
  const notFound = await env.ASSETS.fetch(
    new Request(new URL("/404.html", url).toString(), request),
  );
  const headers = new Headers(notFound.headers);
  headers.set("cache-control", "no-store");
  return new Response(notFound.body, {
    status: 404,
    statusText: "Not Found",
    headers,
  });
};

const route = async (request: Request, env: Env): Promise<Response> => {
  const url = new URL(request.url);
  const path = url.pathname;

  if (request.method === "OPTIONS" && path.startsWith("/api/")) {
    return new Response(null, { status: 204 });
  }

  if (path.startsWith("/api/admin/") && !isTrustedAdminOrigin(request)) {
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
    STANDALONE_PAGE_PATHS.has(path) &&
    !(await getSettings(env)).standaloneSiteEnabled
  ) {
    return serveNotFoundPage(request, env);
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
