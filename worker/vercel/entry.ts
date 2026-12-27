import worker from "../src/index.ts";
import { createNetlifyEnv } from "../netlify/env.ts";

// Vercel Functions v2-style entry (Node.js runtime). Same worker core as the
// Cloudflare Worker and the Netlify function; only the env wiring differs.
//
// Two Vercel quirks handled here:
// 1. Requests forwarded through rewrites can arrive with a RELATIVE url
//    (e.g. "/api/config"); the Worker core calls new URL(request.url), which
//    throws on relative input. Rebuild the Request with an absolute URL built
//    from the forwarded host headers.
// 2. Vercel sets x-forwarded-for; copy the first address to the header the
//    Worker code trusts (cf-connecting-ip) so a client cannot spoof its IP via
//    a forged X-Forwarded-For.
const asHeaders = (request: Request): Headers => {
  // Vercel's Node runtime can hand the handler a Request whose headers are
  // a plain object rather than a Headers instance; wrap defensively.
  if (request.headers && typeof request.headers.get === "function") {
    return request.headers;
  }
  return new Headers(request.headers as unknown as Record<string, string>);
};

const withAbsoluteUrl = (request: Request): Request => {
  try {
    new URL(request.url);
    return request;
  } catch {
    // Relative URL: rebuild with an absolute one from forwarded headers.
    const headers = asHeaders(request);
    const host =
      headers.get("x-forwarded-host") ??
      headers.get("host") ??
      "vercel.app";
    const url = new URL(request.url, `https://${host}`);
    return new Request(url, request);
  }
};

const withClientIp = (request: Request): Request => {
  const headers = asHeaders(request);
  const ip = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) {
    return request;
  }
  headers.set("cf-connecting-ip", ip);
  headers.set("x-forwarded-for", ip);
  return new Request(request, { headers });
};

export default async (request: Request): Promise<Response> => {
  // Normalize before the try so the catch block below can also parse the URL.
  request = withAbsoluteUrl(request);
  try {
    const env = await createNetlifyEnv();
    return await worker.fetch(withClientIp(request), env);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "vercel_function_failed",
        path: (() => {
          try {
            return new URL(request.url).pathname;
          } catch {
            return request.url;
          }
        })(),
        message: error instanceof Error ? error.message : String(error),
      }),
    );
    return new Response(
      JSON.stringify({
        ok: false,
        error: {
          code: "ENVIRONMENT_ERROR",
          message:
            error instanceof Error
              ? error.message
              : "Vercel function environment is not configured.",
        },
      }),
      {
        status: 500,
        headers: {
          "content-type": "application/json; charset=utf-8",
          "cache-control": "no-store",
        },
      },
    );
  }
};
