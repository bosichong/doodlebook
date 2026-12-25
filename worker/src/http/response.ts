import type { ApiFailure, ApiSuccess } from "@doodlebook/data-model";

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
    return await request.json();
  } catch {
    return failure(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
};
