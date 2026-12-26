import { mountEmbedBuilder } from "./embed-builder";
import { normalizeEmbedTheme, systemHostTheme } from "./embed-theme";
import { mountGallery } from "./gallery";
import { getSiteConfig } from "./site-config";
import { mountWorkbench } from "./workbench";

const normalizeOrigin = (value: string | null): string | null => {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const sendHeight = (hostOrigin: string | null): void => {
  if (window.parent === window) {
    return;
  }

  const height = Math.ceil(document.body.getBoundingClientRect().height);
  window.parent.postMessage(
    { type: "doodlebook:height", height },
    hostOrigin ?? "*",
  );
};

export const mountEmbed = async (): Promise<void> => {
  const params = new URLSearchParams(location.search);
  const requestedMode = params.get("mode");
  const mode =
    requestedMode === "full" ||
    requestedMode === "gallery" ||
    requestedMode === "canvas"
      ? requestedMode
      : "builder";
  const builderSection = document.querySelector<HTMLElement>(
    "[data-embed-builder]",
  );
  const fullSection = document.querySelector<HTMLElement>("[data-embed-full]");
  const gallerySection = document.querySelector<HTMLElement>(
    "[data-embed-gallery]",
  );

  document.documentElement.dataset.embedMode = mode;

  if (mode !== "builder") {
    // 嵌入页透明底，只切文字/边线深浅：后台「嵌入颜色适配」说了算（默认亮色）；
    // 设置读不到时退回访问者系统的深浅。
    document.documentElement.dataset.embedHostTheme = systemHostTheme();
    try {
      const configured = normalizeEmbedTheme(
        (await getSiteConfig()).embedTheme,
      );
      if (configured) {
        document.documentElement.dataset.embedHostTheme = configured;
      }
    } catch {
      // 设置读取失败：保留系统深浅兜底。
    }
  }

  if (builderSection) {
    builderSection.hidden = mode !== "builder";
  }
  if (fullSection) {
    fullSection.hidden = mode === "gallery" || mode === "builder";
  }
  if (gallerySection) {
    gallerySection.hidden = mode === "builder" || mode === "canvas";
  }

  if (mode === "builder") {
    if (builderSection) {
      mountEmbedBuilder(builderSection);
    }
  } else {
    const workbench =
      fullSection?.querySelector<HTMLElement>("[data-workbench]");
    const galleryRoot =
      gallerySection?.querySelector<HTMLElement>("[data-gallery]");

    if (mode === "full" || mode === "canvas") {
      void mountWorkbench(workbench ?? null);
    }
    const gallery =
      mode === "canvas"
        ? { reload: async () => {} }
        : mountGallery(galleryRoot ?? null, {
            ...(mode === "gallery" ? {} : { limit: 8 }),
          });

    workbench?.addEventListener("doodlebook:published", () => {
      void gallery.reload();
    });
  }

  const explicitHostOrigin = normalizeOrigin(params.get("host"));
  const referrerOrigin = normalizeOrigin(document.referrer);
  const expectedHostOrigin =
    explicitHostOrigin ?? referrerOrigin ?? location.origin;

  window.addEventListener("message", (event) => {
    if (
      event.origin !== expectedHostOrigin ||
      typeof event.data !== "object" ||
      event.data === null ||
      (event.data as { type?: unknown }).type !== "doodlebook:request-height"
    ) {
      return;
    }
    const height = Math.ceil(document.body.getBoundingClientRect().height);
    window.parent.postMessage(
      { type: "doodlebook:height", height },
      event.origin,
    );
  });

  const observer = new ResizeObserver(() =>
    sendHeight(explicitHostOrigin ?? referrerOrigin),
  );
  observer.observe(document.body);
  window.addEventListener(
    "load",
    () => sendHeight(explicitHostOrigin ?? referrerOrigin),
    {
      once: true,
    },
  );
  sendHeight(explicitHostOrigin ?? referrerOrigin);
};
