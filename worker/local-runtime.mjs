import { readFile, stat } from "node:fs/promises";
import { isIP } from "node:net";
import { extname, resolve, sep } from "node:path";
import { createLocalData } from "./dev-data.mjs";

export const MAX_STANDARD_REQUEST_BYTES = 32 * 1024 * 1024;
export const MAX_BACKUP_REQUEST_BYTES = 64 * 1024 * 1024;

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
  const environment =
    options.environment ?? process.env.ENVIRONMENT?.trim() ?? "development";
  const publicAppOrigin = (() => {
    if (!publicAppUrl) {
      return null;
    }
    try {
      return new URL(publicAppUrl).origin;
    } catch {
      return null;
    }
  })();
  const adminPassword =
    process.env.ADMIN_PASSWORD ??
    (environment === "production" ? undefined : "admin");
  const emailEncryptionKey =
    process.env.EMAIL_ENCRYPTION_KEY ??
    (environment === "production"
      ? undefined
      : "ZGV2ZWxvcG1lbnQtb25seS1lbWFpbC1rZXktMzI=");
  const accessTeamDomain = process.env.ACCESS_TEAM_DOMAIN?.trim();
  const accessAudience = process.env.ACCESS_AUD?.trim();
  const adminAllowedEmails = process.env.ADMIN_ALLOWED_EMAILS?.trim();

  return {
    localData,
    dataRoot,
    env: {
      ASSETS: createLocalAssetFetcher(distDirectory),
      DB: localData.database,
      BUCKET: localData.bucket,
      ENVIRONMENT: environment,
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: process.env.ADMIN_USERNAME?.trim() || "admin",
      ...(adminPassword ? { ADMIN_PASSWORD: adminPassword } : {}),
      ...(emailEncryptionKey
        ? { EMAIL_ENCRYPTION_KEY: emailEncryptionKey }
        : {}),
      TURNSTILE_SITE_KEY: process.env.TURNSTILE_SITE_KEY ?? "",
      TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY ?? "",
      ...(accessTeamDomain ? { ACCESS_TEAM_DOMAIN: accessTeamDomain } : {}),
      ...(accessAudience ? { ACCESS_AUD: accessAudience } : {}),
      ...(adminAllowedEmails
        ? { ADMIN_ALLOWED_EMAILS: adminAllowedEmails }
        : {}),
      ...(publicAppUrl ? { PUBLIC_APP_URL: publicAppUrl } : {}),
      PUBLIC_API_ALLOWED_ORIGINS:
        process.env.PUBLIC_API_ALLOWED_ORIGINS ??
        publicAppOrigin ??
        "http://127.0.0.1:8787",
      EMBED_ALLOWED_ORIGINS:
        process.env.EMBED_ALLOWED_ORIGINS ??
        publicAppOrigin ??
        "http://127.0.0.1:8787",
      STATS_UTC_OFFSET_MINUTES: process.env.STATS_UTC_OFFSET_MINUTES ?? "480",
      ...(process.env.PUBLIC_SUBMISSION_RATE_LIMIT
        ? {
            PUBLIC_SUBMISSION_RATE_LIMIT:
              process.env.PUBLIC_SUBMISSION_RATE_LIMIT,
          }
        : {}),
      ...(process.env.PUBLIC_LIKE_RATE_LIMIT
        ? { PUBLIC_LIKE_RATE_LIMIT: process.env.PUBLIC_LIKE_RATE_LIMIT }
        : {}),
    },
  };
};

export const readRequestBody = async (
  request,
  maximumBytes = MAX_STANDARD_REQUEST_BYTES,
) => {
  if (request.method === "GET" || request.method === "HEAD") {
    return undefined;
  }

  const rawLength = Array.isArray(request.headers["content-length"])
    ? request.headers["content-length"][0]
    : request.headers["content-length"];
  const declaredLength = Number(rawLength);
  if (Number.isFinite(declaredLength) && declaredLength > maximumBytes) {
    request.resume();
    return "too-large";
  }

  const chunks = [];
  let totalBytes = 0;

  for await (const chunk of request) {
    const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    totalBytes += bytes.byteLength;
    if (totalBytes > maximumBytes) {
      request.resume();
      return "too-large";
    }
    chunks.push(bytes);
  }

  return Buffer.concat(chunks, totalBytes);
};

const normalizeAddress = (value) =>
  value?.replace(/^::ffff:/iu, "").trim() || "127.0.0.1";

export const createLocalRequest = (
  incomingRequest,
  body,
  port,
  options = {},
) => {
  const trustProxy = options.trustProxy === true;
  const firstHeader = (value) =>
    (Array.isArray(value) ? value[0] : value)?.split(",", 1)[0]?.trim();
  const forwardedProto = trustProxy
    ? firstHeader(incomingRequest.headers["x-forwarded-proto"])
    : null;
  const protocol = forwardedProto === "https" ? "https" : "http";
  const host =
    (trustProxy
      ? firstHeader(incomingRequest.headers["x-forwarded-host"])
      : null) ??
    incomingRequest.headers.host ??
    `127.0.0.1:${port}`;
  const remoteAddress = normalizeAddress(incomingRequest.socket?.remoteAddress);
  const forwardedIp = trustProxy
    ? normalizeAddress(
        String(incomingRequest.headers["x-forwarded-for"] ?? "")
          .split(",")
          .at(-1),
      )
    : remoteAddress;
  const clientIp = isIP(forwardedIp) ? forwardedIp : remoteAddress;
  const headers = new Headers();
  for (const [name, value] of Object.entries(incomingRequest.headers)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        headers.append(name, item);
      }
    } else if (value !== undefined) {
      headers.set(name, value);
    }
  }
  // Never let a direct client choose the address used by likes, cooldowns and
  // login throttling. In proxy mode the right-most X-Forwarded-For entry is the
  // address appended by the immediately connected trusted proxy.
  headers.delete("cf-connecting-ip");
  headers.set("cf-connecting-ip", clientIp);
  headers.set("x-forwarded-for", clientIp);

  const requestUrl = `http://bound.invalid${incomingRequest.url ?? "/"}`;
  const pathname = new URL(requestUrl).pathname;
  return {
    host,
    request: new Request(
      `${protocol}://${host}${pathname}${new URL(requestUrl).search}`,
      {
        method: incomingRequest.method,
        headers,
        ...(body === undefined ? {} : { body, duplex: "half" }),
      },
    ),
  };
};
