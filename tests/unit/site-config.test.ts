import { afterEach, describe, expect, it, vi } from "vitest";
import { applySiteConfig } from "../../apps/web/src/features/site-config";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("site config page copy", () => {
  it("overrides non-empty copy fields and preserves localized defaults", async () => {
    const nodes = [
      {
        dataset: { configCopy: "tagline" },
        textContent: "Draw a little. Leave a memory.",
      },
      {
        dataset: { configCopy: "home.title" },
        textContent: "Draw a little.",
      },
    ];
    const style = { setProperty: vi.fn() };

    vi.stubGlobal("document", {
      title: "Doodlebook",
      documentElement: { dataset: {}, style },
      querySelectorAll: (selector: string) =>
        selector === "[data-config-copy]" ? nodes : [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          data: {
            pageTitle: "Doodlebook",
            pageWidth: 700,
            accentColor: "#557694",
            borderColor: "#546474",
            pageCopy: {
              tagline: "Draw and remember.",
              "home.title": "",
            },
          },
        }),
      ),
    );

    await applySiteConfig();

    expect(nodes[0]?.textContent).toBe("Draw and remember.");
    expect(nodes[1]?.textContent).toBe("Draw a little.");
    expect(style.setProperty).toHaveBeenCalledWith("--content-width", "700px");
  });

  it("treats builtin-valued copy as unset so i18n keeps the current language", async () => {
    vi.resetModules();
    const { applySiteConfig } =
      await import("../../apps/web/src/features/site-config");
    const nodes = [
      {
        dataset: { configCopy: "home.title" },
        textContent: "Draw a little.",
      },
      {
        dataset: { configCopy: "tagline" },
        textContent: "Draw a little. Leave a memory.",
      },
    ];

    vi.stubGlobal("document", {
      title: "Doodlebook",
      documentElement: { dataset: {}, style: { setProperty: vi.fn() } },
      querySelectorAll: (selector: string) =>
        selector === "[data-config-copy]" ? nodes : [],
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        Response.json({
          ok: true,
          data: {
            pageTitle: "Doodlebook",
            pageWidth: 700,
            accentColor: "#557694",
            borderColor: "#546474",
            // 后台保存时预填的内置默认值（zh-CN）与 en 内置值都不应覆盖翻译
            pageCopy: {
              "home.title": "随手画几笔。",
              tagline: "Draw a little. Leave a memory.",
            },
          },
        }),
      ),
    );

    await applySiteConfig();

    expect(nodes[0]?.textContent).toBe("Draw a little.");
    expect(nodes[1]?.textContent).toBe("Draw a little. Leave a memory.");
  });
});
