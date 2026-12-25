import { describe, expect, it } from "vitest";
import worker from "../../worker/src/index";
import type {
  AdminStats,
  AdminWorkListPayload,
  PublicConfig,
  PublicWork,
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
    const like = (ip: string) =>
      worker.fetch(
        new Request(`https://draw.example/api/works/${work.id}/likes`, {
          method: "POST",
          headers: { "cf-connecting-ip": ip },
        }),
        env,
      );

    const first = await parseSuccess<WorkLikeResult>(await like("203.0.113.1"));
    expect(first).toEqual({ liked: true, likeCount: 1 });

    const duplicate = await parseSuccess<WorkLikeResult>(
      await like("203.0.113.1"),
    );
    expect(duplicate).toEqual({ liked: true, likeCount: 1 });

    const secondVisitor = await parseSuccess<WorkLikeResult>(
      await like("203.0.113.2"),
    );
    expect(secondVisitor).toEqual({ liked: true, likeCount: 2 });

    const list = await parseSuccess<WorkListPayload>(
      await worker.fetch(new Request("https://draw.example/api/works"), env),
    );
    expect(list.items[0]?.likeCount).toBe(2);
  });

  it("requires a valid email but allows the website to be omitted", async () => {
    const { env } = createTestWorkerContext();
    const missingEmail = createWorkFormData();
    missingEmail.delete("email");
    const invalid = await worker.fetch(
      new Request("https://draw.example/api/works", {
        method: "POST",
        body: missingEmail,
      }),
      env,
    );
    expect(invalid.status).toBe(400);
    await expect(invalid.json()).resolves.toMatchObject({
      error: {
        code: "VALIDATION_ERROR",
        details: { fields: { email: "Email is required." } },
      },
    });

    const valid = await worker.fetch(createWorkRequest(), env);
    expect(valid.status).toBe(201);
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
});
