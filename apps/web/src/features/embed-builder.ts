import { t } from "./i18n";

const getEmbedCode = (origin: string, mode: string): string =>
  `<script async src="${origin}/embed.js"\n  data-doodlebook\n  data-mode="${mode}"></script>`;

const copyText = async (
  value: string,
  textarea: HTMLTextAreaElement,
): Promise<void> => {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      return;
    } catch {
      // Fall through for browsers that expose the API without permission.
    }
  }

  textarea.select();
  if (!document.execCommand("copy")) {
    throw new Error("Copy failed");
  }
};

export const mountEmbedBuilder = (root: HTMLElement): void => {
  const modeSelect = root.querySelector<HTMLSelectElement>(
    "[data-embed-mode-select]",
  );
  const modeHelp = root.querySelector<HTMLElement>("[data-embed-mode-help]");
  const code = root.querySelector<HTMLTextAreaElement>("[data-embed-code]");
  const copyButton = root.querySelector<HTMLButtonElement>("[data-embed-copy]");
  const status = root.querySelector<HTMLElement>("[data-embed-copy-status]");
  const previewFrame = root.querySelector<HTMLIFrameElement>(
    "[data-embed-preview-frame]",
  );
  const previewTabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-embed-preview-mode]"),
  );

  if (!modeSelect || !code || !copyButton) {
    return;
  }

  const updatePreview = (mode: string): void => {
    for (const tab of previewTabs) {
      tab.setAttribute(
        "aria-selected",
        String(tab.dataset.embedPreviewMode === mode),
      );
    }
    if (!previewFrame) {
      return;
    }

    const previewUrl = new URL("/embed", window.location.origin);
    previewUrl.searchParams.set("mode", mode);
    previewUrl.searchParams.set("host", window.location.origin);
    if (previewFrame.src !== previewUrl.href) {
      previewFrame.src = previewUrl.href;
    }
  };

  const updateCode = (): void => {
    if (modeHelp) {
      modeHelp.textContent = t(
        modeSelect.value === "gallery"
          ? "embedBuilder.modeGalleryHelp"
          : modeSelect.value === "canvas"
            ? "embedBuilder.modeCanvasHelp"
            : "embedBuilder.modeFullHelp",
      );
    }
    code.value = getEmbedCode(window.location.origin, modeSelect.value);
    updatePreview(modeSelect.value);
    if (status) {
      status.textContent = "";
      status.classList.remove("is-error");
    }
  };

  modeSelect.addEventListener("change", updateCode);
  for (const tab of previewTabs) {
    tab.addEventListener("click", () => {
      const mode = tab.dataset.embedPreviewMode;
      if (mode === "full" || mode === "canvas" || mode === "gallery") {
        modeSelect.value = mode;
        updateCode();
      }
    });
  }

  window.addEventListener("message", (event) => {
    if (
      !previewFrame ||
      event.source !== previewFrame.contentWindow ||
      event.origin !== window.location.origin ||
      typeof event.data !== "object" ||
      event.data === null ||
      (event.data as { type?: unknown }).type !== "doodlebook:height"
    ) {
      return;
    }

    const height = Number((event.data as { height?: unknown }).height);
    if (Number.isFinite(height)) {
      previewFrame.style.height = `${Math.min(20_000, Math.max(320, Math.ceil(height)))}px`;
    }
  });

  copyButton.addEventListener("click", async () => {
    try {
      await copyText(code.value, code);
      if (status) {
        status.textContent = t("embedBuilder.copied");
        status.classList.remove("is-error");
      }
    } catch {
      if (status) {
        status.textContent = t("embedBuilder.copyFailed");
        status.classList.add("is-error");
      }
    }
  });

  updateCode();
};
