import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../src/index.ts";
import {
  MAX_BACKUP_REQUEST_BYTES,
  MAX_STANDARD_REQUEST_BYTES,
  createLocalRequest,
  readRequestBody,
} from "../local-runtime.mjs";
import { createNetlifyEnv } from "./env.ts";

// Local stand-in for the Netlify function: same handler, same MongoDB store,
// no Netlify account needed. Usage:
//   MONGO_URI=mongodb://127.0.0.1:27017 PUBLIC_APP_URL=http://127.0.0.1:8788 \
//     ENVIRONMENT=development node worker/netlify/local-server.mjs

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
process.chdir(projectRoot);

const host = process.env.LOCAL_HOST?.trim() || "127.0.0.1";
const port = Number(process.env.PORT ?? 8788);

const env = await createNetlifyEnv();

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
    const response = await worker.fetch(request, env);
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
          message: "Netlify-style server failed to handle the request.",
        },
      }),
    );
  }
});

server.listen(port, host, () => {
  console.log(
    [
      "Doodlebook Netlify-style server (MongoDB) is ready.",
      `Listening: ${host}:${port}`,
      `App:       ${process.env.PUBLIC_APP_URL ?? "(PUBLIC_APP_URL not set)"}`,
    ].join("\n"),
  );
});
