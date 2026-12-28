import { describe, expect, it } from "vitest";
import {
  MAX_RECORDING_TIME_MS,
  validateRecording,
} from "../../packages/data-model/src";
import { getAdminLoginDestination } from "../../apps/web/src/features/admin-login";
import {
  createCooldownCookie,
  decryptEmail,
  encryptEmail,
  getCooldownStatus,
  md5Hex,
  readCookie,
} from "../../worker/src/security/crypto";
import { authenticateAdmin } from "../../worker/src/security/access";
import type { Env } from "../../worker/src/types";
import {
  applySecurityHeaders,
  getAllowedEmbedOrigins,
  isTrustedAdminOrigin,
  normalizeEmbedAllowedOrigins,
} from "../../worker/src/http/security";
import { verifyTurnstile } from "../../worker/src/security/turnstile";
import { getStartOfDayTimestamp } from "../../worker/src/services/works";
import {
  inspectPng,
  inspectThumbnail,
  inspectWebp,
} from "../../worker/src/validators/image";
import {
  createPngBytes,
  createRecording,
  createTestWorkerContext,
  createWebpBytes,
} from "../helpers/worker-env";

const toBase64Url = (value: Uint8Array): string =>
  btoa(String.fromCharCode(...value))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/u, "");

describe("Worker security primitives", () => {
  it("allows public iframe embedding and a cross-origin loader script", () => {
    const { env } = createTestWorkerContext({
      EMBED_ALLOWED_ORIGINS: "*",
    });
    const request = new Request("https://draw.example/embed.js");
    const response = applySecurityHeaders(
      new Response("console.log('embed');", {
        headers: { "content-type": "text/javascript" },
      }),
      env,
      request,
    );

    expect(getAllowedEmbedOrigins(env, request)).toEqual(["*"]);
    expect(response.headers.get("cross-origin-resource-policy")).toBe(
      "cross-origin",
    );
  });

  it("normalizes and validates embed origin allowlists", () => {
    expect(normalizeEmbedAllowedOrigins("")).toBe("");
    expect(normalizeEmbedAllowedOrigins("*")).toBe("*");
    expect(
      normalizeEmbedAllowedOrigins(
        "https://app.example/path, https://app.example, https://*.docs.example",
      ),
    ).toBe("https://app.example,https://*.docs.example");
    expect(normalizeEmbedAllowedOrigins("ftp://app.example")).toBeNull();
    expect(
      normalizeEmbedAllowedOrigins("https://user:pass@app.example"),
    ).toBeNull();
    expect(normalizeEmbedAllowedOrigins("* , https://app.example")).toBeNull();
  });

  it("uses the configured embed allowlist for frame-ancestors", () => {
    const { env } = createTestWorkerContext({
      EMBED_ALLOWED_ORIGINS: "*",
    });
    const response = applySecurityHeaders(
      new Response("<!doctype html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
      env,
      new Request("https://draw.example/embed?mode=full"),
      {
        embedAllowedOrigins: "https://app.example,https://*.docs.example",
      },
    );

    expect(response.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://draw.example https://app.example https://*.docs.example",
    );

    // 嵌入页里点进作品详情 /works/:id 也要允许被宿主 iframe 承载，否则会报 refused to connect。
    const workResponse = applySecurityHeaders(
      new Response("<!doctype html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
      env,
      new Request("https://draw.example/works/abc"),
      {
        embedAllowedOrigins: "https://app.example,https://*.docs.example",
      },
    );
    expect(workResponse.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://draw.example https://app.example https://*.docs.example",
    );
  });

  it("adds HSTS on HTTPS responses and checks admin request origins", () => {
    const { env } = createTestWorkerContext();
    const response = applySecurityHeaders(
      new Response("<!doctype html>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      }),
      env,
      new Request("https://draw.example/"),
    );
    expect(response.headers.get("strict-transport-security")).toBe(
      "max-age=31536000; includeSubDomains",
    );
    expect(
      isTrustedAdminOrigin(
        new Request("https://draw.example/api/admin/login", {
          headers: { origin: "https://draw.example" },
        }),
      ),
    ).toBe(true);
    expect(
      isTrustedAdminOrigin(
        new Request("https://draw.example/api/admin/login", {
          headers: { origin: "https://evil.draw.example" },
        }),
      ),
    ).toBe(false);
    // Behind a TLS-terminating proxy the request URL keeps the internal
    // scheme/host; the PUBLIC_APP_URL origin is still trusted.
    expect(
      isTrustedAdminOrigin(
        new Request("http://intranet.example/api/admin/login", {
          headers: { origin: "https://public.example" },
        }),
        { PUBLIC_APP_URL: "https://public.example" } as Env,
      ),
    ).toBe(true);
    expect(
      isTrustedAdminOrigin(
        new Request("http://intranet.example/api/admin/login", {
          headers: { origin: "https://evil.example" },
        }),
        { PUBLIC_APP_URL: "https://public.example" } as Env,
      ),
    ).toBe(false);
  });

  it("encrypts and decrypts email with AES-GCM", async () => {
    const secret = "test-encryption-secret";
    const encrypted = await encryptEmail("person@example.com", secret);
    expect(encrypted).toMatch(/^v1\./u);
    expect(encrypted).not.toContain("person@example.com");
    await expect(decryptEmail(encrypted, secret)).resolves.toBe(
      "person@example.com",
    );
    await expect(decryptEmail(encrypted, "wrong-secret")).rejects.toThrow();
  });

  it("computes Gravatar-compatible MD5 email hashes", () => {
    expect(md5Hex("")).toBe("d41d8cd98f00b204e9800998ecf8427e");
    expect(md5Hex("test@example.com")).toBe("55502f40dc8b7c769880b10874abc9d0");
    expect(md5Hex("你好@example.com")).toMatch(/^[0-9a-f]{32}$/u);
  });

  it("enforces signed per-visitor submission cooldown", async () => {
    const { env } = createTestWorkerContext();
    const now = 1_700_000_000_000;
    const request = new Request("https://draw.example/api/works", {
      headers: {
        "cf-connecting-ip": "203.0.113.5",
        "user-agent": "Test browser",
      },
    });
    const cookie = await createCooldownCookie(request, env, now);
    const cookieValue = cookie.split(";", 1)[0] ?? "";

    const withCookie = new Request("https://draw.example/api/works", {
      headers: {
        "cf-connecting-ip": "203.0.113.5",
        "user-agent": "Test browser",
        cookie: cookieValue,
      },
    });
    expect(readCookie(withCookie, "doodlebook_submission")).toBeTruthy();
    await expect(
      getCooldownStatus(withCookie, env, 30_000, now + 1_000),
    ).resolves.toEqual({
      allowed: false,
      retryAfterMs: 29_000,
    });
    await expect(
      getCooldownStatus(withCookie, env, 30_000, now + 31_000),
    ).resolves.toEqual({ allowed: true });
  });

  it("verifies Turnstile on the server", async () => {
    const { env } = createTestWorkerContext({
      TURNSTILE_SECRET_KEY: "secret",
    });
    const request = new Request("https://draw.example/api/works", {
      headers: { "cf-connecting-ip": "203.0.113.5" },
    });
    await expect(
      verifyTurnstile("token", request, env, async () =>
        Response.json({ success: true }),
      ),
    ).resolves.toEqual({ valid: true });
    await expect(
      verifyTurnstile("bad", request, env, async () =>
        Response.json({
          success: false,
          "error-codes": ["invalid-input-response"],
        }),
      ),
    ).resolves.toEqual({
      valid: false,
      errors: ["invalid-input-response"],
    });
  });

  it("validates a signed Cloudflare Access JWT against JWKS", async () => {
    const keyPair = await crypto.subtle.generateKey(
      {
        name: "RSASSA-PKCS1-v1_5",
        modulusLength: 2048,
        publicExponent: new Uint8Array([1, 0, 1]),
        hash: "SHA-256",
      },
      true,
      ["sign", "verify"],
    );
    const publicJwk = (await crypto.subtle.exportKey(
      "jwk",
      keyPair.publicKey,
    )) as JsonWebKey & { kid?: string };
    publicJwk.kid = "key-1";
    const header = toBase64Url(
      new TextEncoder().encode(
        JSON.stringify({ alg: "RS256", kid: "key-1", typ: "JWT" }),
      ),
    );
    const payload = toBase64Url(
      new TextEncoder().encode(
        JSON.stringify({
          aud: "access-aud",
          email: "admin@example.com",
          exp: Math.floor(Date.now() / 1000) + 300,
        }),
      ),
    );
    const signature = await crypto.subtle.sign(
      "RSASSA-PKCS1-v1_5",
      keyPair.privateKey,
      new TextEncoder().encode(`${header}.${payload}`),
    );
    const token = `${header}.${payload}.${toBase64Url(
      new Uint8Array(signature),
    )}`;
    const { env } = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
      ACCESS_AUD: "access-aud",
      ADMIN_ALLOWED_EMAILS: "admin@example.com",
    });
    const identity = await authenticateAdmin(
      new Request("https://draw.example/api/admin/works", {
        headers: { "cf-access-jwt-assertion": token },
      }),
      env,
      async () => Response.json({ keys: [publicJwk] }),
    );
    expect(identity).toEqual({ email: "admin@example.com" });
  });

  it("accepts a complete drawing recording and rejects broken coordinates", () => {
    const recording = createRecording(2);
    expect(validateRecording(recording).valid).toBe(true);
    const broken = recording.events[0];
    if (broken?.type === "stroke_start") {
      broken.point.x = 2;
    }
    expect(validateRecording(recording).valid).toBe(false);
  });

  it("validates image structure and dimensions beyond the file signature", () => {
    expect(inspectPng(createPngBytes(640, 480))).toEqual({
      width: 640,
      height: 480,
    });
    expect(inspectWebp(createWebpBytes(480, 360))).toEqual({
      width: 480,
      height: 360,
    });
    expect(
      inspectPng(Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10])),
    ).toBeNull();
    expect(
      inspectWebp(
        Uint8Array.from([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]),
      ),
    ).toBeNull();
    // Safari 的 canvas.toBlob("image/webp") 回落 PNG，缩略图两种都收。
    expect(inspectThumbnail(createWebpBytes(480, 360))).toEqual({
      dimensions: { width: 480, height: 360 },
      contentType: "image/webp",
    });
    expect(inspectThumbnail(createPngBytes(480, 360))).toEqual({
      dimensions: { width: 480, height: 360 },
      contentType: "image/png",
    });
    expect(inspectThumbnail(Uint8Array.from([1, 2, 3]))).toBeNull();
  });

  it("bounds recording timing and prevents point times exceeding events", () => {
    const tooLong = createRecording(1);
    tooLong.duration = MAX_RECORDING_TIME_MS + 1;
    expect(validateRecording(tooLong).valid).toBe(false);

    const badPointTime = createRecording(1);
    const firstEvent = badPointTime.events[0];
    if (firstEvent?.type === "stroke_start") {
      firstEvent.point.time = firstEvent.time + 1;
    }
    expect(validateRecording(badPointTime).valid).toBe(false);
  });

  it("keeps post-login redirects on the current origin", () => {
    expect(
      getAdminLoginDestination("/embed?mode=full", "https://draw.example"),
    ).toBe("/embed?mode=full");
    expect(
      getAdminLoginDestination("/\\evil.example", "https://draw.example"),
    ).toBe("/admin");
    expect(
      getAdminLoginDestination("//evil.example", "https://draw.example"),
    ).toBe("/admin");
  });

  it("calculates admin day boundaries in the configured timezone", () => {
    const now = Date.UTC(2026, 11, 26, 0, 30);
    expect(getStartOfDayTimestamp(now, 480)).toBe(
      Date.UTC(2026, 11, 25, 16, 0),
    );
    expect(getStartOfDayTimestamp(now, 0)).toBe(Date.UTC(2026, 11, 26, 0, 0));
  });
});
