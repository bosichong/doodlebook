import { expect, test, type Page } from "playwright/test";

// 分享链路回归：嵌入页内点分享 → 剪贴板得到「宿主页面地址 + ?doodlebook=works/<id>」
// → 别人点开该链接 → embed.js 在宿主页面内嵌展示作品详情。
// hostUrl 由 embed.js 传入、经留言墙卡片链接带到详情页；不能靠 document.referrer
// （iframe 内翻页时 referrer 是嵌入页自身，跨域加载时又只剩 origin）。

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("doodlebook.locale")) {
      localStorage.setItem("doodlebook.locale", "zh-CN");
    }
  });
});

test.beforeAll(async ({ request }) => {
  const login = await request.post("/api/admin/login", {
    data: { username: "admin", password: "admin" },
  });
  if (!login.ok()) {
    throw new Error(`Admin login failed: ${login.status()}`);
  }
  const patch = await request.patch("/api/admin/settings", {
    data: {
      standaloneSiteEnabled: true,
      // 并行用例共享本机 IP：关掉服务端发布冷却，避免发布互相拦截导致超时
      submissionCooldownMs: 0,
    },
  });
  if (!patch.ok()) {
    throw new Error(`Enabling standalone pages failed: ${patch.status()}`);
  }
});

const drawStroke = async (
  page: Page,
  from: [number, number],
  to: [number, number],
): Promise<void> => {
  const canvas = page.locator("#drawing-canvas");
  const box = await canvas.boundingBox();
  if (!box) {
    throw new Error("Drawing canvas is not visible.");
  }
  await page.mouse.move(
    box.x + box.width * from[0],
    box.y + box.height * from[1],
  );
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * to[0], box.y + box.height * to[1], {
    steps: 8,
  });
  await page.waitForTimeout(25);
  await page.mouse.up();
};

const publishWork = async (page: Page, nickname: string): Promise<string> => {
  await drawStroke(page, [0.18, 0.22], [0.72, 0.7]);
  await page
    .locator('#publish-form textarea[name="description"]')
    .fill(`${nickname} message`);
  await page.locator('[name="nickname"]').fill(nickname);
  await page.locator('[name="email"]').fill("playwright@example.com");
  await page.locator('[name="website"]').fill("playwright.example.com");
  await Promise.all([
    page.waitForURL(/\/works\/[0-9a-f-]+/u),
    page.locator(".publish-button").click(),
  ]);
  return new URL(page.url()).pathname.split("/").pop() ?? "";
};

test("share link inside embed points back to the host page", async ({
  page,
}) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);

  // 1) 发布一篇作品，供留言墙展示
  await page.goto("/");
  const workId = await publishWork(page, "E2E 分享作者");

  // 2) 宿主页面（模拟博客）内嵌留言墙，hostUrl 由 embed.js 传入
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    frame.src = "/embed/gallery?hostUrl=http://127.0.0.1:8787/blog/doodle-post";
    document.body.appendChild(frame);
  });
  const grid = page.frameLocator("iframe[src*='/embed/gallery']");
  await grid
    .locator(`.gallery-card[data-work-id="${workId}"] .gallery-card-link`)
    .waitFor();
  await grid
    .locator(`.gallery-card[data-work-id="${workId}"] .gallery-card-link`)
    .click();

  // iframe 已导航到作品详情页：按 URL 找 frame（导航有延迟，轮询等待）
  const findDetailFrame = () =>
    page
      .frames()
      .find(
        (frame) =>
          frame !== page.mainFrame() &&
          frame.url().includes(`/works/${workId}`),
      );
  await expect.poll(() => findDetailFrame()).toBeTruthy();
  const detailFrame = findDetailFrame();
  if (!detailFrame) {
    throw new Error("Detail frame not found");
  }
  await detailFrame.waitForSelector("#work-title");

  // 卡片链接把 hostUrl 带到了详情页（分享链接拼接的数据来源）
  expect(detailFrame?.url()).toContain("hostUrl=http");

  // 3) 详情页点分享：剪贴板应是宿主页面地址 + doodlebook 参数
  await detailFrame.click('[data-work-action="share"]');
  await detailFrame.waitForFunction(
    ({ id }) =>
      navigator.clipboard
        .readText()
        .then((text) => text.includes(`works/${id}`)),
    { id: workId },
    { timeout: 5_000 },
  );
  const shared = await detailFrame.evaluate(() =>
    navigator.clipboard.readText(),
  );
  const shareUrl = shared.split("\n\n").pop() ?? "";
  expect(shareUrl).toContain("http://127.0.0.1:8787/blog/doodle-post");
  expect(new URL(shareUrl).searchParams.get("doodlebook")).toBe(
    `works/${workId}`,
  );
  // 回归断言：不能是嵌入页自身的地址（旧实现 document.referrer 的产物）
  expect(shared).not.toContain("/embed/gallery");

  // 4) 别人点开分享链接：宿主页面加载 embed.js，看到 ?doodlebook= 后内嵌作品详情
  await page.goto(`/embed-test?doodlebook=works/${workId}`);
  const embedded = page.frameLocator("iframe[title='Doodlebook work detail']");
  await embedded.locator("#work-title").waitFor();
  const frameSrc = await page.evaluate(() => {
    const frame = document.querySelector(
      "iframe[title='Doodlebook work detail']",
    ) as HTMLIFrameElement | null;
    return frame?.src ?? "";
  });
  expect(frameSrc).toContain(`/works/${workId}`);
  expect(frameSrc).toContain("hostUrl=http");

  // 5) 分享模式下点「返回」：回宿主嵌入页首页（去掉 doodlebook 参数），而非 iframe 内后退
  await embedded.locator("[data-embed-back-button]").click();
  await page.waitForURL("**/embed-test", { timeout: 5_000 });
  expect(page.url()).not.toContain("doodlebook");
});
