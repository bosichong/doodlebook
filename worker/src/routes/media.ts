import { failure, methodNotAllowed } from "../http/response.ts";
import { getWorkById } from "../services/works.ts";
import { isUuid } from "./public.ts";
import type { Env } from "../types.ts";

const MEDIA_PATTERN =
  /^\/media\/([^/]+)\/(original\.png|thumbnail\.webp|share-card\.png)$/u;

export const handleMedia = async (
  request: Request,
  env: Env,
): Promise<Response | null> => {
  const match = MEDIA_PATTERN.exec(new URL(request.url).pathname);

  if (!match) {
    return null;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    return methodNotAllowed(["GET", "HEAD"]);
  }

  const id = match[1] ?? "";
  const kind = match[2] ?? "";
  if (!isUuid(id)) {
    return failure(404, "WORK_NOT_FOUND", "Work not found.");
  }

  const work = await getWorkById(env, id);
  if (!work || work.status === "deleted") {
    return failure(404, "WORK_NOT_FOUND", "Work not found.");
  }

  const key =
    kind === "original.png"
      ? work.image_key
      : kind === "thumbnail.webp"
        ? work.thumbnail_key
        : work.share_key;
  const object = await env.BUCKET.get(key);

  if (!object) {
    return failure(404, "MEDIA_NOT_FOUND", "Media file not found.");
  }

  const etag = object.httpEtag ?? object.etag;
  if (etag && request.headers.get("if-none-match") === etag) {
    return new Response(null, {
      status: 304,
      headers: {
        etag,
        "cache-control":
          object.httpMetadata?.cacheControl ??
          "public, max-age=2592000, immutable",
      },
    });
  }

  const headers = new Headers();
  headers.set(
    "content-type",
    object.httpMetadata?.contentType ??
      (kind.endsWith(".webp") ? "image/webp" : "image/png"),
  );
  headers.set(
    "cache-control",
    object.httpMetadata?.cacheControl ?? "public, max-age=2592000, immutable",
  );
  if (etag) {
    headers.set("etag", etag);
  }
  if (object.size !== undefined) {
    headers.set("content-length", String(object.size));
  }

  return new Response(request.method === "HEAD" ? null : object.body, {
    status: 200,
    headers,
  });
};
