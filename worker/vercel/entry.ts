import worker from "../src/index.ts";
import { createNetlifyEnv } from "../netlify/env.ts";

// Vercel Functions v2-style entry (Node.js runtime). Same worker core as the
// Cloudflare Worker and the Netlify function; only the env wiring differs.
// Vercel sets x-forwarded-for; copy the first address to the header the
// Worker code trusts (cf-connecting-ip) so a client cannot spoof its IP via
// a forged X-Forwarded-For.
const withClientIp = (request: Request): Request => {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) {
    return request;
  }
  const headers = new Headers(request.headers);
  headers.set("cf-connecting-ip", ip);
  headers.set("x-forwarded-for", ip);
  return new Request(request, { headers });
};

export default async (request: Request): Promise<Response> => {
  try {
    const env = await createNetlifyEnv();
    return await worker.fetch(withClientIp(request), env);
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "vercel_function_failed",
        path: new URL(request.url).pathname,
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
