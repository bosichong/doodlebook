import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { dirname, extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "./src/index.ts";
import { createLocalData } from "./dev-data.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.PORT ?? 8787);
const distDirectory = resolve(projectRoot, "apps/web/dist");
const localData = createLocalData(projectRoot);
const workerEnv = {
  ASSETS: null,
  DB: localData.database,
  BUCKET: localData.bucket,
  ENVIRONMENT: "development",
  ALLOW_DEV_ADMIN: "true",
  EMAIL_ENCRYPTION_KEY:
    process.env.EMAIL_ENCRYPTION_KEY ??
    "ZGV2ZWxvcG1lbnQtb25seS1lbWFpbC1rZXktMzI=",
  TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? "",
  TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? "",
  PUBLIC_APP_URL: process.env.PUBLIC_APP_URL ?? "http://127.0.0.1:8787",
  PUBLIC_API_ALLOWED_ORIGINS:
    process.env.PUBLIC_API_ALLOWED_ORIGINS ?? "http://127.0.0.1:8787",
  EMBED_ALLOWED_ORIGINS:
    process.env.EMBED_ALLOWED_ORIGINS ?? "http://127.0.0.1:8787",
};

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

const assetFetcher = {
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
};

const readRequestBody = async (request) => {
  if (request.method === "GET" || request.method === "HEAD") {
    return undefined;
  }

  const chunks = [];

  for await (const chunk of request) {
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
};

const server = createServer(async (incomingRequest, outgoingResponse) => {
  try {
    const body = await readRequestBody(incomingRequest);
    const host = incomingRequest.headers.host ?? `127.0.0.1:${port}`;
    const requestInit = {
      method: incomingRequest.method,
      headers: incomingRequest.headers,
      ...(body === undefined ? {} : { body, duplex: "half" }),
    };
    const request = new Request(
      `http://${host}${incomingRequest.url ?? "/"}`,
      requestInit,
    );
    const response = await worker.fetch(request, {
      ...workerEnv,
      ASSETS: assetFetcher,
    });
    const responseHeaders = Object.fromEntries(response.headers);

    outgoingResponse.writeHead(response.status, responseHeaders);
    outgoingResponse.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoingResponse.writeHead(500, {
      "content-type": "application/json; charset=utf-8",
    });
    outgoingResponse.end(
      JSON.stringify({
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Local Worker adapter failed.",
        },
      }),
    );
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log(`Local Worker listening on http://127.0.0.1:${port}`);
});

process.on("SIGINT", () => {
  localData.database.close();
  server.close(() => process.exit(0));
});
