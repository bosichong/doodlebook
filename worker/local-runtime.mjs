import { readFile, stat } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { createLocalData } from "./dev-data.mjs";

const contentTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".html", "text/html; charset=utf-8"],
  [".ico", "image/x-icon"],
  [".jpeg", "image/jpeg"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".json", "application/json; charset=utf-8"],
  [".png", "image/png"],
  [".svg", "image/svg+xml"],
  [".webp", "image/webp"],
]);

export const createLocalAssetFetcher = (distDirectory) => ({
  async fetch(input, init) {
    const request = input instanceof Request ? input : new Request(input, init);
    const url = new URL(request.url);
    const requestedPath = url.pathname.endsWith("/")
      ? `${url.pathname}index.html`
      : url.pathname;
    let filePath = resolve(distDirectory, `.${requestedPath}`);

    if (
      filePath !== distDirectory &&
      !filePath.startsWith(`${distDirectory}${sep}`)
    ) {
      return new Response("Not Found", { status: 404 });
    }

    try {
      let details = await stat(filePath);

      if (details.isDirectory()) {
        filePath = resolve(filePath, "index.html");
        details = await stat(filePath);
      }

      if (!details.isFile()) {
        return new Response("Not Found", { status: 404 });
      }

      const body = await readFile(filePath);
      const contentType =
        contentTypes.get(extname(filePath).toLowerCase()) ??
        "application/octet-stream";

      return new Response(body, {
        headers: {
          "content-type": contentType,
        },
      });
    } catch {
      return new Response("Not Found", { status: 404 });
    }
  },
});

export const createLocalWorkerEnv = (projectRoot, options = {}) => {
  const dataRoot = resolve(
    options.dataRoot ?? resolve(projectRoot, ".wrangler/dev"),
  );
  const distDirectory = resolve(
    options.distDirectory ?? resolve(projectRoot, "apps/web/dist"),
  );
  const localData = createLocalData(projectRoot, dataRoot);
  const publicAppUrl = process.env.PUBLIC_APP_URL?.trim();

  return {
    localData,
    dataRoot,
    env: {
      ASSETS: createLocalAssetFetcher(distDirectory),
      DB: localData.database,
      BUCKET: localData.bucket,
      ENVIRONMENT: "development",
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: process.env.ADMIN_USERNAME?.trim() || "admin",
      ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || "admin",
      EMAIL_ENCRYPTION_KEY:
        process.env.EMAIL_ENCRYPTION_KEY ??
        "ZGV2ZWxvcG1lbnQtb25seS1lbWFpbC1rZXktMzI=",
      TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? "",
      TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? "",
      ...(publicAppUrl ? { PUBLIC_APP_URL: publicAppUrl } : {}),
      PUBLIC_API_ALLOWED_ORIGINS:
        process.env.PUBLIC_API_ALLOWED_ORIGINS ?? "http://127.0.0.1:8787",
      EMBED_ALLOWED_ORIGINS:
        process.env.EMBED_ALLOWED_ORIGINS ?? "http://127.0.0.1:8787",
      STATS_UTC_OFFSET_MINUTES: process.env.STATS_UTC_OFFSET_MINUTES ?? "480",
    },
  };
};

export const readRequestBody = async (request) => {
  if (request.method === "GET" || request.method === "HEAD") {
    return undefined;
  }

  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
};

export const createLocalRequest = (incomingRequest, body, port) => {
  const host = incomingRequest.headers.host ?? `127.0.0.1:${port}`;

  return {
    host,
    request: new Request(`http://${host}${incomingRequest.url ?? "/"}`, {
      method: incomingRequest.method,
      headers: incomingRequest.headers,
      ...(body === undefined ? {} : { body, duplex: "half" }),
    }),
  };
};
