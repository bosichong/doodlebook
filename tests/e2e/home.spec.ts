import { expect, test, type Page } from "playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    if (!localStorage.getItem("doodlebook.locale")) {
      localStorage.setItem("doodlebook.locale", "zh-CN");
    }
  });
});

// 独立页面默认关闭（只走嵌入视图）；E2E 用例需要访问首页/广场/文档等，先打开。
test.beforeAll(async ({ request }) => {
  const login = await request.post("/api/admin/login", {
    data: { username: "admin", password: "admin" },
  });
  if (!login.ok()) {
    throw new Error(`Admin login failed: ${login.status()}`);
  }
  const patch = await request.patch("/api/admin/settings", {
    data: { standaloneSiteEnabled: true },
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

const imageHash = async (page: Page, url: string): Promise<number[]> =>
  page.evaluate(async (imageUrl) => {
    const image = new Image();
    image.src = imageUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("Canvas 2D context is unavailable.");
    }
    context.drawImage(image, 0, 0);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      pixels.buffer as ArrayBuffer,
    );
    return Array.from(new Uint8Array(digest));
  }, url);

const publishCurrentWork = async (
  page: Page,
  nickname: string,
): Promise<string> => {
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
  const id = new URL(page.url()).pathname.split("/").pop() ?? "";
  return new URL(`/media/${id}/original.png`, page.url()).href;
};

test("draws, undoes, redoes, and confirms clear", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("main h1").first()).toContainText("随手画几笔");
  await expect(page.locator("#drawing-canvas")).toHaveAttribute("width", "640");
  await expect(page.locator("#drawing-canvas")).toHaveAttribute(
    "height",
    "480",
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
  await expect(undo).toBeDisabled();
  await expect(redo).toBeDisabled();
});

test("shows black and white with a grid color picker", async ({ page }) => {
  await page.goto("/");

  const black = page.locator('[data-color="#000000"]');
  const white = page.locator('[data-color="#ffffff"]');
  const picker = page.locator("[data-color-picker-trigger]");
  const palette = page.locator("[data-color-palette]");

  await expect(black).toHaveAttribute("aria-pressed", "true");
  await expect(white).toHaveAttribute("aria-pressed", "false");
  await expect(picker).toHaveAttribute("aria-expanded", "false");
  await expect(palette).toBeHidden();

  await picker.click();
  await expect(picker).toHaveAttribute("aria-expanded", "true");
  await expect(palette).toBeVisible();
  await expect(palette.locator("[data-color]")).toHaveCount(56);

  await palette.locator('[data-color="#ef4444"]').click();
  await expect(palette).toBeHidden();
  await expect(picker).toHaveAttribute("data-active", "true");
  await expect(palette.locator('[data-color="#ef4444"]')).toHaveAttribute(
    "aria-pressed",
    "true",
  );

  await picker.click();
  await page.keyboard.press("Escape");
  await expect(palette).toBeHidden();
  await expect(picker).toBeFocused();
});

test("restores a local draft without storing email", async ({ page }) => {
  await page.goto("/");
  await drawStroke(page, [0.2, 0.3], [0.65, 0.55]);
  await page
    .locator('#publish-form textarea[name="description"]')
    .fill("Draft message");
  await page.locator('[name="nickname"]').fill("Draft author");
  await page.locator('[name="email"]').fill("not-in-draft@example.com");
  await page.locator('[name="website"]').fill("draft.example.com");
  await expect(page.locator("[data-draft-status]")).toContainText(
    "草稿已自动保存",
    { timeout: 3_000 },
  );

  await page.reload();
  await expect(
    page.locator('#publish-form textarea[name="description"]'),
  ).toHaveValue("Draft message");
  await expect(page.locator('[name="nickname"]')).toHaveValue("Draft author");
  await expect(page.locator('[name="website"]')).toHaveValue(
    "draft.example.com",
  );
  await expect(page.locator('[name="email"]')).toHaveValue("");
  await expect(page.locator('[data-action="undo"]')).toBeEnabled();
});

test("publishes a work, plays its replay by default, and shows the message", async ({
  page,
}) => {
  await page.goto("/");
  const originalImageUrl = await publishCurrentWork(page, "E2E 中文作者");

  await expect(
    page.getByRole("heading", { name: "E2E 中文作者" }),
  ).toBeVisible();
  const detailLike = page.locator("[data-detail-like]");
  const detailLikeCount = page.locator("[data-detail-like-count]");
  await expect(detailLikeCount).toHaveText("0");
  await detailLike.click();
  await expect(detailLikeCount).toHaveText("1");
  await expect(detailLike).toHaveClass(/is-liked/u);
  await expect(detailLike).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(detailLike).toHaveClass(/is-liked/u);
  await expect(detailLike).toHaveAttribute("aria-pressed", "true");
  await detailLike.click();
  await expect(detailLikeCount).toHaveText("1");
  await expect(page.locator("#work-description")).toContainText(
    "E2E 中文作者 message",
  );
  await expect(page.locator("#work-message-nickname")).toHaveText(
    "E2E 中文作者",
  );
  await expect(page.locator("#work-website")).toContainText(
    "https://playwright.example.com/",
  );
  await expect(page.locator(".replay-panel")).toBeVisible();
  await expect(page.locator(".detail-message-panel")).toBeVisible();
  expect(
    await page
      .locator("[data-work-content]")
      .evaluate((root) =>
        Array.from(
          root.querySelectorAll(
            ".replay-panel, .detail-message-panel, .detail-secondary",
          ),
        ).map((element) => element.classList[0]),
      ),
  ).toEqual(["replay-panel", "detail-message-panel", "detail-secondary"]);
  await expect(page.locator(".detail-actions button")).toHaveCount(1);

  const replayControls = page.locator("[data-replay-controls]");
  await expect(replayControls).toBeVisible();
  await expect(replayControls).toHaveAttribute("data-autoplay", "true");
  await expect
    .poll(
      async () => Number(await page.locator("#replay-progress").inputValue()),
      { timeout: 3_000 },
    )
    .toBeGreaterThan(0);
  await expect(page.locator("#replay-speed")).toHaveValue("2");
  const replayDuration = Number(
    await page.locator("#replay-progress").getAttribute("max"),
  );
  await page.locator("#replay-progress").fill(String(replayDuration));
  expect(await canvasHash(page, "#replay-canvas")).toEqual(
    await imageHash(page, originalImageUrl),
  );

  await page.goto("/gallery");
  await expect(page.locator("[data-gallery-grid]")).toHaveCSS(
    "display",
    "grid",
  );
  const card = page
    .locator(".gallery-card")
    .filter({ hasText: "E2E 中文作者" })
    .first();
  const likeButton = card.locator(".gallery-like-button");
  await expect(likeButton.locator(".gallery-like-count")).toHaveText("1");
  await expect(likeButton).toHaveClass(/is-liked/u);
  await expect(likeButton).toHaveAttribute("aria-pressed", "true");
  await likeButton.hover();
  await expect(likeButton.locator(".like-heart path")).toHaveCSS(
    "fill",
    "rgb(229, 72, 77)",
  );
  await likeButton.click();
  await expect(likeButton.locator(".gallery-like-count")).toHaveText("1");
  await page.reload();
  await expect(likeButton).toHaveClass(/is-liked/u);
  await expect(likeButton).toHaveAttribute("aria-pressed", "true");
});

test("switches embed modes and exposes gallery-only layout", async ({
  page,
}) => {
  await page.goto("/embed");
  await expect(page).toHaveURL(/\/admin\/login\?next=%2Fembed/u);
  await page.locator('#admin-login-form [name="username"]').fill("admin");
  await page.locator('#admin-login-form [name="password"]').fill("admin");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/embed$/u);
  await expect(page.locator("[data-embed-builder]")).toBeVisible();
  await expect(page.locator("[data-embed-full]")).toBeHidden();
  const code = page.locator("[data-embed-code]");
  const preview = page.locator("[data-embed-preview-frame]");
  const previewDocument = page.frameLocator("[data-embed-preview-frame]");
  await expect(code).toHaveValue(/\/embed\.js/u);
  await expect(code).toHaveValue(/data-mode="full"/u);
  await expect(preview).toBeVisible();
  await expect(preview).toHaveAttribute("src", /mode=full/u);
  await expect(
    page.locator('[data-embed-preview-mode="full"]'),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-embed-mode-help]")).toContainText(
    "同时显示绘画画板",
  );

  await page.locator("[data-embed-mode-select]").selectOption("canvas");
  await expect(code).toHaveValue(/data-mode="canvas"/u);
  await expect(preview).toHaveAttribute("src", /mode=canvas/u);
  await expect(
    page.locator('[data-embed-preview-mode="canvas"]'),
  ).toHaveAttribute("aria-selected", "true");
  await expect(previewDocument.locator("#drawing-canvas")).toBeVisible();
  await expect(page.locator("[data-embed-mode-help]")).toContainText(
    "只显示绘画画板和发布表单",
  );

  await page.locator("[data-embed-mode-select]").selectOption("gallery");
  await expect(code).toHaveValue(/data-mode="gallery"/u);
  await expect(preview).toHaveAttribute("src", /mode=gallery/u);
  await expect(previewDocument.locator("[data-embed-gallery]")).toBeVisible();
  await expect(page.locator("[data-embed-mode-help]")).toContainText(
    "只显示公开留言墙",
  );

  await page.locator('[data-embed-preview-mode="full"]').click();
  await expect(page.locator("[data-embed-mode-select]")).toHaveValue("full");
  await expect(preview).toHaveAttribute("src", /mode=full/u);

  await page.goto("/embed?mode=gallery");
  await expect(page.locator("[data-embed-full]")).toBeHidden();
  await expect(page.locator("[data-embed-gallery]")).toBeVisible();

  await page.goto("/embed?mode=full");
  await expect(page.locator("[data-embed-full]")).toBeVisible();
  await expect(page.locator("#drawing-canvas")).toBeVisible();
  await expect(page.locator("[data-embed-gallery]")).toBeVisible();

  await page.goto("/embed?mode=canvas");
  await expect(page.locator("[data-embed-full]")).toBeVisible();
  await expect(page.locator("#drawing-canvas")).toBeVisible();
  await expect(page.locator("[data-embed-gallery]")).toBeHidden();
});

test("mounts the one-script embed loader", async ({ page }) => {
  await page.goto("/embed-test");
  const frame = page.locator(".embed-host-test iframe");
  await expect(frame).toBeVisible();
  await expect(frame).toHaveAttribute("src", /\/embed\?mode=full/u);
  await expect(frame).toHaveAttribute("allow", "clipboard-write");
});

test("serves the in-project help documentation", async ({ page }) => {
  await page.goto("/docs");
  await expect(
    page.getByRole("heading", {
      name: "使用帮助",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator(".site-header a[href='/docs']")).toBeVisible();
  await expect(page.locator(".docs-section")).toHaveCount(2);
  await expect(page.locator("a[href='/docs/admin']")).toHaveCount(0);

  await page.goto("/docs/admin");
  await expect(
    page.getByRole("heading", {
      name: "管理员文档",
      level: 1,
    }),
  ).toBeVisible();
  await expect(page.locator(".docs-section")).toHaveCount(4);
  await expect(page.locator("[data-docs-embed-code]")).toContainText(
    `${new URL("/embed.js", page.url()).href}`,
  );
});

test("adapts gallery columns to the page width and uses one column on narrow screens", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const configLoaded = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/config",
  );
  await page.goto("/gallery");
  await configLoaded;
  await page.waitForFunction(
    () =>
      document.documentElement.style.getPropertyValue("--content-width") !== "",
  );

  await page.evaluate(() => {
    const element = document.createElement("div");
    element.className = "gallery-grid";
    element.dataset.responsiveGallery = "true";
    for (let index = 0; index < 8; index += 1) {
      const item = document.createElement("div");
      item.textContent = String(index);
      element.appendChild(item);
    }
    document.querySelector("main")?.appendChild(element);
  });
  const responsiveGrid = page.locator("[data-responsive-gallery]");
  const countColumns = async (): Promise<number> =>
    responsiveGrid.evaluate((element) => {
      const items = Array.from(element.children) as HTMLElement[];
      const firstTop = items[0]?.getBoundingClientRect().top ?? 0;
      return items.filter(
        (item) => Math.abs(item.getBoundingClientRect().top - firstTop) < 1,
      ).length;
    });

  await page
    .locator("html")
    .evaluate((element) =>
      element.style.setProperty("--content-width", "1000px"),
    );
  expect(await countColumns()).toBe(4);

  await page
    .locator("html")
    .evaluate((element) =>
      element.style.setProperty("--content-width", "700px"),
    );
  expect(await countColumns()).toBe(3);

  await page.setViewportSize({ width: 600, height: 900 });
  expect(await countColumns()).toBe(2);

  await page.setViewportSize({ width: 430, height: 900 });
  expect(await countColumns()).toBe(1);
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
  await page.goto("/");
  await publishCurrentWork(page, "Admin moderation target");
  await page.goto("/admin/login");
  await page.locator('#admin-login-form [name="username"]').fill("admin");
  await page.locator('#admin-login-form [name="password"]').fill("admin");
  await page.getByRole("button", { name: "登录" }).click();
  await expect(page).toHaveURL(/\/admin$/u);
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
  let visibleRow = page
    .locator(".admin-work-row")
    .filter({ hasText: "Admin moderation target" })
    .first();

  await visibleRow.getByRole("button", { name: "编辑" }).click();
  await page
    .locator('#admin-edit-form [name="description"]')
    .fill("Admin edited message");
  await page.getByRole("button", { name: "保存修改" }).click();
  await expect(page.locator("[data-admin-works-message]")).toContainText(
    "作品文字已更新",
  );
  visibleRow = page
    .locator(".admin-work-row")
    .filter({ hasText: "Admin edited message" })
    .first();
  await expect(visibleRow).toBeVisible();

  page.once("dialog", (dialog) => dialog.accept());
  await visibleRow.getByRole("button", { name: "删除" }).click();
  await expect(page.locator("[data-admin-works-message]")).toContainText(
    "文件清理完成",
  );

  await page.locator("[data-admin-logout]").click();
  await expect(page).toHaveURL(/\/admin\/login$/u);
});
