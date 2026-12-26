import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "./src/index.ts";
import {
  MAX_BACKUP_REQUEST_BYTES,
  MAX_STANDARD_REQUEST_BYTES,
  createLocalRequest,
  createLocalWorkerEnv,
  readRequestBody,
} from "./local-runtime.mjs";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const host = process.env.HOST?.trim() || "127.0.0.1";
const port = Number(process.env.PORT ?? 8787);
const dataDirectory = process.env.DATA_DIR?.trim() || ".data";
const dataRoot = resolve(projectRoot, dataDirectory);
const trustProxy = ["1", "true", "yes"].includes(
  process.env.TRUST_PROXY?.trim().toLowerCase() ?? "",
);

const failStartup = (message) => {
  console.error(`Doodlebook server configuration error: ${message}`);
  process.exit(1);
};

if (!process.env.PUBLIC_APP_URL?.trim()) {
  failStartup("PUBLIC_APP_URL is required in production.");
}
try {
  const publicUrl = new URL(process.env.PUBLIC_APP_URL);
  if (publicUrl.protocol !== "https:") {
    failStartup("PUBLIC_APP_URL must use https in production.");
  }
} catch {
  failStartup("PUBLIC_APP_URL must be a valid URL.");
}
if (
  !process.env.ADMIN_PASSWORD ||
  process.env.ADMIN_PASSWORD === "admin" ||
  process.env.ADMIN_PASSWORD === "replace-with-a-strong-password"
) {
  failStartup("ADMIN_PASSWORD must be set to a non-placeholder value.");
}
if (
  !process.env.EMAIL_ENCRYPTION_KEY ||
  process.env.EMAIL_ENCRYPTION_KEY === "replace-with-a-32-byte-random-key"
) {
  failStartup("EMAIL_ENCRYPTION_KEY must be set to a non-placeholder value.");
}
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  failStartup("PORT must be an integer between 1 and 65535.");
}

const runtime = createLocalWorkerEnv(projectRoot, {
  dataRoot,
  environment: "production",
});

const responseHeaders = (headers) => {
  const result = Object.fromEntries(headers);
  const setCookies =
    typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];

  if (setCookies.length > 1) {
    result["set-cookie"] = setCookies;
  }

  return result;
};

const server = createServer(async (incomingRequest, outgoingResponse) => {
  try {
    const requestPath = new URL(incomingRequest.url ?? "/", "http://localhost")
      .pathname;
    const maximumBytes =
      requestPath === "/api/admin/backup/import"
        ? MAX_BACKUP_REQUEST_BYTES
        : MAX_STANDARD_REQUEST_BYTES;
    const body = await readRequestBody(incomingRequest, maximumBytes);
    if (typeof body === "string") {
      outgoingResponse.writeHead(413, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-content-type-options": "nosniff",
      });
      outgoingResponse.end(
        JSON.stringify({
          ok: false,
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "The request body is too large.",
          },
        }),
      );
      return;
    }
    const { request } = createLocalRequest(incomingRequest, body, port, {
      trustProxy,
    });
    const response = await worker.fetch(request, runtime.env);

    outgoingResponse.writeHead(
      response.status,
      response.statusText,
      responseHeaders(response.headers),
    );
    outgoingResponse.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    console.error(error);
    outgoingResponse.writeHead(500, {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    });
    outgoingResponse.end(
      JSON.stringify({
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Self-hosted server failed to handle the request.",
        },
      }),
    );
  }
});

server.on("error", (error) => {
  console.error(
    `Doodlebook server failed to listen on ${host}:${port}:`,
    error,
  );
  runtime.localData.database.close();
  process.exitCode = 1;
});

server.listen(port, host, () => {
  const publicUrl = process.env.PUBLIC_APP_URL.replace(/\/$/u, "");
  console.log(
    [
      "Doodlebook self-hosted production server is ready.",
      `App:       ${publicUrl}`,
      `Listening: ${host}:${port}`,
      `Data:      ${runtime.dataRoot}`,
      "Storage:   SQLite + filesystem R2",
    ].join("\n"),
  );
});

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  const forced = setTimeout(() => {
    server.closeAllConnections();
    runtime.localData.database.close();
    process.exit(1);
  }, 10_000);
  forced.unref();
  server.close(() => {
    clearTimeout(forced);
    runtime.localData.database.close();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
