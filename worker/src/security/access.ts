import type { AdminIdentity, Env } from "../types.ts";
import { readCookie } from "./crypto.ts";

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
export const ADMIN_SESSION_COOKIE = "doodlebook_admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

interface AdminSessionRow {
  email: string;
  credential_version: string;
  expires_at: number;
}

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

const sha256 = async (value: string): Promise<Uint8Array> =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

const hashSessionToken = async (token: string): Promise<string> => {
  const digest = await sha256(token);
  let binary = "";
  for (const byte of digest) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
};

const adminCredentialVersion = async (env: Env): Promise<string> =>
  hashSessionToken(
    `admin-credentials\n${(env.ADMIN_USERNAME ?? "").trim().toLowerCase()}\n${env.ADMIN_PASSWORD ?? ""}`,
  );

const equalDigests = (left: Uint8Array, right: Uint8Array): boolean => {
  let difference = left.length ^ right.length;
  const length = Math.max(left.length, right.length);
  for (let index = 0; index < length; index += 1) {
    difference |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return difference === 0;
};

export const adminPasswordConfigured = (env: Env): boolean =>
  Boolean(env.ADMIN_USERNAME?.trim() && env.ADMIN_PASSWORD);

export const verifyAdminCredentials = async (
  username: string,
  password: string,
  env: Env,
): Promise<boolean> => {
  if (!adminPasswordConfigured(env)) {
    return false;
  }

  const normalizedUsername = username.trim().toLowerCase();
  const [actualUsername, expectedUsername, actualPassword, expectedPassword] =
    await Promise.all([
      sha256(normalizedUsername),
      sha256((env.ADMIN_USERNAME ?? "").trim().toLowerCase()),
      sha256(password),
      sha256(env.ADMIN_PASSWORD ?? ""),
    ]);
  return (
    equalDigests(actualUsername, expectedUsername) &&
    equalDigests(actualPassword, expectedPassword)
  );
};

export const createAdminSession = async (
  env: Env,
  username: string,
): Promise<{ token: string; expiresAt: number }> => {
  const tokenBytes = crypto.getRandomValues(new Uint8Array(32));
  let binary = "";
  for (const byte of tokenBytes) {
    binary += String.fromCharCode(byte);
  }
  const token = btoa(binary)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");
  const id = await hashSessionToken(token);
  const createdAt = Date.now();
  const expiresAt = createdAt + ADMIN_SESSION_TTL_SECONDS * 1000;

  await env.DB.prepare(`DELETE FROM admin_sessions WHERE expires_at <= ?`)
    .bind(createdAt)
    .run();
  await env.DB.prepare(
    `INSERT INTO admin_sessions (
       id,
       email,
       credential_version,
       created_at,
       expires_at
     ) VALUES (?, ?, ?, ?, ?)`,
  )
    .bind(id, username, await adminCredentialVersion(env), createdAt, expiresAt)
    .run();
  return { token, expiresAt };
};

export const authenticateAdminSession = async (
  request: Request,
  env: Env,
): Promise<AdminIdentity | null> => {
  const token = readCookie(request, ADMIN_SESSION_COOKIE);
  if (!token) {
    return null;
  }

  if (!adminPasswordConfigured(env)) {
    return null;
  }
  const row = await env.DB.prepare(
    `SELECT email, credential_version, expires_at
     FROM admin_sessions
     WHERE id = ?`,
  )
    .bind(await hashSessionToken(token))
    .first<AdminSessionRow>();
  if (!row || row.expires_at <= Date.now()) {
    return null;
  }
  if (row.credential_version !== (await adminCredentialVersion(env))) {
    return null;
  }

  return { email: row.email };
};

export const deleteAdminSession = async (
  request: Request,
  env: Env,
): Promise<void> => {
  const token = readCookie(request, ADMIN_SESSION_COOKIE);
  if (!token) {
    return;
  }

  await env.DB.prepare(`DELETE FROM admin_sessions WHERE id = ?`)
    .bind(await hashSessionToken(token))
    .run();
};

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

  const session = await authenticateAdminSession(request, env);
  if (session) {
    return session;
  }

  const token = request.headers.get("cf-access-jwt-assertion");
  return token ? verifyAccessJwt(token, env, fetchImpl) : null;
};
