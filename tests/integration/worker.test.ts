import { describe, expect, it } from "vitest";
import { gzipSync, gunzipSync } from "node:zlib";
import worker from "../../worker/src/index";
import type {
  AdminStats,
  AdminWorkListPayload,
  BackupFile,
  PublicConfig,
  PublicWork,
  PublicWorkView,
  SystemSettings,
  WorkLikeResult,
  WorkListPayload,
} from "../../packages/data-model/src";
import {
  createRecording,
  createTestWorkerContext,
  createWorkFormData,
  createWorkRequest,
  parseSuccess,
} from "../helpers/worker-env";
import { ADMIN_LOGIN_IP_MAX_FAILURES } from "../../worker/src/services/login-rate-limit";
import { MAX_REQUEST_BYTES } from "../../worker/src/validators/work";

describe("Worker API integration", () => {
  it("publishes a work and serves public metadata, media, and recording", async () => {
    const { env, d1, r2 } = createTestWorkerContext();
    const response = await worker.fetch(
      createWorkRequest({
        email: "secret@example.com",
        website: "example.com",
      }),
      env,
    );

    expect(response.status).toBe(201);
    const payload = await parseSuccess<{ work: PublicWork }>(response);
    expect(payload.work.nickname).toBe("Tester");
    expect(payload.work.website).toBe("https://example.com/");
    expect(payload.work.likeCount).toBe(0);
    expect(payload.work.avatarHash).toBe("b7847eb128b50c6e0479a94b88f24d52");
    expect(payload.work.imageUrl).toContain("/media/");
    expect(JSON.stringify(payload)).not.toContain("secret@example.com");

    const row = d1.sqlite
      .prepare("SELECT email_encrypted FROM works WHERE id = ?")
      .get(payload.work.id) as { email_encrypted: string };
    expect(row.email_encrypted).toMatch(/^v1\./u);
    expect(row.email_encrypted).not.toContain("secret@example.com");

    const listResponse = await worker.fetch(
      new Request("https://draw.example/api/works"),
      env,
    );
    const list = await parseSuccess<WorkListPayload>(listResponse);
    expect(list.items).toHaveLength(1);
    expect(list.items[0]?.id).toBe(payload.work.id);
    expect(JSON.stringify(list)).not.toContain("email");

    const detailResponse = await worker.fetch(
      new Request(`https://draw.example/api/works/${payload.work.id}`),
      env,
    );
    expect(detailResponse.status).toBe(200);

    const mediaResponse = await worker.fetch(
      new Request(`https://draw.example/media/${payload.work.id}/original.png`),
      env,
    );
    expect(mediaResponse.status).toBe(200);
    expect(mediaResponse.headers.get("content-type")).toBe("image/png");

    const recordingResponse = await worker.fetch(
      new Request(
        `https://draw.example/api/works/${payload.work.id}/recording`,
      ),
      env,
    );
    expect(recordingResponse.status).toBe(200);
    const recording = await parseSuccess<{ version: number }>(
      recordingResponse,
    );
    expect(recording.version).toBe(1);
    expect(r2.objects.size).toBe(3);
  });

  it("accepts a PNG thumbnail when the browser cannot encode WebP", async () => {
    // Safari/WebKit 的 canvas.toBlob("image/webp") 会回落成 PNG，上传文件名仍是 thumbnail.webp。
    const { env } = createTestWorkerContext();
    const response = await worker.fetch(
      createWorkRequest({ thumbnailFormat: "png" }),
      env,
    );
    expect(response.status).toBe(201);
    const payload = await parseSuccess<{ work: PublicWork }>(response);

    const thumbnailResponse = await worker.fetch(
      new Request(
        `https://draw.example/media/${payload.work.id}/thumbnail.webp`,
      ),
      env,
    );
    expect(thumbnailResponse.status).toBe(200);
    expect(thumbnailResponse.headers.get("content-type")).toBe("image/png");
    const bytes = new Uint8Array(await thumbnailResponse.arrayBuffer());
    expect(Array.from(bytes.slice(0, 4))).toEqual([137, 80, 78, 71]);
  });

  it("allows embedded hosts to frame work detail pages", async () => {
    const { env } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    const page = await worker.fetch(
      new Request(`https://draw.example/works/${work.id}`),
      env,
    );
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://draw.example https://blog.example",
    );
  });

  it("reports dependency failures from the health endpoint", async () => {
    const healthyContext = createTestWorkerContext();
    const healthy = await worker.fetch(
      new Request("https://draw.example/api/health"),
      healthyContext.env,
    );
    expect(healthy.status).toBe(200);
    await expect(healthy.json()).resolves.toMatchObject({
      ok: true,
      data: {
        status: "ok",
        checks: { database: "ok", storage: "ok" },
      },
    });

    const unhealthyContext = createTestWorkerContext();
    unhealthyContext.env.DB = {
      prepare() {
        throw new Error("D1 unavailable");
      },
    } as unknown as D1Database;
    const unhealthy = await worker.fetch(
      new Request("https://draw.example/api/health"),
      unhealthyContext.env,
    );
    expect(unhealthy.status).toBe(503);
    await expect(unhealthy.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "SERVICE_UNAVAILABLE" },
    });
  });

  it("enforces the submission byte limit without Content-Length", async () => {
    const { env } = createTestWorkerContext();
    const form = createWorkFormData();
    form.set("ignoredPadding", "x".repeat(MAX_REQUEST_BYTES));
    const request = new Request("https://draw.example/api/works", {
      method: "POST",
      body: form,
    });
    expect(request.headers.get("content-length")).toBeNull();

    const response = await worker.fetch(request, env);
    expect(response.status).toBe(413);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "PAYLOAD_TOO_LARGE" },
    });
  });

  it("counts one like per IP and returns the current total", async () => {
    const { env } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    const requestAs = (ip: string, path: string, method = "GET") =>
      new Request(`https://draw.example${path}`, {
        method,
        headers: { "cf-connecting-ip": ip },
      });
    const getList = async (ip: string) =>
      parseSuccess<WorkListPayload>(
        await worker.fetch(requestAs(ip, "/api/works"), env),
      );
    const getDetail = async (ip: string) =>
      parseSuccess<PublicWorkView>(
        await worker.fetch(requestAs(ip, `/api/works/${work.id}`), env),
      );
    const like = (ip: string) =>
      worker.fetch(requestAs(ip, `/api/works/${work.id}/likes`, "POST"), env);

    await expect(getList("203.0.113.1")).resolves.toMatchObject({
      items: [{ likeCount: 0, liked: false }],
    });
    await expect(getDetail("203.0.113.1")).resolves.toMatchObject({
      likeCount: 0,
      liked: false,
    });

    const first = await parseSuccess<WorkLikeResult>(await like("203.0.113.1"));
    expect(first).toEqual({ liked: true, likeCount: 1 });

    const duplicate = await parseSuccess<WorkLikeResult>(
      await like("203.0.113.1"),
    );
    expect(duplicate).toEqual({ liked: true, likeCount: 1 });

    await expect(getList("203.0.113.1")).resolves.toMatchObject({
      items: [{ likeCount: 1, liked: true }],
    });
    await expect(getDetail("203.0.113.1")).resolves.toMatchObject({
      likeCount: 1,
      liked: true,
    });
    await expect(getDetail("203.0.113.2")).resolves.toMatchObject({
      likeCount: 1,
      liked: false,
    });

    const secondVisitor = await parseSuccess<WorkLikeResult>(
      await like("203.0.113.2"),
    );
    expect(secondVisitor).toEqual({ liked: true, likeCount: 2 });

    await expect(getList("203.0.113.1")).resolves.toMatchObject({
      items: [{ likeCount: 2, liked: true }],
    });
    await expect(getList("203.0.113.2")).resolves.toMatchObject({
      items: [{ likeCount: 2, liked: true }],
    });
  });

  it("allows the email to be omitted and validates it when present", async () => {
    const { env } = createTestWorkerContext();
    const missingEmailForm = createWorkFormData();
    missingEmailForm.delete("email");
    const noEmail = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: missingEmailForm,
        headers: { "cf-connecting-ip": "203.0.113.11" },
      }),
      env,
    );
    expect(noEmail.status).toBe(201);
    const noEmailPayload = await parseSuccess<{ work: PublicWork }>(noEmail);
    expect(noEmailPayload.work.avatarHash).toBeNull();

    const invalidEmailForm = createWorkFormData({ email: "not-an-email" });
    const invalid = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: invalidEmailForm,
        headers: { "cf-connecting-ip": "203.0.113.12" },
      }),
      env,
    );
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        details: { fields: { email: "Enter a valid email address." } },
      },
    });

    const valid = await worker.fetch(createWorkRequest(), env);
    expect(valid.status).toBe(201);
  });

  it("enforces the 20-character nickname and configurable message limits", async () => {
    const { env } = createTestWorkerContext();
    const config = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(config.maxDescriptionLength).toBe(500);

    const longNickname = await worker.fetch(
      createWorkRequest({ nickname: "a".repeat(21) }),
      env,
    );
    expect(longNickname.status).toBe(400);
    await expect(longNickname.json()).resolves.toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        details: {
          fields: {
            nickname: "Nickname must be at most 20 characters.",
          },
        },
      },
    });

    const defaultTooLong = await worker.fetch(
      createWorkRequest({ description: "b".repeat(501) }),
      env,
    );
    expect(defaultTooLong.status).toBe(400);
    await expect(defaultTooLong.json()).resolves.toMatchObject({
      error: {
        details: {
          fields: { description: "Message must be at most 500 characters." },
        },
      },
    });

    const patch = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ maxDescriptionLength: 50 }),
      }),
      env,
    );
    expect(patch.status).toBe(200);

    const customTooLong = await worker.fetch(
      createWorkRequest({ description: "c".repeat(51) }),
      env,
    );
    expect(customTooLong.status).toBe(400);
    await expect(customTooLong.json()).resolves.toMatchObject({
      error: {
        details: {
          fields: { description: "Message must be at most 50 characters." },
        },
      },
    });

    const customOk = await worker.fetch(
      createWorkRequest({ description: "c".repeat(50) }),
      env,
    );
    expect(customOk.status).toBe(201);
  });

  it("ignores legacy share cards and replay snapshots from older clients", async () => {
    const { env, r2 } = createTestWorkerContext();
    const recording = createRecording(1, [
      {
        eventIndex: 3,
        time: 18,
        historyCursor: 1,
      },
    ]);
    const form = createWorkFormData({ recording });
    form.set(
      "shareCard",
      new Blob(
        [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
        { type: "image/png" },
      ),
      "share-card.png",
    );
    form.set("snapshotIndex", JSON.stringify(recording.snapshots));
    form.set(
      "snapshot-0",
      new Blob(
        [Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])],
        { type: "image/png" },
      ),
      "snapshot-001.png",
    );
    const response = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: form,
        headers: { "cf-connecting-ip": "203.0.113.10" },
      }),
      env,
    );
    expect(response.status).toBe(201);
    const { work } = await parseSuccess<{ work: PublicWork }>(response);
    const recordingResponse = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}/recording`),
      env,
    );
    const returned = await parseSuccess<{
      snapshots: Array<{ imageData?: string; imageKey?: string }>;
    }>(recordingResponse);
    expect(returned.snapshots).toHaveLength(0);
    expect(r2.objects.size).toBe(3);
  });

  it("accepts gzip-compressed recordings and enforces the limit on compressed bytes", async () => {
    const { env } = createTestWorkerContext();
    const { canvas } = createRecording();

    // 原始 JSON 超过 2 MB 上限，但高度重复的内容 gzip 后远小于上限
    const points = Array.from({ length: 60_000 }, (_, index) => ({
      x: (index % 1000) / 1000,
      y: ((index / 1000) | 0) / 1000,
      time: index,
      pressure: 0.5,
    }));
    const recording = {
      version: 1,
      canvas,
      duration: points.length,
      events: [
        {
          type: "stroke_start",
          time: 0,
          strokeId: "stroke-1",
          tool: "pen",
          color: "#1a73e8",
          size: 3,
          point: points[0] ?? { x: 0, y: 0, time: 0, pressure: 0.5 },
          historyFrom: 0,
          historyTo: 0,
        },
        {
          type: "stroke_points",
          time: points.length,
          strokeId: "stroke-1",
          points,
          historyFrom: 0,
          historyTo: 0,
        },
      ],
      snapshots: [],
    };

    const json = JSON.stringify(recording);
    const rawBytes = new TextEncoder().encode(json).byteLength;
    const compressed = gzipSync(json);
    expect(rawBytes).toBeGreaterThan(2 * 1024 * 1024);
    expect(compressed.byteLength).toBeLessThan(2 * 1024 * 1024);

    const form = createWorkFormData();
    form.set(
      "recording",
      new Blob([compressed], { type: "application/gzip" }),
      "recording.json.gz",
    );
    const response = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: form,
        headers: { "cf-connecting-ip": "203.0.113.10" },
      }),
      env,
    );
    expect(response.status).toBe(201);

    // 未压缩且超限的文件仍被拒绝
    const oversized = createWorkFormData();
    oversized.set(
      "recording",
      new Blob([new TextEncoder().encode(json)], { type: "application/json" }),
      "recording.json",
    );
    const rejected = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: oversized,
        headers: { "cf-connecting-ip": "203.0.113.10" },
      }),
      env,
    );
    expect(rejected.status).toBe(400);
    await expect(rejected.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "VALIDATION_ERROR" },
    });
  });

  it("supports cursor pagination for published works", async () => {
    const { env } = createTestWorkerContext();
    for (let index = 0; index < 3; index += 1) {
      const response = await worker.fetch(
        createWorkRequest({ title: `Work ${index}` }),
        env,
      );
      expect(response.status).toBe(201);
    }

    const firstResponse = await worker.fetch(
      new Request("https://draw.example/api/works?limit=2"),
      env,
    );
    const first = await parseSuccess<WorkListPayload>(firstResponse);
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBeTruthy();

    const secondResponse = await worker.fetch(
      new Request(
        `https://draw.example/api/works?limit=2&cursor=${first.nextCursor}`,
      ),
      env,
    );
    const second = await parseSuccess<WorkListPayload>(secondResponse);
    expect(second.items).toHaveLength(1);
    expect(second.nextCursor).toBeNull();
    expect(
      new Set([...first.items, ...second.items].map((work) => work.id)).size,
    ).toBe(3);
  });

  it("searches and paginates admin works without wildcard leakage", async () => {
    const { env } = createTestWorkerContext();
    const titles = ["50% shared", "50 shared", "shared three", "shared four"];
    for (const title of titles) {
      const response = await worker.fetch(
        createWorkRequest({
          title,
          description: "Shared memory",
        }),
        env,
      );
      expect(response.status).toBe(201);
    }

    const headers = { "x-dev-admin-email": "admin@example.com" };
    const wildcard = await parseSuccess<AdminWorkListPayload>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/works?q=%25", {
          headers,
        }),
        env,
      ),
    );
    expect(wildcard.items.map((work) => work.title)).toEqual(["50% shared"]);
    expect(wildcard.nextCursor).toBeNull();

    const first = await parseSuccess<AdminWorkListPayload>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/works?q=shared&limit=2", {
          headers,
        }),
        env,
      ),
    );
    expect(first.items).toHaveLength(2);
    expect(first.nextCursor).toBeTruthy();

    const second = await parseSuccess<AdminWorkListPayload>(
      await worker.fetch(
        new Request(
          `https://draw.example/api/admin/works?q=shared&limit=2&cursor=${first.nextCursor}`,
          { headers },
        ),
        env,
      ),
    );
    expect(second.items).toHaveLength(2);
    expect(second.nextCursor).toBeNull();
    expect(
      new Set([...first.items, ...second.items].map((work) => work.id)).size,
    ).toBe(4);

    const invalidLimit = await worker.fetch(
      new Request("https://draw.example/api/admin/works?limit=invalid", {
        headers,
      }),
      env,
    );
    expect(invalidLimit.status).toBe(200);
    expect(
      (await parseSuccess<AdminWorkListPayload>(invalidLimit)).items,
    ).toHaveLength(4);
  });

  it("paginates large audit-log pages without dropping records", async () => {
    const { env, d1 } = createTestWorkerContext();
    for (let index = 1; index <= 105; index += 1) {
      d1.sqlite
        .prepare(
          `INSERT INTO audit_logs (
             operation,
             actor,
             created_at,
             result
           ) VALUES (?, ?, ?, ?)`,
        )
        .run("test", "admin", index, "success");
    }

    const firstResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/logs?limit=200", {
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    const first = await parseSuccess<{
      items: Array<{ id: number }>;
      nextBefore: number | null;
    }>(firstResponse);
    expect(first.items).toHaveLength(100);
    expect(first.nextBefore).toBe(first.items.at(-1)?.id);

    const second = await parseSuccess<{
      items: Array<{ id: number }>;
      nextBefore: number | null;
    }>(
      await worker.fetch(
        new Request(
          `https://draw.example/api/admin/logs?limit=200&before=${first.nextBefore}`,
          { headers: { "x-dev-admin-email": "admin@example.com" } },
        ),
        env,
      ),
    );
    expect(second.items).toHaveLength(5);
    expect(second.nextBefore).toBeNull();
  });

  it("hides and restores works through authenticated admin routes", async () => {
    const { env } = createTestWorkerContext();
    const createResponse = await worker.fetch(createWorkRequest(), env);
    const { work } = await parseSuccess<{ work: PublicWork }>(createResponse);

    const hideResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "hidden" }),
      }),
      env,
    );
    expect(hideResponse.status).toBe(200);

    const hiddenDetail = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}`),
      env,
    );
    expect(hiddenDetail.status).toBe(404);
    const hiddenMedia = await worker.fetch(
      new Request(`https://draw.example/media/${work.id}/original.png`),
      env,
    );
    expect(hiddenMedia.status).toBe(404);
    const list = await parseSuccess<WorkListPayload>(
      await worker.fetch(new Request("https://draw.example/api/works"), env),
    );
    expect(list.items).toHaveLength(0);

    const restoreResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "published" }),
      }),
      env,
    );
    expect(restoreResponse.status).toBe(200);
    const visible = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}`),
      env,
    );
    expect(visible.status).toBe(200);
  });

  it("soft-deletes, removes R2 objects, and prevents restoring purged work", async () => {
    const { env, r2, d1 } = createTestWorkerContext();
    const createResponse = await worker.fetch(createWorkRequest(), env);
    const { work } = await parseSuccess<{ work: PublicWork }>(createResponse);

    const deleteResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "DELETE",
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    expect(deleteResponse.status).toBe(200);
    expect(
      await parseSuccess<{ cleanup: string }>(deleteResponse),
    ).toMatchObject({ cleanup: "success" });
    expect(r2.objects.size).toBe(0);
    const row = d1.sqlite
      .prepare("SELECT status FROM works WHERE id = ?")
      .get(work.id) as { status: string };
    expect(row.status).toBe("deleted");

    const restoreResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "published" }),
      }),
      env,
    );
    expect(restoreResponse.status).toBe(409);
  });

  it("keeps a retryable cleanup failure and restores pending work", async () => {
    const { env, r2 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    r2.failDeletes = true;

    const deleteResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "DELETE",
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    expect(
      await parseSuccess<{ cleanup: string }>(deleteResponse),
    ).toMatchObject({ cleanup: "failed" });

    r2.failDeletes = false;
    const restoreResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "published" }),
      }),
      env,
    );
    expect(restoreResponse.status).toBe(200);
    expect(
      (
        await worker.fetch(
          new Request(`https://draw.example/media/${work.id}/original.png`),
          env,
        )
      ).status,
    ).toBe(200);
  });

  it("does not restore work after a partial object cleanup", async () => {
    const { env, r2 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    const originalDelete = r2.delete.bind(r2);
    r2.delete = async (key: string) => {
      if (key.endsWith("thumbnail.webp")) {
        throw new Error("thumbnail delete failed");
      }
      await originalDelete(key);
    };

    const deleteResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "DELETE",
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    await expect(parseSuccess(deleteResponse)).resolves.toMatchObject({
      cleanup: "failed",
    });

    const restoreResponse = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "published" }),
      }),
      env,
    );
    expect(restoreResponse.status).toBe(409);
    await expect(restoreResponse.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "WORK_PARTIALLY_PURGED" },
    });
    expect(r2.objects.size).toBe(1);
  });

  it("updates settings and returns admin stats", async () => {
    const { env } = createTestWorkerContext();
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({
          submissionEnabled: false,
          galleryPageSize: 12,
        }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(
      await parseSuccess<{ submissionEnabled: boolean }>(patchResponse),
    ).toMatchObject({ submissionEnabled: false });

    const blocked = await worker.fetch(createWorkRequest(), env);
    expect(blocked.status).toBe(403);

    const stats = await parseSuccess<AdminStats>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/stats", {
          headers: { "x-dev-admin-email": "admin@example.com" },
        }),
        env,
      ),
    );
    expect(stats.total).toBe(0);
  });

  it("updates configurable gallery copy and exposes it publicly", async () => {
    const { env } = createTestWorkerContext();
    const initialSettings = await parseSuccess<SystemSettings>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/settings", {
          headers: { "x-dev-admin-email": "admin@example.com" },
        }),
        env,
      ),
    );
    expect(initialSettings).toMatchObject({
      galleryEyebrow: "",
      galleryHeading: "",
      galleryLead: "",
      galleryTitle: "",
      galleryDescription: "",
    });

    const expectedCopy = {
      galleryEyebrow: "OUR STUDIO",
      galleryHeading: "Doodle archive",
      galleryLead: "A custom gallery introduction.",
      galleryTitle: "Recent creations",
      galleryDescription: "A custom description for the works section.",
    };
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify(expectedCopy),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject(
      expectedCopy,
    );

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig).toMatchObject(expectedCopy);
  });

  it("updates the default locale setting and exposes it publicly", async () => {
    const { env } = createTestWorkerContext();
    const initialConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(initialConfig.defaultLocale).toBe("auto");

    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ defaultLocale: "en" }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      defaultLocale: "en",
    });

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig.defaultLocale).toBe("en");

    const invalidResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ defaultLocale: "fr" }),
      }),
      env,
    );
    expect(invalidResponse.status).toBe(400);
  });

  it("updates configurable home copy and exposes it publicly", async () => {
    const { env } = createTestWorkerContext();
    const expectedCopy = {
      homeEyebrow: "LOCAL ART SPACE",
      homeTitle: "Draw something memorable.",
      homeLead: "A custom introduction for the drawing and replay guestbook.",
    };
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify(expectedCopy),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject(
      expectedCopy,
    );

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig).toMatchObject(expectedCopy);
  });

  it("updates registered page copy and rejects empty values", async () => {
    const { env } = createTestWorkerContext();
    const expectedCopy = {
      tagline: "Draw and remember.",
    };
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ pageCopy: expectedCopy }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      pageCopy: expectedCopy,
    });

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig.pageCopy).toMatchObject(expectedCopy);

    const empty = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({
          pageCopy: { tagline: "" },
        }),
      }),
      env,
    );
    expect(empty.status).toBe(400);
  });

  it("stores the embed colour theme and exposes it in public config", async () => {
    const { env } = createTestWorkerContext();
    const adminHeaders = { "x-dev-admin-email": "admin@example.com" };

    const initialConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(initialConfig.embedTheme).toBe("light");

    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify({ embedTheme: "dark" }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      embedTheme: "dark",
    });

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig.embedTheme).toBe("dark");

    const invalid = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify({ embedTheme: "auto" }),
      }),
      env,
    );
    expect(invalid.status).toBe(400);
  });

  it("updates the page width and exposes it in public config", async () => {
    const { env } = createTestWorkerContext();
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ pageWidth: 320 }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      pageWidth: 320,
    });

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig.pageWidth).toBe(320);

    const invalid = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ pageWidth: 200 }),
      }),
      env,
    );
    expect(invalid.status).toBe(400);
  });

  it("updates the admin embed allowlist and applies it to embed CSP", async () => {
    const { env } = createTestWorkerContext();
    const adminHeaders = {
      "content-type": "application/json",
      "x-dev-admin-email": "admin@example.com",
    };
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: adminHeaders,
        body: JSON.stringify({
          embedAllowedOrigins:
            "https://app.example/path, https://app.example, https://*.docs.example",
        }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      embedAllowedOrigins: "https://app.example,https://*.docs.example",
    });

    const embedResponse = await worker.fetch(
      new Request("https://draw.example/embed?mode=full"),
      env,
    );
    expect(embedResponse.headers.get("content-security-policy")).toContain(
      "frame-ancestors https://draw.example https://app.example https://*.docs.example",
    );

    const emptyResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: adminHeaders,
        body: JSON.stringify({ embedAllowedOrigins: "" }),
      }),
      env,
    );
    expect(emptyResponse.status).toBe(200);
    const selfOnlyResponse = await worker.fetch(
      new Request("https://draw.example/embed?mode=full"),
      env,
    );
    expect(selfOnlyResponse.headers.get("content-security-policy")).toMatch(
      /frame-ancestors https:\/\/draw\.example$/u,
    );

    const invalid = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: adminHeaders,
        body: JSON.stringify({
          embedAllowedOrigins: "* , https://app.example",
        }),
      }),
      env,
    );
    expect(invalid.status).toBe(400);
  });

  it("updates canvas dimensions for new submissions", async () => {
    const { env } = createTestWorkerContext();
    const patchResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ canvasWidth: 720, canvasHeight: 540 }),
      }),
      env,
    );
    expect(patchResponse.status).toBe(200);
    expect(await parseSuccess<SystemSettings>(patchResponse)).toMatchObject({
      canvasWidth: 720,
      canvasHeight: 540,
    });

    const publicConfig = await parseSuccess<PublicConfig>(
      await worker.fetch(new Request("https://draw.example/api/config"), env),
    );
    expect(publicConfig).toMatchObject({
      canvasWidth: 720,
      canvasHeight: 540,
    });

    const accepted = await worker.fetch(
      createWorkRequest({
        recording: createRecording(1, [], { width: 720, height: 540 }),
      }),
      env,
    );
    expect(accepted.status).toBe(201);
    await expect(
      parseSuccess<{ work: PublicWork }>(accepted),
    ).resolves.toMatchObject({
      work: { canvasWidth: 720, canvasHeight: 540 },
    });

    const rejected = await worker.fetch(createWorkRequest(), env);
    expect(rejected.status).toBe(400);
  });

  it("rejects unauthenticated admin requests outside development", async () => {
    const { env } = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com",
      ACCESS_AUD: "audience",
    });
    const response = await worker.fetch(
      new Request("https://draw.example/api/admin/works"),
      env,
    );
    expect(response.status).toBe(401);
  });

  it("logs in a production admin with username and password sessions", async () => {
    const { env } = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: "owner",
      ADMIN_PASSWORD: "correct-horse-battery-staple",
    });

    expect(
      (
        await worker.fetch(
          new Request("https://draw.example/api/admin/stats"),
          env,
        )
      ).status,
    ).toBe(401);

    const embedRedirect = await worker.fetch(
      new Request("https://draw.example/embed"),
      env,
    );
    expect(embedRedirect.status).toBe(302);
    const embedLoginUrl = new URL(embedRedirect.headers.get("location") ?? "");
    expect(embedLoginUrl.pathname).toBe("/admin/login");
    expect(embedLoginUrl.searchParams.get("next")).toBe("/embed");
    expect(
      (
        await worker.fetch(
          new Request("https://draw.example/embed?mode=full"),
          env,
        )
      ).status,
    ).toBe(200);

    const rejected = await worker.fetch(
      new Request("https://draw.example/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ username: "owner", password: "wrong" }),
      }),
      env,
    );
    expect(rejected.status).toBe(401);

    const login = await worker.fetch(
      new Request("https://draw.example/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: "owner",
          password: "correct-horse-battery-staple",
        }),
      }),
      env,
    );
    expect(login.status).toBe(200);
    await expect(login.json()).resolves.toMatchObject({
      ok: true,
      data: { username: "owner" },
    });
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
    expect(cookie).toMatch(/^doodlebook_admin_session=/u);

    expect(
      (
        await worker.fetch(
          new Request("https://draw.example/embed", {
            headers: { cookie },
          }),
          env,
        )
      ).status,
    ).toBe(200);

    const stats = await worker.fetch(
      new Request("https://draw.example/api/admin/stats", {
        headers: { cookie },
      }),
      env,
    );
    expect(stats.status).toBe(200);

    const logout = await worker.fetch(
      new Request("https://draw.example/api/admin/logout", {
        method: "POST",
        headers: { cookie },
      }),
      env,
    );
    expect(logout.status).toBe(200);

    const afterLogout = await worker.fetch(
      new Request("https://draw.example/api/admin/stats", {
        headers: { cookie },
      }),
      env,
    );
    expect(afterLogout.status).toBe(401);
  });

  it("rate limits repeated failed admin logins by IP", async () => {
    const { env } = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: "owner",
      ADMIN_PASSWORD: "correct-horse-battery-staple",
    });
    const attempt = (password: string) =>
      worker.fetch(
        new Request("https://draw.example/api/admin/login", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "cf-connecting-ip": "203.0.113.77",
          },
          body: JSON.stringify({ username: "owner", password }),
        }),
        env,
      );

    for (let index = 1; index < ADMIN_LOGIN_IP_MAX_FAILURES; index += 1) {
      expect((await attempt(`wrong-${index}`)).status).toBe(401);
    }
    const limited = await attempt("wrong-final");
    expect(limited.status).toBe(429);
    expect(limited.headers.get("retry-after")).toBeTruthy();
    await expect(limited.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "LOGIN_RATE_LIMITED" },
    });
  });

  it("rejects cross-origin admin state changes", async () => {
    const { env } = createTestWorkerContext();
    const response = await worker.fetch(
      new Request("https://draw.example/api/admin/cleanup/retry", {
        method: "POST",
        headers: {
          origin: "https://evil.draw.example",
          "x-dev-admin-email": "admin@example.com",
        },
      }),
      env,
    );
    expect(response.status).toBe(403);
    await expect(response.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "CROSS_ORIGIN_ADMIN_REQUEST" },
    });
  });

  it("injects work metadata into the dynamic work HTML shell", async () => {
    const { env } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(
        createWorkRequest({
          title: 'A "quoted" title',
          description: "中文简介 <safe>",
          nickname: "林",
        }),
        env,
      ),
    );

    const response = await worker.fetch(
      new Request(`https://draw.example/works/${work.id}`),
      env,
    );
    expect(response.status).toBe(200);
    const html = await response.text();
    expect(html).toContain('property="og:title"');
    expect(html).toContain('content="林 — Doodlebook"');
    expect(html).toContain("中文简介 &lt;safe&gt;");
    expect(html).toContain(
      `property="og:image" content="https://draw.example/media/${work.id}/original.png`,
    );
  });

  it("returns an admin list containing hidden statuses", async () => {
    const { env } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: {
          "content-type": "application/json",
          "x-dev-admin-email": "admin@example.com",
        },
        body: JSON.stringify({ status: "hidden" }),
      }),
      env,
    );

    const payload = await parseSuccess<AdminWorkListPayload>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/works?status=hidden", {
          headers: { "x-dev-admin-email": "admin@example.com" },
        }),
        env,
      ),
    );
    expect(payload.items).toHaveLength(1);
    expect(payload.items[0]?.status).toBe("hidden");
  });

  it("enforces per-visitor submission cooldown across requests", async () => {
    const { env } = createTestWorkerContext();
    const first = await worker.fetch(createWorkRequest(), env);
    expect(first.status).toBe(201);
    const cookie = first.headers.get("set-cookie")?.split(";", 1)[0];
    expect(cookie).toBeTruthy();

    const second = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: createWorkFormData(),
        headers: {
          "cf-connecting-ip": "203.0.113.10",
          "user-agent": "Doodlebook test browser",
          cookie: cookie ?? "",
        },
      }),
      env,
    );
    expect(second.status).toBe(429);
    await expect(second.json()).resolves.toMatchObject({
      ok: false,
      error: {
        code: "SUBMISSION_COOLDOWN",
        details: { retryAfterMs: expect.any(Number) },
      },
    });
  });

  it("cleans uploaded objects when partial R2 upload fails", async () => {
    const { env, r2 } = createTestWorkerContext();
    r2.failPutSuffix = "thumbnail.webp";
    const response = await worker.fetch(createWorkRequest(), env);
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "STORAGE_UPLOAD_FAILED" },
    });
    expect(r2.objects.size).toBe(0);
  });

  it("waits for sibling uploads before cleaning a partial upload", async () => {
    const { env, r2 } = createTestWorkerContext();
    const originalPut = r2.put.bind(r2);
    let delayedUploadFinished = false;
    r2.put = async (key, value, options) => {
      if (key.endsWith("thumbnail.webp")) {
        throw new Error("Simulated thumbnail upload failure");
      }
      if (key.endsWith("original.png")) {
        await new Promise((resolve) => setTimeout(resolve, 20));
      }
      const object = await originalPut(key, value, options);
      if (key.endsWith("original.png")) {
        delayedUploadFinished = true;
      }
      return object;
    };

    const response = await worker.fetch(createWorkRequest(), env);
    expect(response.status).toBe(500);
    expect(delayedUploadFinished).toBe(true);
    expect(r2.objects.size).toBe(0);
  });

  it("removes uploaded objects when the D1 insert fails", async () => {
    const { env, r2 } = createTestWorkerContext();
    const database = env.DB as unknown as {
      prepare(sql: string): D1PreparedStatement;
    };
    const originalPrepare = database.prepare.bind(database);
    database.prepare = (sql: string) => {
      const statement = originalPrepare(sql);
      if (sql.includes("INSERT INTO works")) {
        return {
          bind() {
            return this;
          },
          async run() {
            throw new Error("Simulated D1 insert failure");
          },
        } as unknown as D1PreparedStatement;
      }
      return statement;
    };

    const response = await worker.fetch(createWorkRequest(), env);
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toMatchObject({
      error: { code: "DATABASE_WRITE_FAILED" },
    });
    expect(r2.objects.size).toBe(0);
  });

  it("retries failed cleanup tasks from the audit log", async () => {
    const { env, r2 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    r2.failDeletes = true;
    await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "DELETE",
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    expect(r2.objects.size).toBe(3);

    r2.failDeletes = false;
    const retryResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/cleanup/retry", {
        method: "POST",
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    expect(retryResponse.status).toBe(200);
    expect(
      await parseSuccess<{ retried: number }>(retryResponse),
    ).toMatchObject({ retried: 1 });
    expect(r2.objects.size).toBe(0);
  });

  it("updates work text without generating derived images", async () => {
    const { env, r2 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );

    const form = new FormData();
    form.set("title", "Updated title");
    form.set("nickname", "Updated author");
    form.set("description", "Updated message");
    const response = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}`, {
        method: "PATCH",
        headers: { "x-dev-admin-email": "admin@example.com" },
        body: form,
      }),
      env,
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      data: {
        title: "Updated title",
        description: "Updated message",
      },
    });
    expect(r2.objects.size).toBe(3);
  });

  it("decrypts a stored email only for admins and records an audit entry", async () => {
    const { env, d1 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(
        createWorkRequest({ email: "secret@example.com" }),
        env,
      ),
    );

    const unauthorized = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}/email`),
      { ...env, ALLOW_DEV_ADMIN: "false" },
    );
    expect(unauthorized.status).toBe(401);

    const response = await worker.fetch(
      new Request(`https://draw.example/api/admin/works/${work.id}/email`, {
        headers: { "x-dev-admin-email": "admin@example.com" },
      }),
      env,
    );
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    await expect(response.json()).resolves.toMatchObject({
      data: { email: "secret@example.com" },
    });

    const log = d1.sqlite
      .prepare(
        "SELECT operation, work_id, details FROM audit_logs WHERE operation = 'view_email'",
      )
      .get() as { operation: string; work_id: string; details: string | null };
    expect(log.work_id).toBe(work.id);
    expect(log.details ?? "").not.toContain("secret@example.com");

    const missing = await worker.fetch(
      new Request(
        "https://draw.example/api/admin/works/00000000-0000-4000-8000-000000000099/email",
        { headers: { "x-dev-admin-email": "admin@example.com" } },
      ),
      env,
    );
    expect(missing.status).toBe(404);
  });

  it("hides standalone pages until standaloneSiteEnabled is turned on", async () => {
    const { env } = createTestWorkerContext();
    const home = await worker.fetch(new Request("https://draw.example/"), env);
    expect(home.status).toBe(200);
    expect(home.headers.get("content-type")).toContain("text/html");
    const homeBody = await home.text();
    expect(homeBody).toContain("站点页面已关闭展示");
    expect(homeBody).not.toContain("/embed/full");
    const gallery = await worker.fetch(
      new Request("https://draw.example/gallery"),
      env,
    );
    expect(gallery.status).toBe(200);
    expect(gallery.headers.get("content-type")).toContain("text/html");
    const galleryBody = await gallery.text();
    expect(galleryBody).toContain("站点页面已关闭展示");
    const embed = await worker.fetch(
      new Request("https://draw.example/embed?mode=full"),
      env,
    );
    expect(embed.status).toBe(200);
    const aboutBefore = await worker.fetch(
      new Request("https://draw.example/about"),
      env,
    );
    expect(aboutBefore.status).toBe(200);

    const hostPatch = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "x-dev-admin-email": "admin@example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          hostEmbedUrl: "https://blog.example/draw",
        }),
      }),
      env,
    );
    expect(hostPatch.status).toBe(200);
    const hostSaved = await parseSuccess<SystemSettings>(hostPatch);
    expect(hostSaved.hostEmbedUrl).toBe("https://blog.example/draw");

    const homeHost = await worker.fetch(
      new Request("https://draw.example/"),
      env,
    );
    const homeHostBody = await homeHost.text();
    expect(homeHostBody).toContain("https://blog.example/draw");
    expect(homeHostBody).not.toContain('url="/embed/full"');

    const hostClear = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "x-dev-admin-email": "admin@example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ hostEmbedUrl: "" }),
      }),
      env,
    );
    expect(hostClear.status).toBe(200);
    const homeFallback = await worker.fetch(
      new Request("https://draw.example/"),
      env,
    );
    const homeFallbackBody = await homeFallback.text();
    expect(homeFallbackBody).toContain("站点页面已关闭展示");
    expect(homeFallbackBody).not.toContain("/embed/full");

    const badHost = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "x-dev-admin-email": "admin@example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ hostEmbedUrl: "not-a-url" }),
      }),
      env,
    );
    expect(badHost.status).toBe(400);

    const patch = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: {
          "x-dev-admin-email": "admin@example.com",
          "content-type": "application/json",
        },
        body: JSON.stringify({ standaloneSiteEnabled: true }),
      }),
      env,
    );
    expect(patch.status).toBe(200);
    const saved = await parseSuccess<SystemSettings>(patch);
    expect(saved.standaloneSiteEnabled).toBe(true);

    const homeAfter = await worker.fetch(
      new Request("https://draw.example/"),
      env,
    );
    expect(homeAfter.status).toBe(200);
    const aboutAfter = await worker.fetch(
      new Request("https://draw.example/about"),
      env,
    );
    expect(aboutAfter.status).toBe(200);
  });

  it("exports and re-imports works, media, likes and settings", async () => {
    const source = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(
        createWorkRequest({
          email: "secret@example.com",
          website: "example.com",
        }),
        source.env,
      ),
    );
    const likeResponse = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}/likes`, {
        method: "POST",
      }),
      source.env,
    );
    expect(likeResponse.status).toBe(200);

    const adminHeaders = { "x-dev-admin-email": "admin@example.com" };
    const settingsUpdate = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify({
          embedAllowedOrigins: "https://app.example",
        }),
      }),
      source.env,
    );
    expect(settingsUpdate.status).toBe(200);
    const exportResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/export", {
        headers: adminHeaders,
      }),
      source.env,
    );
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers.get("content-disposition")).toContain(
      "doodlebook-backup-",
    );
    const backup = (await exportResponse.json()) as BackupFile;
    expect(backup.format).toBe("doodlebook-backup");
    expect(backup.version).toBe(1);
    expect(backup.works).toHaveLength(1);
    expect(backup.works[0]?.id).toBe(work.id);
    expect(backup.works[0]?.emailEncrypted).toMatch(/^v1\./u);
    expect(backup.works[0]?.likeIpHashes).toHaveLength(1);
    expect(backup.settings.embedAllowedOrigins).toBe("https://app.example");
    expect(Object.keys(backup.objects)).toHaveLength(3);

    const target = createTestWorkerContext();
    const importBody = JSON.stringify(backup);
    const importRequest = () =>
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: importBody,
      });
    const importResponse = await worker.fetch(importRequest(), target.env);
    expect(importResponse.status).toBe(200);
    await expect(importResponse.json()).resolves.toMatchObject({
      data: { works: 1, created: 1, updated: 0, objects: 3 },
    });

    const detail = await parseSuccess<PublicWork>(
      await worker.fetch(
        new Request(`https://draw.example/api/works/${work.id}`),
        target.env,
      ),
    );
    expect(detail.likeCount).toBe(1);
    const media = await worker.fetch(
      new Request(`https://draw.example/media/${work.id}/original.png`),
      target.env,
    );
    expect(media.status).toBe(200);
    const recording = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}/recording`),
      target.env,
    );
    expect(recording.status).toBe(200);
    const restoredSettings = await parseSuccess<SystemSettings>(
      await worker.fetch(
        new Request("https://draw.example/api/admin/settings", {
          headers: adminHeaders,
        }),
        target.env,
      ),
    );
    expect(restoredSettings.embedAllowedOrigins).toBe("https://app.example");

    const again = await worker.fetch(importRequest(), target.env);
    expect(again.status).toBe(200);
    await expect(again.json()).resolves.toMatchObject({
      data: { works: 1, created: 0, updated: 1 },
    });

    const bad = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify({ format: "something-else" }),
      }),
      target.env,
    );
    expect(bad.status).toBe(400);

    const unauthorized = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/export"),
      { ...source.env, ALLOW_DEV_ADMIN: "false" },
    );
    expect(unauthorized.status).toBe(401);
  });

  it("rate limits public submissions and likes before expensive work", async () => {
    const submissionContext = createTestWorkerContext({
      PUBLIC_SUBMISSION_RATE_LIMIT: "1",
    });
    expect(
      (await worker.fetch(createWorkRequest(), submissionContext.env)).status,
    ).toBe(201);
    const limitedSubmission = await worker.fetch(
      createWorkRequest(),
      submissionContext.env,
    );
    expect(limitedSubmission.status).toBe(429);
    expect(limitedSubmission.headers.get("retry-after")).toBeTruthy();
    await expect(limitedSubmission.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", details: { scope: "submission" } },
    });

    const likeContext = createTestWorkerContext({
      PUBLIC_LIKE_RATE_LIMIT: "1",
    });
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), likeContext.env),
    );
    const likeRequest = () =>
      new Request(`https://draw.example/api/works/${work.id}/likes`, {
        method: "POST",
      });
    expect((await worker.fetch(likeRequest(), likeContext.env)).status).toBe(
      200,
    );
    const limitedLike = await worker.fetch(likeRequest(), likeContext.env);
    expect(limitedLike.status).toBe(429);
    await expect(limitedLike.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "RATE_LIMITED", details: { scope: "like" } },
    });
  });

  it("reports production configuration health and invalidates sessions on password rotation", async () => {
    const { env } = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: "owner",
      ADMIN_PASSWORD: "a-long-production-password",
      EMAIL_ENCRYPTION_KEY: "a-production-encryption-secret-value",
      PUBLIC_APP_URL: "https://draw.example",
    });
    const healthy = await worker.fetch(
      new Request("https://draw.example/api/health"),
      env,
    );
    expect(healthy.status).toBe(200);
    await expect(healthy.json()).resolves.toMatchObject({
      ok: true,
      data: { checks: { configuration: "ok" } },
    });

    const login = await worker.fetch(
      new Request("https://draw.example/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          username: "owner",
          password: "a-long-production-password",
        }),
      }),
      env,
    );
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
    expect(cookie).toContain("doodlebook_admin_session=");
    expect(
      (
        await worker.fetch(
          new Request("https://draw.example/api/admin/stats", {
            headers: { cookie },
          }),
          env,
        )
      ).status,
    ).toBe(200);

    env.ADMIN_PASSWORD = "a-new-production-password";
    expect(
      (
        await worker.fetch(
          new Request("https://draw.example/api/admin/stats", {
            headers: { cookie },
          }),
          env,
        )
      ).status,
    ).toBe(401);

    delete env.EMAIL_ENCRYPTION_KEY;
    const misconfigured = await worker.fetch(
      new Request("https://draw.example/api/health"),
      env,
    );
    expect(misconfigured.status).toBe(503);
    await expect(misconfigured.json()).resolves.toMatchObject({
      ok: false,
      error: {
        code: "SERVICE_UNAVAILABLE",
        details: { checks: { configuration: "misconfigured" } },
      },
    });
  });

  it("rejects incomplete, unsafe and environment-incompatible backups", async () => {
    const source = createTestWorkerContext({
      TURNSTILE_SITE_KEY: "test-site-key",
      TURNSTILE_SECRET_KEY: "test-secret-key",
    });
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), source.env),
    );
    const adminHeaders = { "x-dev-admin-email": "admin@example.com" };
    const exportRequest = () =>
      new Request("https://draw.example/api/admin/backup/export", {
        headers: adminHeaders,
      });

    const goodExport = await worker.fetch(exportRequest(), source.env);
    const backup = (await goodExport.json()) as BackupFile;
    const rawRecordingKey = backup.works[0]?.recordingKey ?? "";
    const recordingBytes = Buffer.from(
      backup.objects[rawRecordingKey] ?? "",
      "base64",
    );
    const recording = JSON.parse(
      recordingBytes[0] === 0x1f && recordingBytes[1] === 0x8b
        ? gunzipSync(recordingBytes).toString("utf8")
        : recordingBytes.toString("utf8"),
    ) as { snapshots?: unknown[] };
    delete recording.snapshots;
    backup.objects[rawRecordingKey] = Buffer.from(
      JSON.stringify(recording),
    ).toString("base64");

    const restored = createTestWorkerContext();
    const importResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify(backup),
      }),
      restored.env,
    );
    expect(importResponse.status).toBe(200);
    const restoredRecording = await parseSuccess<{ snapshots: unknown[] }>(
      await worker.fetch(
        new Request(`https://draw.example/api/works/${work.id}/recording`),
        restored.env,
      ),
    );
    expect(restoredRecording.snapshots).toEqual([]);

    const unsafe = structuredClone(backup);
    const unsafeWork = unsafe.works[0];
    if (!unsafeWork) {
      throw new Error("Expected exported work.");
    }
    unsafeWork.website = "javascript:alert(1)";
    const unsafeImport = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify(unsafe),
      }),
      restored.env,
    );
    expect(unsafeImport.status).toBe(400);
    await expect(unsafeImport.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "INVALID_BACKUP" },
    });

    const turnstileBackup = structuredClone(backup);
    turnstileBackup.settings.turnstileEnabled = true;
    const incompatible = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify(turnstileBackup),
      }),
      restored.env,
    );
    expect(incompatible.status).toBe(400);
    await expect(incompatible.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "TURNSTILE_UNCONFIGURED" },
    });

    await source.r2.delete(backup.works[0]?.imageKey ?? "");
    const incomplete = await worker.fetch(exportRequest(), source.env);
    expect(incomplete.status).toBe(409);
    await expect(incomplete.json()).resolves.toMatchObject({
      ok: false,
      error: { code: "BACKUP_MISSING_OBJECTS" },
    });
  });

  it("round-trips works with more than ten thousand likes", async () => {
    const source = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), source.env),
    );
    const insert = source.d1.sqlite.prepare(
      "INSERT INTO work_likes (work_id, ip_hash, created_at) VALUES (?, ?, ?)",
    );
    source.d1.sqlite.exec("BEGIN");
    for (let index = 0; index < 10_050; index += 1) {
      insert.run(work.id, `like-${index}`, Date.now());
    }
    source.d1.sqlite.exec("COMMIT");

    const adminHeaders = { "x-dev-admin-email": "admin@example.com" };
    const exportResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/export", {
        headers: adminHeaders,
      }),
      source.env,
    );
    expect(exportResponse.status).toBe(200);
    const backup = (await exportResponse.json()) as BackupFile;
    expect(backup.works[0]?.likeIpHashes).toHaveLength(10_050);

    const target = createTestWorkerContext();
    const importResponse = await worker.fetch(
      new Request("https://draw.example/api/admin/backup/import", {
        method: "POST",
        headers: { ...adminHeaders, "content-type": "application/json" },
        body: JSON.stringify(backup),
      }),
      target.env,
    );
    expect(importResponse.status).toBe(200);
    const detail = await parseSuccess<PublicWork>(
      await worker.fetch(
        new Request(`https://draw.example/api/works/${work.id}`),
        target.env,
      ),
    );
    expect(detail.likeCount).toBe(10_050);
  });

  it("records visitor IP, browser and admin change details in audit logs", async () => {
    const { env, d1 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    const like = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}/likes`, {
        method: "POST",
        headers: {
          "cf-connecting-ip": "198.51.100.7",
          "user-agent": "Like browser",
        },
      }),
      env,
    );
    expect(like.status).toBe(200);

    const adminHeaders = {
      "x-dev-admin-email": "admin@example.com",
      "content-type": "application/json",
      "cf-connecting-ip": "192.0.2.50",
      "user-agent": "Admin browser",
    };
    const settings = await worker.fetch(
      new Request("https://draw.example/api/admin/settings", {
        method: "PATCH",
        headers: adminHeaders,
        body: JSON.stringify({ accentColor: "#112233" }),
      }),
      env,
    );
    expect(settings.status).toBe(200);

    const view = await worker.fetch(
      new Request("https://draw.example/api/admin/view", {
        method: "POST",
        headers: adminHeaders,
        body: JSON.stringify({ page: "/admin", tab: "logs" }),
      }),
      env,
    );
    expect(view.status).toBe(200);

    const rows = d1.sqlite
      .prepare("SELECT operation, details FROM audit_logs ORDER BY id")
      .all() as Array<{ operation: string; details: string | null }>;
    const detailsFor = (operation: string): Array<Record<string, unknown>> =>
      rows
        .filter((row) => row.operation === operation)
        .map(
          (row) => JSON.parse(row.details ?? "{}") as Record<string, unknown>,
        );

    const submit = detailsFor("submit_work")[0];
    expect(submit?.ip).toBe("203.0.113.10");
    expect(submit?.userAgent).toBe("Doodlebook test browser");
    expect(submit?.hasEmail).toBe(true);

    const likeLog = detailsFor("like_work")[0];
    expect(likeLog?.ip).toBe("198.51.100.7");
    expect(likeLog?.userAgent).toBe("Like browser");
    expect(likeLog?.added).toBe(true);

    const settingsLog = detailsFor("update_settings")[0];
    expect(settingsLog?.ip).toBe("192.0.2.50");
    expect(settingsLog?.userAgent).toBe("Admin browser");
    expect(settingsLog?.changes).toEqual({
      accentColor: { from: "#557694", to: "#112233" },
    });

    const viewLog = detailsFor("admin_view")[0];
    expect(viewLog?.page).toBe("/admin");
    expect(viewLog?.tab).toBe("logs");
    expect(viewLog?.ip).toBe("192.0.2.50");

    const auth = createTestWorkerContext({
      ENVIRONMENT: "production",
      ALLOW_DEV_ADMIN: "false",
      ADMIN_USERNAME: "owner",
      ADMIN_PASSWORD: "correct-horse-battery-staple",
    });
    const failedLogin = await worker.fetch(
      new Request("https://draw.example/api/admin/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.55",
          "user-agent": "Login browser",
        },
        body: JSON.stringify({ username: "owner", password: "wrong" }),
      }),
      auth.env,
    );
    expect(failedLogin.status).toBe(401);
    const login = await worker.fetch(
      new Request("https://draw.example/api/admin/login", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "cf-connecting-ip": "203.0.113.55",
          "user-agent": "Login browser",
        },
        body: JSON.stringify({
          username: "owner",
          password: "correct-horse-battery-staple",
        }),
      }),
      auth.env,
    );
    expect(login.status).toBe(200);
    const cookie = login.headers.get("set-cookie")?.split(";", 1)[0] ?? "";
    const logout = await worker.fetch(
      new Request("https://draw.example/api/admin/logout", {
        method: "POST",
        headers: { cookie, "cf-connecting-ip": "203.0.113.55" },
      }),
      auth.env,
    );
    expect(logout.status).toBe(200);

    const authRows = auth.d1.sqlite
      .prepare("SELECT operation, result, details FROM audit_logs ORDER BY id")
      .all() as Array<{
      operation: string;
      result: string;
      details: string | null;
    }>;
    const loginRows = authRows.filter((row) => row.operation === "admin_login");
    expect(loginRows.map((row) => row.result)).toEqual(["failed", "success"]);
    expect(JSON.parse(loginRows[1]?.details ?? "{}")).toMatchObject({
      ip: "203.0.113.55",
      userAgent: "Login browser",
    });
    const logoutRow = authRows.find((row) => row.operation === "admin_logout");
    expect(JSON.parse(logoutRow?.details ?? "{}")).toMatchObject({
      ip: "203.0.113.55",
    });
  });

  it("filters audit logs and exports the filtered range as CSV", async () => {
    const { env, d1 } = createTestWorkerContext();
    const insert = d1.sqlite.prepare(
      `INSERT INTO audit_logs (operation, work_id, actor, created_at, result, details)
       VALUES (?, ?, ?, ?, ?, ?)`,
    );
    insert.run(
      "submit_work",
      null,
      "alice",
      1_700_000_000_000,
      "success",
      JSON.stringify({ ip: "203.0.113.10", userAgent: "Chrome Test" }),
    );
    insert.run(
      "like_work",
      null,
      "visitor",
      1_700_000_100_000,
      "success",
      JSON.stringify({ ip: "198.51.100.20", userAgent: "Safari Test" }),
    );
    insert.run(
      "admin_login",
      null,
      "owner",
      1_700_000_200_000,
      "success",
      JSON.stringify({ ip: "203.0.113.10", userAgent: "Admin Test" }),
    );

    const headers = { "x-dev-admin-email": "admin@example.com" };
    const fetchLogs = async (query: string) =>
      parseSuccess<{
        items: Array<{
          operation: string;
          details: Record<string, unknown> | null;
        }>;
      }>(
        await worker.fetch(
          new Request(`https://draw.example/api/admin/logs?${query}`, {
            headers,
          }),
          env,
        ),
      );

    const byOperation = await fetchLogs("operation=like_work");
    expect(byOperation.items).toHaveLength(1);
    expect(byOperation.items[0]?.operation).toBe("like_work");

    const byIp = await fetchLogs("q=203.0.113.10");
    expect(byIp.items.map((item) => item.operation).sort()).toEqual([
      "admin_login",
      "submit_work",
    ]);

    const byBrowser = await fetchLogs("q=Safari");
    expect(byBrowser.items.map((item) => item.operation)).toEqual([
      "like_work",
    ]);

    const byRange = await fetchLogs(
      `from=${1_700_000_050_000}&to=${1_700_000_150_000}`,
    );
    expect(byRange.items.map((item) => item.operation)).toEqual(["like_work"]);

    const escaped = await fetchLogs("q=100%25");
    expect(escaped.items).toHaveLength(0);

    const exportResponse = await worker.fetch(
      new Request(
        "https://draw.example/api/admin/logs/export?operation=like_work",
        { headers },
      ),
      env,
    );
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers.get("content-type")).toContain("text/csv");
    expect(exportResponse.headers.get("content-disposition")).toContain(
      "doodlebook-logs-",
    );
    expect(exportResponse.headers.get("x-log-count")).toBe("1");
    const bytes = new Uint8Array(await exportResponse.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csv = new TextDecoder().decode(bytes);
    expect(csv).toContain("id,created_at_ms,time_iso,operation,result,actor");
    expect(csv).toContain("like_work");
    expect(csv).toContain("198.51.100.20");
    expect(csv).toContain("Safari Test");
    expect(csv).not.toContain("submit_work");

    const exportLog = d1.sqlite
      .prepare(
        "SELECT details FROM audit_logs WHERE operation = 'logs_export' ORDER BY id DESC",
      )
      .get() as { details: string | null };
    expect(JSON.parse(exportLog.details ?? "{}")).toMatchObject({
      operation: "like_work",
      count: 1,
    });

    const invalid = await worker.fetch(
      new Request("https://draw.example/api/admin/logs?from=abc", { headers }),
      env,
    );
    expect(invalid.status).toBe(400);
  });
});
