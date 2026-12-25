import type { PublicWork } from "@doodlebook/data-model";
import type { ReplayEngine, ReplayUpdate } from "@doodlebook/replay-engine";
import { copyImageBlob, copyText, downloadBlob } from "@doodlebook/share-card";
import { fetchRecording, fetchWork } from "./api";
import {
  formatDateTime,
  formatDuration,
  formatReplayTime,
  getWorkIdFromPath,
} from "./format";
import { t } from "./i18n";

const required = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
};

const fetchBlob = async (url: string): Promise<Blob> => {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(t("detail.imageFetchFailed", { status: response.status }));
  }
  return response.blob();
};

const safeFilename = (value: string, fallback: string): string => {
  const normalized = value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/gu, "-")
    .replace(/\s+/gu, "-")
    .slice(0, 48);
  return normalized || fallback;
};

export const mountWorkDetail = (root: HTMLElement | null): void => {
  if (!root) {
    return;
  }

  const loading = required<HTMLElement>(root, "[data-work-loading]");
  const content = required<HTMLElement>(root, "[data-work-content]");
  const errorElement = required<HTMLElement>(root, "[data-work-error]");
  const title = required<HTMLElement>(root, "#work-title");
  const image = required<HTMLImageElement>(root, "#work-image");
  const nickname = required<HTMLElement>(root, "#work-nickname");
  const byline = required<HTMLElement>(root, "[data-work-byline]");
  const description = required<HTMLElement>(root, "#work-description");
  const created = required<HTMLElement>(root, "#work-created");
  const duration = required<HTMLElement>(root, "#work-duration");
  const message = required<HTMLElement>(root, "[data-detail-message]");
  const loadReplayButton = required<HTMLButtonElement>(
    root,
    "[data-load-replay]",
  );
  const replayControls = required<HTMLElement>(root, "[data-replay-controls]");
  const replayCanvas = required<HTMLCanvasElement>(root, "#replay-canvas");
  const playButton = required<HTMLButtonElement>(root, "#replay-play");
  const restartButton = required<HTMLButtonElement>(root, "#replay-restart");
  const progress = required<HTMLInputElement>(root, "#replay-progress");
  const currentTime = required<HTMLOutputElement>(root, "#replay-current");
  const totalTime = required<HTMLOutputElement>(root, "#replay-total");
  const speedSelect = required<HTMLSelectElement>(root, "#replay-speed");
  const replayMessage = required<HTMLElement>(root, "[data-replay-message]");
  let work: PublicWork | null = null;
  let replay: ReplayEngine | null = null;
  let recordingLoaded = false;
  const titleBrand =
    document.title.split(" — ").slice(1).join(" — ") || "Doodlebook";

  const setDetailMessage = (text: string, isError = false): void => {
    message.textContent = text;
    message.classList.toggle("is-error", isError);
  };

  const setReplayMessage = (text: string, isError = false): void => {
    replayMessage.textContent = text;
    replayMessage.classList.toggle("is-error", isError);
  };

  const updateReplayUi = (update: ReplayUpdate): void => {
    progress.max = String(Math.max(1, Math.round(update.duration)));
    progress.value = String(Math.round(update.currentTime));
    currentTime.value = formatReplayTime(update.currentTime);
    currentTime.textContent = formatReplayTime(update.currentTime);
    totalTime.value = formatReplayTime(update.duration);
    totalTime.textContent = formatReplayTime(update.duration);
    playButton.textContent = update.playing
      ? t("replay.pause")
      : update.ended
        ? t("replay.playAgain")
        : t("replay.play");
    playButton.setAttribute("aria-pressed", String(update.playing));
  };

  const copyImageAction = async (
    url: string,
    filename: string,
    successMessage: string,
  ): Promise<void> => {
    setDetailMessage(t("detail.preparingImage"));
    const blob = await fetchBlob(url);
    const copied = await copyImageBlob(blob);

    if (copied) {
      setDetailMessage(successMessage);
    } else {
      downloadBlob(blob, filename);
      setDetailMessage(t("detail.copyFallback"));
    }
  };

  root
    .querySelector<HTMLButtonElement>('[data-work-action="download-original"]')
    ?.addEventListener("click", async () => {
      if (!work) {
        return;
      }
      try {
        const blob = await fetchBlob(work.imageUrl);
        downloadBlob(
          blob,
          `doodlebook-${safeFilename(work.title, work.id)}.png`,
        );
        setDetailMessage(t("detail.originalDownloading"));
      } catch (error) {
        setDetailMessage(
          error instanceof Error ? error.message : t("detail.downloadFailed"),
          true,
        );
      }
    });

  root
    .querySelector<HTMLButtonElement>('[data-work-action="copy-image"]')
    ?.addEventListener("click", async () => {
      if (!work) {
        return;
      }
      try {
        await copyImageAction(
          work.imageUrl,
          `doodlebook-${safeFilename(work.title, work.id)}.png`,
          t("detail.originalCopied"),
        );
      } catch (error) {
        setDetailMessage(
          error instanceof Error ? error.message : t("detail.copyFailed"),
          true,
        );
      }
    });

  root
    .querySelector<HTMLButtonElement>(
      '[data-work-action="download-share-card"]',
    )
    ?.addEventListener("click", async () => {
      if (!work) {
        return;
      }
      try {
        const blob = await fetchBlob(work.shareCardUrl);
        downloadBlob(
          blob,
          `doodlebook-share-${safeFilename(work.title, work.id)}.png`,
        );
        setDetailMessage(t("detail.shareDownloading"));
      } catch (error) {
        setDetailMessage(
          error instanceof Error ? error.message : t("detail.downloadFailed"),
          true,
        );
      }
    });

  root
    .querySelector<HTMLButtonElement>('[data-work-action="copy-share-card"]')
    ?.addEventListener("click", async () => {
      if (!work) {
        return;
      }
      try {
        await copyImageAction(
          work.shareCardUrl,
          `doodlebook-share-${safeFilename(work.title, work.id)}.png`,
          t("detail.shareCopied"),
        );
      } catch (error) {
        setDetailMessage(
          error instanceof Error ? error.message : t("detail.copyFailed"),
          true,
        );
      }
    });

  root
    .querySelector<HTMLButtonElement>('[data-work-action="copy-link"]')
    ?.addEventListener("click", async () => {
      const copied = await copyText(location.href);
      setDetailMessage(
        copied ? t("detail.linkCopied") : t("detail.linkCopyFailed"),
        !copied,
      );
    });

  loadReplayButton.addEventListener("click", async () => {
    if (!work) {
      return;
    }

    loadReplayButton.disabled = true;
    loadReplayButton.textContent = t("replay.loading");
    setReplayMessage(t("replay.loadingRecording"));

    try {
      if (!recordingLoaded) {
        const [recording, replayModule] = await Promise.all([
          fetchRecording(work.id),
          import("@doodlebook/replay-engine"),
        ]);
        replay = new replayModule.ReplayEngine({
          canvas: replayCanvas,
          onUpdate: updateReplayUi,
        });
        await replay.load(recording);
        recordingLoaded = true;
        replayControls.hidden = false;
        loadReplayButton.hidden = true;
        updateReplayUi(replay.state);
        setReplayMessage(t("replay.ready"));
      }
    } catch (error) {
      loadReplayButton.disabled = false;
      loadReplayButton.textContent = t("replay.load");
      setReplayMessage(
        error instanceof Error ? error.message : t("replay.loadFailed"),
        true,
      );
    }
  });

  playButton.addEventListener("click", () => {
    if (!replay) {
      return;
    }

    if (replay.state.playing) {
      replay.pause();
    } else {
      replay.play();
    }
  });

  restartButton.addEventListener("click", () => {
    replay?.restart();
  });

  progress.addEventListener("input", () => {
    replay?.seek(Number(progress.value));
  });

  speedSelect.addEventListener("change", () => {
    const speed = Number(speedSelect.value);
    if (speed === 0.5 || speed === 1 || speed === 2 || speed === 4) {
      replay?.setSpeed(speed);
    }
  });

  const load = async (): Promise<void> => {
    const id = getWorkIdFromPath();
    if (!id) {
      throw new Error(t("detail.invalidUrl"));
    }

    work = await fetchWork(id);
    const displayTitle = work.title || work.nickname;
    document.title = `${displayTitle} — ${titleBrand}`;
    title.textContent = displayTitle;
    byline.hidden = !work.title;
    image.src = work.imageUrl;
    image.alt = work.title
      ? t("gallery.altWithTitle", {
          title: work.title,
          author: work.nickname,
        })
      : t("gallery.alt", { author: work.nickname });
    nickname.textContent = work.nickname;
    description.replaceChildren();
    if (work.description) {
      description.append(document.createTextNode(work.description));
    }
    if (work.website) {
      if (work.description) {
        description.append(document.createTextNode("\n"));
      }
      const websiteLink = document.createElement("a");
      websiteLink.href = work.website;
      websiteLink.target = "_blank";
      websiteLink.rel = "noopener noreferrer";
      websiteLink.textContent = work.website;
      description.append(websiteLink);
    }
    if (!work.description && !work.website) {
      description.textContent = t("detail.noDescription");
    }
    created.textContent = formatDateTime(work.createdAt);
    duration.textContent = formatDuration(work.duration);
    loading.hidden = true;
    content.hidden = false;
  };

  void load().catch((error: unknown) => {
    loading.hidden = true;
    errorElement.hidden = false;
    errorElement.textContent =
      error instanceof Error ? error.message : t("detail.loadError");
  });
};
