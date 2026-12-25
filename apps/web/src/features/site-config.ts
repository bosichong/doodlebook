import { PROJECT_NAME } from "@doodlebook/shared";
import { fetchPublicConfig } from "./api";

export const applySiteConfig = async (): Promise<void> => {
  try {
    const config = await fetchPublicConfig();
    document.documentElement.dataset.projectId = config.projectId;

    if (config.pageTitle !== PROJECT_NAME) {
      document.title = document.title.replace(
        new RegExp(PROJECT_NAME, "gu"),
        config.pageTitle,
      );
      for (const wordmark of document.querySelectorAll<HTMLElement>(
        ".wordmark, .site-footer > span:first-child",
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
