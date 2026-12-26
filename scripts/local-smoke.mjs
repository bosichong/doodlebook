import assert from "node:assert/strict";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../worker/src/index.ts";
import { createLocalWorkerEnv } from "../worker/local-runtime.mjs";

const projectRoot = resolve(fileURLToPath(new URL("..", import.meta.url)));
const tempRoot = mkdtempSync(join(tmpdir(), "doodlebook-local-smoke-"));
const runtime = createLocalWorkerEnv(projectRoot, { dataRoot: tempRoot });
let adminCookie = "";

const request = (path, init) =>
  worker.fetch(
    new Request(`https://local.doodlebook.test${path}`, init),
    runtime.env,
  );
const adminRequest = (path, init = {}) => {
  const headers = new Headers(init.headers);
  headers.set("cookie", adminCookie);
  return request(path, { ...init, headers });
};

const parseSuccess = async (response) => {
  assert.equal(
    response.ok,
    true,
    `Expected success, received ${response.status}`,
  );
  const payload = await response.json();
  assert.equal(payload.ok, true);
  return payload.data;
};

const countFiles = (directory) => {
  const count = (path) =>
    readdirSync(path, { withFileTypes: true }).reduce((total, entry) => {
      const entryPath = join(path, entry.name);
      if (entry.isDirectory()) {
        return total + count(entryPath);
      }
      return total + (entry.name.endsWith(".meta.json") ? 0 : 1);
    }, 0);

  try {
    return count(directory);
  } catch {
    return 0;
  }
};

const listObjectKeys = (directory) => {
  const keys = [];
  const visit = (path) => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const entryPath = join(path, entry.name);
      if (entry.isDirectory()) {
        visit(entryPath);
      } else if (!entry.name.endsWith(".meta.json")) {
        keys.push(entryPath.slice(directory.length + 1));
      }
    }
  };

  try {
    visit(directory);
  } catch {
    return keys;
  }
  return keys;
};

const createWorkForm = () => {
  const form = new FormData();
  const png = new Uint8Array(45);
  png.set([137, 80, 78, 71, 13, 10, 26, 10]);
  png.set([0, 0, 0, 13], 8);
  png.set([73, 72, 68, 82], 12);
  const pngView = new DataView(png.buffer);
  pngView.setUint32(16, 640);
  pngView.setUint32(20, 480);
  png.set([8, 2, 0, 0, 0], 24);
  png.set([73, 69, 78, 68], 37);

  const webp = new Uint8Array(30);
  webp.set([82, 73, 70, 70], 0);
  const webpView = new DataView(webp.buffer);
  webpView.setUint32(4, 22, true);
  webp.set([87, 69, 66, 80], 8);
  webp.set([86, 80, 56, 32], 12);
  webpView.setUint32(16, 10, true);
  webp.set([0x9d, 0x01, 0x2a], 23);
  webpView.setUint16(26, 480, true);
  webpView.setUint16(28, 360, true);
  const recording = {
    version: 1,
    canvas: { width: 640, height: 480 },
    duration: 15,
    events: [
      {
        type: "stroke_start",
        time: 5,
        strokeId: "stroke-1",
        tool: "pen",
        color: "#000000",
        size: 3,
        point: { x: 0.2, y: 0.2, time: 5, pressure: 0.5 },
        historyFrom: 0,
        historyTo: 0,
      },
      {
        type: "stroke_points",
        time: 10,
        strokeId: "stroke-1",
        points: [{ x: 0.7, y: 0.7, time: 10, pressure: 0.5 }],
        historyFrom: 0,
        historyTo: 0,
      },
      {
        type: "stroke_end",
        time: 15,
        strokeId: "stroke-1",
        historyFrom: 0,
        historyTo: 1,
      },
    ],
    snapshots: [],
  };

  form.set("nickname", "本地部署验证");
  form.set("email", "local-smoke@example.com");
  form.set("website", "local.example.com");
  form.set("description", "本地管理全链路");
  form.set("title", "");
  form.set("original", new Blob([png], { type: "image/png" }), "original.png");
  form.set(
    "thumbnail",
    new Blob([webp], { type: "image/webp" }),
    "thumbnail.webp",
  );
  form.set("recording", JSON.stringify(recording));
  return form;
};

try {
  const health = await parseSuccess(await request("/api/health"));
  assert.equal(health.status, "ok");

  const home = await request("/");
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert.match(homeHtml, /drawing-canvas/u);
  const assetPaths = [
    ...new Set(
      [...homeHtml.matchAll(/(?:src|href)="(\/[^"?#]+)/gu)]
        .map((match) => match[1])
        .filter(
          (path) =>
            !path.startsWith("/api") &&
            !path.startsWith("/media") &&
            !path.startsWith("/admin") &&
            path !== "/",
        ),
    ),
  ];
  for (const assetPath of assetPaths) {
    assert.equal((await request(assetPath)).status, 200, assetPath);
  }

  const embedBuilderRedirect = await request("/embed");
  assert.equal(embedBuilderRedirect.status, 302);
  const embedLoginUrl = new URL(
    embedBuilderRedirect.headers.get("location") ?? "",
  );
  assert.equal(embedLoginUrl.pathname, "/admin/login");
  assert.equal(embedLoginUrl.searchParams.get("next"), "/embed");
  assert.equal((await request("/embed?mode=full")).status, 200);

  const adminRedirect = await request("/admin");
  assert.equal(adminRedirect.status, 302);
  assert.equal(
    new URL(adminRedirect.headers.get("location") ?? "").pathname,
    "/admin/login",
  );
  const loginPage = await request("/admin/login");
  assert.equal(loginPage.status, 200);
  assert.match(await loginPage.text(), /id="admin-login-form"/u);
  const unauthorized = await request("/api/admin/stats");
  assert.equal(unauthorized.status, 401);
  const loginResponse = await request("/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username: "admin", password: "admin" }),
  });
  assert.equal(
    await parseSuccess(loginResponse).then((user) => user.username),
    "admin",
  );
  adminCookie = (loginResponse.headers.get("set-cookie") ?? "").split(
    ";",
    1,
  )[0];
  assert.ok(adminCookie.startsWith("doodlebook_admin_session="));

  const adminPage = await adminRequest("/admin");
  assert.equal(adminPage.status, 200);
  const adminHtml = await adminPage.text();
  assert.match(adminHtml, /data-admin-app|admin-app/u);
  assert.match(adminHtml, /name="pageCopy\.tagline"/u);
  assert.match(adminHtml, /href="\/embed"/u);

  const embedPage = await adminRequest("/embed");
  assert.equal(embedPage.status, 200);
  const embedHtml = await embedPage.text();
  assert.match(embedHtml, /data-embed-preview-frame/u);
  assert.match(embedHtml, /href="\/admin"/u);

  const initialStats = await parseSuccess(
    await adminRequest("/api/admin/stats"),
  );
  assert.equal(initialStats.total, 0);
  const initialSettings = await parseSuccess(
    await adminRequest("/api/admin/settings"),
  );
  assert.equal(initialSettings.pageWidth, 700);
  assert.equal(initialSettings.canvasWidth, 640);
  assert.equal(initialSettings.canvasHeight, 480);

  const updatedSettings = await parseSuccess(
    await adminRequest("/api/admin/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        pageWidth: 960,
        homeTitle: "本地部署首页",
        galleryHeading: "本地管理验证",
        pageCopy: {
          tagline: "本地通用标语",
        },
      }),
    }),
  );
  assert.equal(updatedSettings.pageWidth, 960);
  assert.equal(updatedSettings.homeTitle, "本地部署首页");
  assert.equal(updatedSettings.pageCopy.tagline, "本地通用标语");

  const created = await parseSuccess(
    await request("/api/works", {
      method: "POST",
      body: createWorkForm(),
      headers: { "cf-connecting-ip": "127.0.0.1" },
    }),
  );
  const workId = created.work.id;
  assert.equal(created.work.nickname, "本地部署验证");
  assert.match(
    created.work.imageUrl,
    new RegExp(`/media/${workId}/original\\.png$`, "u"),
  );

  const objectKeys = listObjectKeys(join(tempRoot, "r2"));
  assert.equal(objectKeys.length, 3);
  assert.equal(
    objectKeys.some(
      (key) =>
        key.includes("/shares/") ||
        key.includes("/snapshots/") ||
        key.endsWith("share-card.png"),
    ),
    false,
  );

  const adminWorks = await parseSuccess(await adminRequest("/api/admin/works"));
  assert.equal(
    adminWorks.items.some((work) => work.id === workId),
    true,
  );

  await parseSuccess(
    await adminRequest(`/api/admin/works/${workId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "hidden" }),
    }),
  );
  assert.equal((await request(`/api/works/${workId}`)).status, 404);
  await parseSuccess(
    await adminRequest(`/api/admin/works/${workId}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ status: "published" }),
    }),
  );
  assert.equal((await request(`/api/works/${workId}`)).status, 200);

  const editForm = new FormData();
  editForm.set("nickname", "本地管理已编辑");
  editForm.set("description", "编辑后内容");
  editForm.set("website", "edited.example.com");
  const edited = await parseSuccess(
    await adminRequest(`/api/admin/works/${workId}`, {
      method: "PATCH",
      body: editForm,
    }),
  );
  assert.equal(edited.nickname, "本地管理已编辑");

  const logs = await parseSuccess(await adminRequest("/api/admin/logs"));
  assert.equal(
    logs.items.some((log) => log.operation === "update_work"),
    true,
  );

  const deleted = await parseSuccess(
    await adminRequest(`/api/admin/works/${workId}`, {
      method: "DELETE",
    }),
  );
  assert.equal(deleted.status, "deleted");
  assert.equal(deleted.cleanup, "success");
  assert.equal(countFiles(join(tempRoot, "r2")), 0);

  await parseSuccess(
    await adminRequest("/api/admin/logout", {
      method: "POST",
    }),
  );
  adminCookie = "";
  assert.equal((await request("/api/admin/stats")).status, 401);

  console.log(
    JSON.stringify(
      {
        ok: true,
        staticAssetsChecked: assetPaths.length,
        localAdmin: "admin",
        management: [
          "stats",
          "settings",
          "work list",
          "edit work",
          "hide",
          "restore",
          "audit logs",
          "delete + R2 cleanup",
        ],
        storedObjectsPerWork: objectKeys,
      },
      null,
      2,
    ),
  );
} finally {
  runtime.localData.database.close();
  rmSync(tempRoot, { recursive: true, force: true });
}
