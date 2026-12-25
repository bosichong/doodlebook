import { expect, test, type Page } from "playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("doodlebook.locale")) {
      localStorage.setItem("doodlebook.locale", "zh-CN");
    }
  });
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

const canvasHash = async (page: Page, selector: string): Promise<number[]> =>
  page.locator(selector).evaluate(async (element) => {
    const canvas = element as HTMLCanvasElement;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D context is unavailable.");
    }
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      pixels.buffer as ArrayBuffer,
    );
    return Array.from(new Uint8Array(digest));
  });

const publishCurrentWork = async (
  page: Page,
  nickname: string,
): Promise<number[]> => {
  await drawStroke(page, [0.18, 0.22], [0.72, 0.7]);
  const originalHash = await canvasHash(page, "#drawing-canvas");
  await page.locator('[name="title"]').fill(`${nickname} doodle`);
  await page.locator('[name="description"]').fill(`${nickname} message`);
  await page.locator('[name="nickname"]').fill(nickname);
  await page.locator('[name="email"]').fill("playwright@example.com");
  await page.locator('[name="website"]').fill("playwright.example.com");
  await Promise.all([
    page.waitForURL(/\/works\/[0-9a-f-]+/u),
    page.locator(".publish-button").click(),
  ]);
  return originalHash;
};

test("draws, undoes, redoes, and confirms clear", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main h1").first()).toContainText("随手画几笔");
  await expect(page.locator("#drawing-canvas")).toHaveAttribute("width", "800");
  await expect(page.locator("#drawing-canvas")).toHaveAttribute(
    "height",
    "600",
  );

  await drawStroke(page, [0.15, 0.2], [0.7, 0.75]);
  const undo = page.locator('[data-action="undo"]');
  const redo = page.locator('[data-action="redo"]');
  await expect(undo).toBeEnabled();
  await expect(redo).toBeDisabled();

  await undo.click();
  await expect(redo).toBeEnabled();
  await redo.click();
  await expect(undo).toBeEnabled();

  await page.locator('[data-action="clear"]').click();
  await expect(page.locator("[data-clear-dialog]")).toBeVisible();
  await page.locator('[data-clear-confirm="true"]').click();
  await expect(undo).toBeEnabled();
});

test("restores a local draft without storing email", async ({ page }) => {
  await page.goto("/");
  await drawStroke(page, [0.2, 0.3], [0.65, 0.55]);
  await page.locator('[name="title"]').fill("Draft title");
  await page.locator('[name="description"]').fill("Draft message");
  await page.locator('[name="nickname"]').fill("Draft author");
  await page.locator('[name="email"]').fill("not-in-draft@example.com");
  await page.locator('[name="website"]').fill("draft.example.com");
  await expect(page.locator("[data-draft-status]")).toContainText(
    "草稿已自动保存",
    { timeout: 3_000 },
  );

  await page.reload();
  await expect(page.locator('[name="title"]')).toHaveValue("Draft title");
  await expect(page.locator('[name="description"]')).toHaveValue(
    "Draft message",
  );
  await expect(page.locator('[name="nickname"]')).toHaveValue("Draft author");
  await expect(page.locator('[name="website"]')).toHaveValue(
    "draft.example.com",
  );
  await expect(page.locator('[name="email"]')).toHaveValue("");
  await expect(page.locator('[data-action="undo"]')).toBeEnabled();
});

test("publishes a work and lazily loads its replay", async ({ page }) => {
  await page.goto("/");
  const originalHash = await publishCurrentWork(page, "E2E 中文作者");

  await expect(
    page.getByRole("heading", { name: "E2E 中文作者 doodle" }),
  ).toBeVisible();
  await expect(page.locator("#work-description")).toContainText(
    "E2E 中文作者 message",
  );
  await expect(page.locator("#work-description")).toContainText(
    "https://playwright.example.com/",
  );

  const loadReplay = page.locator("[data-load-replay]");
  await loadReplay.click();
  await expect(page.locator("[data-replay-controls]")).toBeVisible();
  await page.locator("#replay-play").click();
  await expect
    .poll(
      async () => Number(await page.locator("#replay-progress").inputValue()),
      { timeout: 3_000 },
    )
    .toBeGreaterThan(0);
  await page.locator("#replay-play").click();
  await expect(page.locator("#replay-speed")).toHaveValue("1");
  const replayDuration = Number(
    await page.locator("#replay-progress").getAttribute("max"),
  );
  await page.locator("#replay-progress").fill(String(replayDuration));
  expect(await canvasHash(page, "#replay-canvas")).toEqual(originalHash);
});

test("switches embed modes and exposes gallery-only layout", async ({
  page,
}) => {
  await page.goto("/embed?mode=gallery");
  await expect(page.locator("[data-embed-full]")).toBeHidden();
  await expect(page.locator("[data-embed-gallery]")).toBeVisible();

  await page.goto("/embed?mode=full");
  await expect(page.locator("[data-embed-full]")).toBeVisible();
  await expect(page.locator("#drawing-canvas")).toBeVisible();
  await expect(page.locator("[data-embed-gallery]")).toBeVisible();
});

test("switches and remembers English, Simplified Chinese, and Traditional Chinese", async ({
  page,
}) => {
  await page.goto("/");
  const selector = page.locator("[data-locale-select]").first();
  await expect(page.locator('[data-i18n="home.title"]')).toHaveText(
    "随手画几笔。",
  );

  await selector.selectOption("en");
  await expect(page.locator('[data-i18n="home.title"]')).toHaveText(
    "Draw a little.",
  );
  await expect(page.locator('nav [href="/gallery"]')).toHaveText("Gallery");
  await expect(page.locator(".publish-button")).toHaveText("Publish");

  await selector.selectOption("zh-TW");
  await expect(page.locator('[data-i18n="home.title"]')).toHaveText(
    "隨手畫幾筆。",
  );
  await expect(page.locator('nav [href="/gallery"]')).toHaveText("作品廣場");
  await expect(page.locator(".publish-button")).toHaveText("發布");

  await page.reload();
  await expect(page.locator('[data-i18n="home.title"]')).toHaveText(
    "隨手畫幾筆。",
  );
  await expect(page.locator("[data-locale-select]").first()).toHaveValue(
    "zh-TW",
  );
});

test("lets a local development admin hide, restore, and delete a work", async ({
  page,
}) => {
  await publishCurrentWork(page, "Admin moderation target");
  await page.goto("/admin");
  await expect(page.locator("[data-admin-stats]")).toBeVisible();
  const row = page
    .locator(".admin-work-row")
    .filter({ hasText: "Admin moderation target" })
    .first();
  await expect(row).toBeVisible();

  await row.getByRole("button", { name: "隐藏" }).click();
  await expect(page.locator("[data-admin-works-message]")).toContainText(
    "作品状态已更新",
  );
  const hiddenRow = page
    .locator(".admin-work-row")
    .filter({ hasText: "Admin moderation target" })
    .first();
  await expect(hiddenRow.locator(".status-pill")).toHaveText("隐藏");

  await hiddenRow.getByRole("button", { name: "恢复公开" }).click();
  await expect(page.locator("[data-admin-works-message]")).toContainText(
    "作品状态已更新",
  );
  const visibleRow = page
    .locator(".admin-work-row")
    .filter({ hasText: "Admin moderation target" })
    .first();
  page.once("dialog", (dialog) => dialog.accept());
  await visibleRow.getByRole("button", { name: "删除" }).click();
  await expect(page.locator("[data-admin-works-message]")).toContainText(
    "文件清理完成",
  );
});
