import { afterEach, describe, expect, it, vi } from "vitest";
import {
  applyDefaultLocale,
  getLocale,
  setLocale,
  t,
  translateApiError,
} from "../../apps/web/src/features/i18n";

const installBrowserStubs = (language: string): Map<string, string> => {
  const storage = new Map<string, string>();
  vi.stubGlobal("document", {
    cookie: "",
    documentElement: {
      dataset: {},
      lang: "",
    },
  });
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  });
  vi.stubGlobal("navigator", {
    language,
    languages: [language],
  });
  return storage;
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("client i18n", () => {
  it("detects Traditional Chinese from the browser language", () => {
    installBrowserStubs("zh-TW");
    expect(getLocale()).toBe("zh-TW");
    expect(t("form.publish")).toBe("發布");
  });

  it("switches all supported languages and stores the preference", () => {
    const storage = installBrowserStubs("en-US");
    expect(getLocale()).toBe("en");
    expect(t("home.title")).toBe("Draw a little.");

    setLocale("zh-CN", false);
    expect(storage.get("doodlebook.locale")).toBe("zh-CN");
    expect(getLocale()).toBe("zh-CN");
    expect(t("home.title")).toBe("随手画几笔。");

    setLocale("zh-TW", false);
    expect(t("home.title")).toBe("隨手畫幾筆。");
  });

  it("interpolates messages and translates known API error codes", () => {
    installBrowserStubs("en-US");
    expect(t("workbench.cooldown", { seconds: 12 })).toBe(
      "Please wait 12 seconds before publishing again.",
    );
    expect(translateApiError("SUBMISSIONS_DISABLED", "fallback")).toBe(
      "Submissions are temporarily closed.",
    );
  });

  it("applies the configured default locale only when the visitor has not chosen one", () => {
    installBrowserStubs("en-US");
    const withoutChoice = vi.fn(() => []);
    const freshDocument = {
      cookie: "",
      documentElement: { dataset: {} as Record<string, string>, lang: "" },
      querySelectorAll: withoutChoice,
      querySelector: () => null,
    };
    vi.stubGlobal("document", freshDocument);

    applyDefaultLocale("zh-TW");
    expect(freshDocument.documentElement.dataset.locale).toBe("zh-TW");
    expect(getLocale()).toBe("zh-TW");

    const storage = installBrowserStubs("en-US");
    storage.set("doodlebook.locale", "en");
    const chosenDocument = {
      cookie: "",
      documentElement: { dataset: {} as Record<string, string>, lang: "" },
      querySelectorAll: withoutChoice,
      querySelector: () => null,
    };
    vi.stubGlobal("document", chosenDocument);

    applyDefaultLocale("zh-CN");
    expect(chosenDocument.documentElement.dataset.locale).toBeUndefined();
    expect(getLocale()).toBe("en");
  });
});
