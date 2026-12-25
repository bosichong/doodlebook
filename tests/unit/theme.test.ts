import { afterEach, describe, expect, it, vi } from "vitest";
import { initTheme } from "../../apps/web/src/features/theme";

const installDocument = (): Record<string, string> => {
  const dataset: Record<string, string> = {};
  vi.stubGlobal("document", {
    documentElement: { dataset },
  });
  return dataset;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("theme overrides", () => {
  it("applies an explicit dark theme from the URL", () => {
    const dataset = installDocument();

    initTheme("?mode=full&theme=dark");

    expect(dataset.theme).toBe("dark");
  });

  it("leaves the automatic theme untouched for unknown values", () => {
    const dataset = installDocument();

    initTheme("?theme=sepia");

    expect(dataset.theme).toBeUndefined();
  });
});
