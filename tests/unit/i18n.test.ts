import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getLocale,
  t,
  translateApiError,
  translateOptional,
} from "../../apps/web/src/features/i18n";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("client i18n", () => {
  it("always uses Simplified Chinese", () => {
    vi.stubGlobal("navigator", { language: "en-US", languages: ["en-US"] });
    expect(getLocale()).toBe("zh-CN");
    expect(t("home.title")).toBe("随手画几笔。");
  });

  it("interpolates messages and translates known API error codes", () => {
    expect(t("workbench.cooldown", { seconds: 12 })).toBe(
      "请等待 12 秒后再发布。",
    );
    expect(translateApiError("SUBMISSIONS_DISABLED", "fallback")).toBe(
      "投稿暂未开放。",
    );
    expect(translateOptional("not.a.real.key", "fallback")).toBe("fallback");
  });
});
