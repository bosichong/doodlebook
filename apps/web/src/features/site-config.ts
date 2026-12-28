import type { PublicConfig } from "@doodlebook/data-model";
import { PROJECT_NAME } from "@doodlebook/shared";
import { fetchPublicConfig } from "./api";
import { applyDefaultLocale, isUnsetPageCopy } from "./i18n";

const HEX_COLOR = /^#[0-9a-f]{6}$/iu;
const MIN_PAGE_WIDTH = 320;
const MAX_PAGE_WIDTH = 1920;

/** 后台设置里的主色 / 边线色写入 CSS 变量（单一通用主题只暴露这两项） */
export const applyThemeColors = (
  accentColor?: string | null,
  borderColor?: string | null,
): void => {
  const style = document.documentElement.style;
  if (accentColor && HEX_COLOR.test(accentColor)) {
    style.setProperty("--accent", accentColor);
  }
  if (borderColor && HEX_COLOR.test(borderColor)) {
    style.setProperty("--line-base", borderColor);
  }
};

export const applyPageWidth = (pageWidth?: number | null): void => {
  if (
    typeof pageWidth === "number" &&
    Number.isFinite(pageWidth) &&
    pageWidth >= MIN_PAGE_WIDTH &&
    pageWidth <= MAX_PAGE_WIDTH
  ) {
    document.documentElement.style.setProperty(
      "--content-width",
      `${Math.round(pageWidth)}px`,
    );
  }
};

const applyConfiguredCopy = (config: PublicConfig): void => {
  for (const element of Array.from(
    document.querySelectorAll<HTMLElement>("[data-config-copy]"),
  )) {
    const field = element.dataset.configCopy;
    if (!field) {
      continue;
    }
    const value = config.pageCopy?.[field];
    if (
      typeof value === "string" &&
      value.trim() &&
      !isUnsetPageCopy(field, value)
    ) {
      element.textContent = value;
    }
  }
};

let siteConfigPromise: Promise<PublicConfig> | null = null;

/** 同一页面内多处需要公开配置（如嵌入页和外观设置）时复用同一次请求。 */
export const getSiteConfig = (): Promise<PublicConfig> => {
  if (!siteConfigPromise) {
    siteConfigPromise = fetchPublicConfig().catch((error: unknown) => {
      siteConfigPromise = null;
      throw error;
    });
  }
  return siteConfigPromise;
};

export const applySiteConfig = async (): Promise<void> => {
  try {
    const config = await getSiteConfig();
    applyThemeColors(config.accentColor, config.borderColor);
    applyPageWidth(config.pageWidth);
    applyConfiguredCopy(config);
    if (
      typeof config.defaultLocale === "string" &&
      config.defaultLocale !== "auto"
    ) {
      applyDefaultLocale(config.defaultLocale);
    }

    if (config.pageTitle !== PROJECT_NAME) {
      document.title = document.title.replace(
        new RegExp(PROJECT_NAME, "gu"),
        config.pageTitle,
      );
      for (const wordmark of Array.from(
        document.querySelectorAll<HTMLElement>(
          ".wordmark, .site-footer > span:first-child",
        ),
      )) {
        if (wordmark.textContent?.trim() === PROJECT_NAME) {
          wordmark.textContent = config.pageTitle;
        }
      }
    }
  } catch {
    // Static branding remains usable when the API is temporarily unavailable.
  }
};
