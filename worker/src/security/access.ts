import type { AdminIdentity, Env } from "../types.ts";

interface JwtHeader {
  alg: string;
  kid?: string;
  typ?: string;
}

interface JwtPayload {
  aud: string | string[];
  exp: number;
  nbf?: number;
  email?: string;
  sub?: string;
}

interface JwksResponse {
  keys: JsonWebKey[];
}

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const jwksCache = new Map<string, { expiresAt: number; value: JwksResponse }>();

const fromBase64Url = (value: string): Uint8Array => {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  const binary = atob(padded);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const decodeJwtPart = <T>(value: string): T =>
  JSON.parse(decoder.decode(fromBase64Url(value))) as T;

const teamBaseUrl = (teamDomain: string): string => {
  const trimmed = teamDomain.replace(/\/$/u, "");
  return /^https?:\/\//u.test(trimmed) ? trimmed : `https://${trimmed}`;
};

const allowedAdmins = (env: Env): Set<string> =>
  new Set(
    (env.ADMIN_ALLOWED_EMAILS ?? "")
      .split(",")
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean),
  );

const verifyAccessJwt = async (
  token: string,
  env: Env,
  fetchImpl: typeof fetch,
): Promise<AdminIdentity | null> => {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) {
    return null;
  }

  const [headerValue, payloadValue, signatureValue] = token.split(".", 3);
  if (!headerValue || !payloadValue || !signatureValue) {
    return null;
  }

  let header: JwtHeader;
  let payload: JwtPayload;

  try {
    header = decodeJwtPart<JwtHeader>(headerValue);
    payload = decodeJwtPart<JwtPayload>(payloadValue);
  } catch {
    return null;
  }

  if (header.alg !== "RS256") {
    return null;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const audiences = Array.isArray(payload.aud) ? payload.aud : [payload.aud];

  if (
    !audiences.includes(env.ACCESS_AUD) ||
    payload.exp <= nowSeconds ||
    (payload.nbf !== undefined && payload.nbf > nowSeconds + 30)
  ) {
    return null;
  }

  const certificatesUrl = `${teamBaseUrl(env.ACCESS_TEAM_DOMAIN)}/cdn-cgi/access/certs`;
  const cached = jwksCache.get(certificatesUrl);
  let jwks: JwksResponse;

  if (cached && cached.expiresAt > Date.now()) {
    jwks = cached.value;
  } else {
    try {
      const response = await fetchImpl(certificatesUrl);
      if (!response.ok) {
        return null;
      }
      jwks = (await response.json()) as JwksResponse;
      jwksCache.set(certificatesUrl, {
        value: jwks,
        expiresAt: Date.now() + 5 * 60 * 1000,
      });
    } catch {
      return null;
    }
  }

  const jwk =
    jwks.keys.find(
      (key) => (key as JsonWebKey & { kid?: string }).kid === header.kid,
    ) ?? jwks.keys[0];

  if (!jwk) {
    return null;
  }

  try {
    const key = await crypto.subtle.importKey(
      "jwk",
      jwk,
      {
        name: "RSASSA-PKCS1-v1_5",
        hash: "SHA-256",
      },
      false,
      ["verify"],
    );
    const valid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      key,
      fromBase64Url(signatureValue) as BufferSource,
      encoder.encode(`${headerValue}.${payloadValue}`) as BufferSource,
    );

    if (!valid) {
      return null;
    }
  } catch {
    return null;
  }

  const email = (payload.email ?? payload.sub)?.trim().toLowerCase();
  if (!email) {
    return null;
  }

  const allowList = allowedAdmins(env);
  if (allowList.size > 0 && !allowList.has(email)) {
    return null;
  }

  return { email };
};

export const authenticateAdmin = async (
  request: Request,
  env: Env,
  fetchImpl: typeof fetch = fetch,
): Promise<AdminIdentity | null> => {
  if (env.ENVIRONMENT !== "production" && env.ALLOW_DEV_ADMIN === "true") {
    return {
      email:
        request.headers.get("x-dev-admin-email")?.trim().toLowerCase() ||
        "admin@local.test",
    };
  }

  const token = request.headers.get("cf-access-jwt-assertion");
  return token ? verifyAccessJwt(token, env, fetchImpl) : null;
};
