import { describe, expect, it } from "vitest";
import worker from "../../worker/src/index";
import type {
  AdminStats,
  AdminWorkListPayload,
  PublicWork,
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
    expect(r2.objects.size).toBe(4);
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

  it("stores and returns periodic snapshots", async () => {
    const { env, r2 } = createTestWorkerContext();
    const recording = createRecording(1, [
      {
        eventIndex: 3,
        time: 18,
        historyCursor: 1,
      },
    ]);
    const response = await worker.fetch(createWorkRequest({ recording }), env);
    expect(response.status).toBe(201);
    const { work } = await parseSuccess<{ work: PublicWork }>(response);
    const recordingResponse = await worker.fetch(
      new Request(`https://draw.example/api/works/${work.id}/recording`),
      env,
    );
    const returned = await parseSuccess<{
      snapshots: Array<{ imageData?: string; imageKey?: string }>;
    }>(recordingResponse);
    expect(returned.snapshots).toHaveLength(1);
    expect(returned.snapshots[0]?.imageData).toMatch(
      /^data:image\/png;base64,/u,
    );
    expect(returned.snapshots[0]?.imageKey).toContain("snapshot-001.png");
    expect(r2.objects.size).toBe(5);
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
      `property="og:image" content="https://draw.example/media/${work.id}/share-card.png`,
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
    expect(r2.objects.size).toBe(4);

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

  it("updates work text and replaces the share card together", async () => {
    const { env, r2, d1 } = createTestWorkerContext();
    const { work } = await parseSuccess<{ work: PublicWork }>(
      await worker.fetch(createWorkRequest(), env),
    );
    const row = d1.sqlite
      .prepare("SELECT share_key FROM works WHERE id = ?")
      .get(work.id) as { share_key: string };
    const oldBytes = r2.objects.get(row.share_key)?.bytes;

    const form = new FormData();
    form.set("title", "Updated title");
    form.set("nickname", "Updated author");
    form.set("description", "Updated message");
    form.set(
      "shareCard",
      new Blob([Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])], {
        type: "image/png",
      }),
      "share-card.png",
    );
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
    expect(r2.objects.get(row.share_key)?.bytes).not.toEqual(oldBytes);
  });
});
