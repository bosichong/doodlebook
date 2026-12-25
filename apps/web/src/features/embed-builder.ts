import { t } from "./i18n";

const getEmbedCode = (origin: string, mode: string, theme: string): string => {
  const themeAttribute =
    theme === "light" || theme === "dark" ? `\n  data-theme="${theme}"` : "";
  return `<script async src="${origin}/embed.js"\n  data-doodlebook\n  data-mode="${mode}"${themeAttribute}></script>`;
};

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
  const themeSelect = root.querySelector<HTMLSelectElement>(
    "[data-embed-theme-select]",
  );
  const modeHelp = root.querySelector<HTMLElement>("[data-embed-mode-help]");
  const themeHelp = root.querySelector<HTMLElement>("[data-embed-theme-help]");
  const code = root.querySelector<HTMLTextAreaElement>("[data-embed-code]");
  const copyButton = root.querySelector<HTMLButtonElement>("[data-embed-copy]");
  const status = root.querySelector<HTMLElement>("[data-embed-copy-status]");

  if (!modeSelect || !themeSelect || !code || !copyButton) {
    return;
  }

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
    if (themeHelp) {
      const helpKey =
        themeSelect.value === "dark"
          ? "embedBuilder.themeDarkHelp"
          : themeSelect.value === "light"
            ? "embedBuilder.themeLightHelp"
            : "embedBuilder.themeAutoHelp";
      themeHelp.textContent = t(helpKey);
    }
    code.value = getEmbedCode(
      window.location.origin,
      modeSelect.value,
      themeSelect.value,
    );
    if (status) {
      status.textContent = "";
      status.classList.remove("is-error");
    }
  };

  modeSelect.addEventListener("change", updateCode);
  themeSelect.addEventListener("change", updateCode);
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
