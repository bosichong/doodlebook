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
            projectId: "doodlebook",
            pageTitle: "Doodlebook",
            pageWidth: 680,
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
    expect(style.setProperty).toHaveBeenCalledWith("--content-width", "680px");
  });
});
