import type { Env } from "../types.ts";

interface TurnstileResponse {
  success: boolean;
  "error-codes"?: string[];
}

export const verifyTurnstile = async (
  token: string,
  request: Request,
  env: Env,
  fetchImpl: typeof fetch = fetch,
): Promise<{ valid: true } | { valid: false; errors: string[] }> => {
  if (!env.TURNSTILE_SECRET_KEY) {
    return { valid: false, errors: ["missing-secret"] };
  }

  const body = new URLSearchParams({
    secret: env.TURNSTILE_SECRET_KEY,
    response: token,
  });
  const remoteIp = request.headers.get("cf-connecting-ip");
  if (remoteIp) {
    body.set("remoteip", remoteIp);
  }

  try {
    const response = await fetchImpl(
      env.TURNSTILE_VERIFY_URL ??
        "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        headers: {
          "content-type": "application/x-www-form-urlencoded",
        },
        body,
      },
    );

    if (!response.ok) {
      return { valid: false, errors: [`siteverify-http-${response.status}`] };
    }

    const result = (await response.json()) as TurnstileResponse;
    return result.success
      ? { valid: true }
      : {
          valid: false,
          errors: result["error-codes"] ?? ["verification-failed"],
        };
  } catch {
    return { valid: false, errors: ["siteverify-unreachable"] };
  }
};
