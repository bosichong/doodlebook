const encoder = new TextEncoder();
const decoder = new TextDecoder();
const EMAIL_ADDITIONAL_DATA = encoder.encode("doodlebook-email-v1");

export const bytesToBase64 = (bytes: Uint8Array): string => {
  let binary = "";
  const chunkSize = 0x8000;

  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    const chunk = bytes.subarray(offset, offset + chunkSize);
    binary += String.fromCharCode(...chunk);
  }

  return btoa(binary);
};

export const base64ToBytes = (value: string): Uint8Array => {
  const binary = atob(value);
  return Uint8Array.from(binary, (character) => character.charCodeAt(0));
};

const toBase64Url = (bytes: Uint8Array): string =>
  bytesToBase64(bytes)
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");

const fromBase64Url = (value: string): Uint8Array => {
  const normalized = value.replaceAll("-", "+").replaceAll("_", "/");
  const padded = normalized.padEnd(
    normalized.length + ((4 - (normalized.length % 4)) % 4),
    "=",
  );
  return base64ToBytes(padded);
};

const importEncryptionKey = async (secret: string): Promise<CryptoKey> => {
  let keyBytes: Uint8Array;

  try {
    const decoded = base64ToBytes(secret);
    keyBytes =
      decoded.byteLength === 32
        ? decoded
        : new Uint8Array(
            await crypto.subtle.digest(
              "SHA-256",
              encoder.encode(secret) as BufferSource,
            ),
          );
  } catch {
    keyBytes = new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        encoder.encode(secret) as BufferSource,
      ),
    );
  }

  return crypto.subtle.importKey(
    "raw",
    keyBytes as BufferSource,
    { name: "AES-GCM" },
    false,
    ["encrypt", "decrypt"],
  );
};

export const encryptEmail = async (
  email: string,
  secret: string,
): Promise<string> => {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await importEncryptionKey(secret);
  const encrypted = await crypto.subtle.encrypt(
    {
      name: "AES-GCM",
      iv,
      additionalData: EMAIL_ADDITIONAL_DATA,
    },
    key,
    encoder.encode(email) as BufferSource,
  );
  return `v1.${toBase64Url(iv)}.${toBase64Url(new Uint8Array(encrypted))}`;
};

const MD5_SHIFTS = [
  7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5,
  9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11,
  16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15,
  21,
];
const MD5_K = Array.from(
  { length: 64 },
  (_, index) => Math.floor(Math.abs(Math.sin(index + 1)) * 0x100000000) >>> 0,
);

const rotateLeft = (value: number, bits: number): number =>
  ((value << bits) | (value >>> (32 - bits))) >>> 0;

/** Small pure-JS MD5 implementation for Gravatar-compatible email hashes. */
export const md5Hex = (input: string): string => {
  const data = encoder.encode(input);
  const bitLength = data.length * 8;
  const paddedLength = (((data.length + 8) >> 6) + 1) << 6;
  const buffer = new Uint8Array(paddedLength);
  buffer.set(data);
  buffer[data.length] = 0x80;
  const view = new DataView(buffer.buffer);
  view.setUint32(paddedLength - 8, bitLength >>> 0, true);
  view.setUint32(paddedLength - 4, Math.floor(bitLength / 0x100000000), true);

  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;

  for (let offset = 0; offset < paddedLength; offset += 64) {
    const words = new Uint32Array(16);
    for (let index = 0; index < 16; index += 1) {
      words[index] = view.getUint32(offset + index * 4, true);
    }

    let a = a0;
    let b = b0;
    let c = c0;
    let d = d0;

    for (let index = 0; index < 64; index += 1) {
      let f: number;
      let g: number;
      if (index < 16) {
        f = (b & c) | (~b & d);
        g = index;
      } else if (index < 32) {
        f = (d & b) | (~d & c);
        g = (5 * index + 1) % 16;
      } else if (index < 48) {
        f = b ^ c ^ d;
        g = (3 * index + 5) % 16;
      } else {
        f = c ^ (b | ~d);
        g = (7 * index) % 16;
      }
      const sum = (f + a + (MD5_K[index] ?? 0) + (words[g] ?? 0)) >>> 0;
      a = d;
      d = c;
      c = b;
      b = (b + rotateLeft(sum, MD5_SHIFTS[index] ?? 0)) >>> 0;
    }

    a0 = (a0 + a) >>> 0;
    b0 = (b0 + b) >>> 0;
    c0 = (c0 + c) >>> 0;
    d0 = (d0 + d) >>> 0;
  }

  const toHex = (value: number): string =>
    [0, 8, 16, 24]
      .map((shift) => ((value >>> shift) & 0xff).toString(16).padStart(2, "0"))
      .join("");
  return `${toHex(a0)}${toHex(b0)}${toHex(c0)}${toHex(d0)}`;
};

export const decryptEmail = async (
  payload: string,
  secret: string,
): Promise<string> => {
  const [version, ivValue, encryptedValue] = payload.split(".", 3);

  if (version !== "v1" || !ivValue || !encryptedValue) {
    throw new Error("Unsupported encrypted email format.");
  }

  const key = await importEncryptionKey(secret);
  const decrypted = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64Url(ivValue) as BufferSource,
      additionalData: EMAIL_ADDITIONAL_DATA,
    },
    key,
    fromBase64Url(encryptedValue) as BufferSource,
  );
  return decoder.decode(decrypted);
};

const getHmacKey = async (env: Env): Promise<CryptoKey> => {
  const material =
    env.EMAIL_ENCRYPTION_KEY ??
    (env.ENVIRONMENT === "production"
      ? undefined
      : "doodlebook-dev-cookie-secret");
  if (!material) {
    throw new Error("EMAIL_ENCRYPTION_KEY is required in production.");
  }
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(material) as BufferSource,
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );
};

const visitorDigest = async (request: Request): Promise<string> => {
  const ip = request.headers.get("cf-connecting-ip") ?? "local";
  const userAgent = request.headers.get("user-agent") ?? "unknown";
  const digest = await crypto.subtle.digest(
    "SHA-256",
    encoder.encode(`${ip}\n${userAgent}`) as BufferSource,
  );
  return toBase64Url(new Uint8Array(digest));
};

export const getClientIp = (request: Request): string => {
  const forwarded = request.headers
    .get("x-forwarded-for")
    ?.split(",", 1)[0]
    ?.trim();
  return (
    request.headers.get("cf-connecting-ip")?.trim() || forwarded || "local"
  );
};

export const getUserAgent = (request: Request): string =>
  request.headers.get("user-agent")?.trim().slice(0, 400) || "unknown";

export const hashRequestIp = async (
  request: Request,
  env: Env,
): Promise<string> => {
  const ip = getClientIp(request);
  const key = await getHmacKey(env);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(ip) as BufferSource,
  );
  return toBase64Url(new Uint8Array(signature));
};

export const hashRateLimitIdentifier = async (
  scope: string,
  value: string,
  env: Env,
): Promise<string> => {
  const key = await getHmacKey(env);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${scope}\n${value}`) as BufferSource,
  );
  return toBase64Url(new Uint8Array(signature));
};

export const readCookie = (request: Request, name: string): string | null => {
  const cookies = request.headers.get("cookie");

  if (!cookies) {
    return null;
  }

  for (const entry of cookies.split(";")) {
    const [key, ...parts] = entry.trim().split("=");
    if (key === name) {
      return parts.join("=");
    }
  }

  return null;
};

export const getCooldownStatus = async (
  request: Request,
  env: Env,
  cooldownMs: number,
  now = Date.now(),
): Promise<{ allowed: true } | { allowed: false; retryAfterMs: number }> => {
  if (cooldownMs <= 0) {
    return { allowed: true };
  }

  const token = readCookie(request, "doodlebook_submission");
  if (!token) {
    return { allowed: true };
  }

  const [issuedAtValue, signature] = token.split(".", 2);
  const issuedAt = Number(issuedAtValue);

  if (!Number.isFinite(issuedAt) || !signature) {
    return { allowed: true };
  }

  const digest = await visitorDigest(request);
  const key = await getHmacKey(env);
  const valid = await crypto.subtle.verify(
    "HMAC",
    key,
    fromBase64Url(signature) as BufferSource,
    encoder.encode(`${issuedAt}.${digest}`) as BufferSource,
  );

  if (!valid) {
    return { allowed: true };
  }

  const elapsed = Math.max(0, now - issuedAt);
  return elapsed >= cooldownMs
    ? { allowed: true }
    : { allowed: false, retryAfterMs: cooldownMs - elapsed };
};

export const createCooldownCookie = async (
  request: Request,
  env: Env,
  now = Date.now(),
): Promise<string> => {
  const digest = await visitorDigest(request);
  const key = await getHmacKey(env);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(`${now}.${digest}`) as BufferSource,
  );
  const maxAge = 60 * 60 * 24;
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `doodlebook_submission=${now}.${toBase64Url(new Uint8Array(signature))}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax${secure}`;
};
