import { describe, expect, it } from "vitest";
import { createPngBytes, createWorkFormData } from "../helpers/worker-env";

// End-to-end check of the Netlify + MongoDB deployment path. It talks HTTP to a
// running server backed by MongoDB, e.g.:
//   MONGO_URI=mongodb://127.0.0.1:27017 PUBLIC_APP_URL=http://127.0.0.1:8788 \
//     ENVIRONMENT=development PORT=8788 node worker/netlify/local-server.mjs
//   NETLIFY_SMOKE_BASE=http://127.0.0.1:8788 ./node_modules/.bin/vitest run tests/integration/netlify-mongo.test.ts
const BASE = process.env.NETLIFY_SMOKE_BASE;

describe.skipIf(!BASE)("Netlify + MongoDB deployment (HTTP)", () => {
  const base = BASE ?? "";
  let cookie = "";

  const req = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers ?? {});
    if (cookie) {
      headers.set("cookie", cookie);
    }
    return fetch(`${base}${path}`, { ...init, headers });
  };

  const adminReq = async (path: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers ?? {});
    headers.set("cookie", cookie);
    if (init.method && init.method !== "GET") {
      headers.set("origin", base);
    }
    return fetch(`${base}${path}`, { ...init, headers });
  };

  const json = async <T>(response: Response): Promise<T> => {
    const body = (await response.json()) as { ok: boolean; data: T };
    expect(body.ok).toBe(true);
    return body.data;
  };

  it("serves the whole visitor + admin flow on MongoDB", async () => {
    // health + config
    const health = await req("/api/health");
    expect(health.status).toBe(200);
    const healthBody = (await health.json()) as {
      data: { checks: { database: string; storage: string } };
    };
    expect(healthBody.data.checks.database).toBe("ok");
    expect(healthBody.data.checks.storage).toBe("ok");
    expect((await req("/api/config")).status).toBe(200);

    // publish
    const publishResponse = await req("/api/works", {
      method: "POST",
      body: createWorkFormData({
        nickname: "MongoTester",
        email: "mongo@example.com",
        website: "example.com",
        title: "Mongo doodle",
        description: "stored in atlas",
      }),
    });
    expect(publishResponse.status).toBe(201);
    const published = await json<{
      work: {
        id: string;
        nickname: string;
        website: string;
        avatarHash: string;
      };
    }>(publishResponse);
    const workId = published.work.id;
    expect(published.work.nickname).toBe("MongoTester");
    expect(published.work.website).toBe("https://example.com/");
    expect(published.work.avatarHash).toBeTruthy();

    // list + detail
    const list = await json<{
      items: Array<{ id: string; likeCount: number }>;
    }>(await req("/api/works"));
    expect(list.items.map((item) => item.id)).toContain(workId);

    const detail = await json<{ liked: boolean; likeCount: number }>(
      await req(`/api/works/${workId}`),
    );
    expect(detail.liked).toBe(false);
    expect(detail.likeCount).toBe(0);

    // likes: the same address only counts once
    const firstLike = await json<{ likeCount: number }>(
      await req(`/api/works/${workId}/likes`, { method: "POST" }),
    );
    expect(firstLike.likeCount).toBe(1);
    const secondLike = await json<{ likeCount: number }>(
      await req(`/api/works/${workId}/likes`, { method: "POST" }),
    );
    expect(secondLike.likeCount).toBe(1);
    expect(
      (await json<{ liked: boolean }>(await req(`/api/works/${workId}`))).liked,
    ).toBe(true);

    // media comes back from GridFS byte-for-byte, with a working ETag
    const original = await req(`/media/${workId}/original.png`);
    expect(original.status).toBe(200);
    expect(original.headers.get("content-type")).toBe("image/png");
    const originalBytes = new Uint8Array(await original.arrayBuffer());
    const pngBytes = createPngBytes(640, 480);
    expect(originalBytes.byteLength).toBe(pngBytes.byteLength);
    expect(Array.from(originalBytes.slice(0, 8))).toEqual(
      Array.from(pngBytes.slice(0, 8)),
    );
    const etag = original.headers.get("etag");
    expect(etag).toBeTruthy();
    expect(
      (
        await req(`/media/${workId}/original.png`, {
          headers: { "if-none-match": etag ?? "" },
        })
      ).status,
    ).toBe(304);
    const thumbnail = await req(`/media/${workId}/thumbnail.webp`);
    expect(thumbnail.status).toBe(200);
    expect(thumbnail.headers.get("content-type")).toBe("image/webp");

    // recording
    const recording = await json<{ events: unknown[] }>(
      await req(`/api/works/${workId}/recording`),
    );
    expect(recording.events.length).toBeGreaterThan(0);

    // work page injects metadata from the bundled dist shell
    const page = await req(`/works/${workId}`);
    expect(page.status).toBe(200);
    const pageHtml = await page.text();
    expect(pageHtml).toContain("MongoTester");
    expect(pageHtml).toContain("og:image");

    // admin login stores the session in MongoDB
    const login = await fetch(`${base}/api/admin/login`, {
      method: "POST",
      headers: { "content-type": "application/json", origin: base },
      body: JSON.stringify({ username: "admin", password: "admin" }),
    });
    expect(login.status).toBe(200);
    const setCookies =
      typeof login.headers.getSetCookie === "function"
        ? login.headers.getSetCookie()
        : [login.headers.get("set-cookie") ?? ""];
    cookie = setCookies.map((value) => value.split(";")[0]).join("; ");
    expect(cookie).toContain("doodlebook_admin_session");

    // admin dashboard data
    const stats = await json<{ total: number; today: number }>(
      await adminReq("/api/admin/stats"),
    );
    expect(stats.total).toBeGreaterThanOrEqual(1);

    const adminList = await json<{
      items: Array<{ id: string; hasEmail: boolean }>;
    }>(await adminReq(`/api/admin/works?status=published&q=MongoTester`));
    expect(adminList.items.some((item) => item.id === workId)).toBe(true);

    const email = await json<{ email: string }>(
      await adminReq(`/api/admin/works/${workId}/email`),
    );
    expect(email.email).toBe("mongo@example.com");

    // settings round-trip (PATCH accepts partial updates)
    const patch = await adminReq("/api/admin/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        standaloneSiteEnabled: true,
        galleryPageSize: 12,
        accentColor: "#123456",
      }),
    });
    expect(patch.status).toBe(200);
    const savedSettings = await json<{
      galleryPageSize: number;
      standaloneSiteEnabled: boolean;
    }>(patch);
    expect(savedSettings.galleryPageSize).toBe(12);
    expect(savedSettings.standaloneSiteEnabled).toBe(true);
    const configAfter = await json<{ accentColor: string }>(
      await req("/api/config"),
    );
    expect(configAfter.accentColor).toBe("#123456");
    expect((await req("/")).status).toBe(200);

    // hide -> hidden from public -> restore
    const hide = await adminReq(`/api/admin/works/${workId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "hidden" }),
    });
    expect(hide.status).toBe(200);
    expect((await req(`/media/${workId}/original.png`)).status).toBe(404);
    const restore = await adminReq(`/api/admin/works/${workId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "published" }),
    });
    expect(restore.status).toBe(200);
    expect((await req(`/media/${workId}/original.png`)).status).toBe(200);

    // audit logs: list, filter, text search, CSV export
    const logs = await json<{
      items: Array<{ operation: string; details: { ip?: string } | null }>;
    }>(await adminReq("/api/admin/logs?operation=submit_work"));
    expect(logs.items.length).toBeGreaterThanOrEqual(1);
    expect(logs.items[0]?.operation).toBe("submit_work");
    expect(logs.items[0]?.details?.ip).toBeTruthy();
    const searched = await json<{ items: unknown[] }>(
      await adminReq("/api/admin/logs?q=MongoTester"),
    );
    expect(searched.items.length).toBeGreaterThanOrEqual(1);
    const csv = await adminReq("/api/admin/logs/export?operation=submit_work");
    expect(csv.status).toBe(200);
    expect(await csv.text()).toContain("submit_work");

    // backup export -> delete (GridFS cleanup) -> import round-trip
    const exportResponse = await adminReq("/api/admin/backup/export");
    expect(exportResponse.status).toBe(200);
    const backupText = await exportResponse.text();
    const backup = JSON.parse(backupText) as {
      works: unknown[];
      objects: Record<string, string>;
    };
    expect(backup.works.length).toBeGreaterThanOrEqual(1);
    expect(Object.keys(backup.objects).length).toBeGreaterThanOrEqual(3);

    const deleted = await adminReq(`/api/admin/works/${workId}`, {
      method: "DELETE",
    });
    expect(deleted.status).toBe(200);
    expect((await req(`/api/works/${workId}`)).status).toBe(404);

    const importResponse = await adminReq("/api/admin/backup/import", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: backupText,
    });
    expect(importResponse.status).toBe(200);
    expect((await req(`/api/works/${workId}`)).status).toBe(200);
    expect(
      (await json<{ likeCount: number }>(await req(`/api/works/${workId}`)))
        .likeCount,
    ).toBe(1);
    expect((await req(`/media/${workId}/original.png`)).status).toBe(200);

    // validation errors stay structured
    expect(
      (await req("/api/works", { method: "POST", body: new FormData() }))
        .status,
    ).toBe(400);
    expect((await req("/api/nope")).status).toBe(404);
  }, 60_000);
});
