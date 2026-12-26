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
const host = process.env.LOCAL_HOST ?? "127.0.0.1";
const port = Number(process.env.PORT ?? 8787);
const runtime = createLocalWorkerEnv(projectRoot);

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
    const body = await readRequestBody(
      incomingRequest,
      requestPath === "/api/admin/backup/import"
        ? MAX_BACKUP_REQUEST_BYTES
        : MAX_STANDARD_REQUEST_BYTES,
    );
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
    const { request } = createLocalRequest(incomingRequest, body, port);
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

server.on("error", (error) => {
  console.error(`Local Worker failed to listen on ${host}:${port}:`, error);
  runtime.localData.database.close();
  process.exitCode = 1;
});

server.listen(port, host, () => {
  const displayHost = host === "0.0.0.0" ? "127.0.0.1" : host;
  const baseUrl = `http://${displayHost}:${port}`;
  console.log(
    [
      "Doodlebook local deployment is ready.",
      `App:   ${baseUrl}`,
      `Admin: ${baseUrl}/admin`,
      `Admin login: ${runtime.env.ADMIN_USERNAME} / ${runtime.env.ADMIN_PASSWORD}`,
      `Data:  ${runtime.dataRoot}`,
    ].join("\n"),
  );
});

let shuttingDown = false;
const shutdown = () => {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  server.close(() => {
    runtime.localData.database.close();
    process.exit(0);
  });
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
