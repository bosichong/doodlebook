import worker from "../../worker/src/index.ts";
import { createNetlifyEnv } from "../../worker/netlify/env.ts";
import { NETLIFY_ROUTE_PATHS } from "../../worker/netlify/routes.ts";

// Netlify Functions v2 entry. Routes mirror Cloudflare's run_worker_first so
// both deployments behave the same; ASSETS is served from the bundled dist.
export const config = {
  path: NETLIFY_ROUTE_PATHS,
};

// Netlify sets x-nf-client-connection-ip; copy it to the header the Worker
// code trusts so a client cannot spoof its address via X-Forwarded-For.
const withClientIp = (request: Request): Request => {
  const ip = request.headers.get("x-nf-client-connection-ip")?.trim();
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
        event: "netlify_function_failed",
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
              : "Netlify function environment is not configured.",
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
