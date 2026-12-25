import type { ApiFailure, ApiSuccess } from "@doodlebook/data-model";
import { readRequestBodyBytes } from "./body.ts";

const MAX_JSON_BODY_BYTES = 64 * 1024;

export const jsonResponse = <T>(
  body: ApiSuccess<T> | ApiFailure,
  init: ResponseInit = {},
): Response =>
  new Response(JSON.stringify(body), {
    ...init,
    headers: {
      "content-type": "application/json; charset=utf-8",
      ...init.headers,
    },
  });

export const success = <T>(data: T, init: ResponseInit = {}): Response =>
  jsonResponse({ ok: true, data }, init);

export const failure = (
  status: number,
  code: string,
  message: string,
  details?: unknown,
  init: ResponseInit = {},
): Response =>
  jsonResponse(
    {
      ok: false,
      error: {
        code,
        message,
        ...(details === undefined ? {} : { details }),
      },
    },
    { ...init, status },
  );

export const methodNotAllowed = (allowed: string[]): Response =>
  failure(
    405,
    "METHOD_NOT_ALLOWED",
    "Method not allowed for this endpoint.",
    { allowed },
    { headers: { allow: allowed.join(", ") } },
  );

export const withHeaders = (
  response: Response,
  headers: HeadersInit,
): Response => {
  const nextHeaders = new Headers(response.headers);
  const addedHeaders = new Headers(headers);
  addedHeaders.forEach((value, key) => nextHeaders.set(key, value));
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: nextHeaders,
  });
};

export const parseJsonBody = async (
  request: Request,
): Promise<unknown | Response> => {
  try {
    const bytes = await readRequestBodyBytes(request, MAX_JSON_BODY_BYTES);
    if (bytes === "too-large") {
      return failure(
        413,
        "PAYLOAD_TOO_LARGE",
        "The JSON request body is too large.",
      );
    }
    return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
  } catch {
    return failure(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
};
