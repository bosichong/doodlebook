import { mountGallery } from "./gallery";
import { mountWorkbench } from "./workbench";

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

export const mountEmbed = (): void => {
  const params = new URLSearchParams(location.search);
  const mode = params.get("mode") === "gallery" ? "gallery" : "full";
  const fullSection = document.querySelector<HTMLElement>("[data-embed-full]");
  const gallerySection = document.querySelector<HTMLElement>(
    "[data-embed-gallery]",
  );

  document.documentElement.dataset.embedMode = mode;

  if (mode === "gallery" && fullSection) {
    fullSection.hidden = true;
  }

  const workbench = fullSection?.querySelector<HTMLElement>("[data-workbench]");
  const galleryRoot =
    gallerySection?.querySelector<HTMLElement>("[data-gallery]");

  if (mode === "full") {
    mountWorkbench(workbench ?? null);
  }
  const gallery = mountGallery(galleryRoot ?? null, {
    ...(mode === "gallery" ? {} : { limit: 8 }),
  });

  workbench?.addEventListener("doodlebook:published", () => {
    void gallery.reload();
  });

  const referrerOrigin = (() => {
    if (!document.referrer) {
      return null;
    }
    try {
      return new URL(document.referrer).origin;
    } catch {
      return null;
    }
  })();
  const expectedHostOrigin = referrerOrigin ?? location.origin;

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

  const observer = new ResizeObserver(() => sendHeight(referrerOrigin));
  observer.observe(document.body);
  window.addEventListener("load", () => sendHeight(referrerOrigin), {
    once: true,
  });
  sendHeight(referrerOrigin);
};
