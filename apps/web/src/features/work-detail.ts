import type { PublicWorkView } from "@doodlebook/data-model";
import type { ReplayEngine, ReplayUpdate } from "@doodlebook/replay-engine";
import { copyText } from "@doodlebook/share-card";
import { fetchRecording, fetchWork } from "./api";
import { createAvatar } from "./avatar";
import {
  formatDateTime,
  formatDuration,
  formatReplayTime,
  getWorkIdFromPath,
} from "./format";
import { t } from "./i18n";
import { normalizeEmbedTheme, systemHostTheme } from "./embed-theme";
import { getSiteConfig } from "./site-config";
import { bindLikeButton } from "./like-button";
import { buildWorkShareText } from "./share-text";

const required = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
};

export const mountWorkDetail = (root: HTMLElement | null): void => {
  if (!root) {
    return;
  }

  // 在宿主 iframe 里打开（从嵌入页留言墙点进来）：沿用后台的嵌入配色，露出返回按钮。
  if (window.self !== window.top) {
    document.documentElement.dataset.embedDetail = "true";
    document.documentElement.dataset.embedHostTheme = systemHostTheme();
    const back = root.querySelector<HTMLElement>("[data-embed-back]");
    if (back) {
      back.hidden = false;
      back
        .querySelector<HTMLButtonElement>("[data-embed-back-button]")
        ?.addEventListener("click", () => {
          // 分享模式（embed.js 直接开的详情 iframe）：回宿主嵌入页首页，
          // iframe 内 history.back() 没有上一页可用。
          const shareMode = new URLSearchParams(location.search).get(
            "embedShare",
          );
          if (shareMode) {
            const hostUrl = new URLSearchParams(location.search).get("hostUrl");
            if (hostUrl) {
              try {
                const url = new URL(hostUrl);
                url.searchParams.delete("doodlebook");
                window.top?.location.replace(url.href);
                return;
              } catch {
                // hostUrl 非法时退回后退
              }
            }
          }
          window.history.back();
        });
    }
    void getSiteConfig()
      .then((config) => {
        const configured = normalizeEmbedTheme(config.embedTheme);
        if (configured) {
          document.documentElement.dataset.embedHostTheme = configured;
        }
      })
      .catch(() => undefined);
  }

  const loading = required<HTMLElement>(root, "[data-work-loading]");
  const content = required<HTMLElement>(root, "[data-work-content]");
  const errorElement = required<HTMLElement>(root, "[data-work-error]");
  const title = required<HTMLElement>(root, "#work-title");
  const likeButton = required<HTMLButtonElement>(root, "[data-detail-like]");
  const likeCount = required<HTMLElement>(root, "[data-detail-like-count]");
  const nickname = required<HTMLElement>(root, "#work-message-nickname");
  const avatar = required<HTMLElement>(root, "#work-avatar");
  const description = required<HTMLElement>(root, "#work-description");
  const website = required<HTMLAnchorElement>(root, "#work-website");
  const websiteRow = required<HTMLElement>(root, "[data-work-website-row]");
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
  let work: PublicWorkView | null = null;
  let replay: ReplayEngine | null = null;
  let loadingReplay = false;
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
    if (update.playing) {
      setReplayMessage("");
    }
  };

  root
    .querySelector<HTMLButtonElement>('[data-work-action="share"]')
    ?.addEventListener("click", async () => {
      if (!work) {
        return;
      }
      // 嵌入模式：分享宿主页面地址 + ?doodlebook=works/xxx，别人点链接回到博客内嵌展示。
      // hostUrl 由 embed.js 传入、经留言墙卡片链接带到本页，不能靠 document.referrer
      // （iframe 内翻页时 referrer 是嵌入页自身，跨域加载时又只剩 origin）。
      let shareUrl = location.href;
      if (window.self !== window.top) {
        const hostUrl = new URLSearchParams(location.search).get("hostUrl");
        if (hostUrl) {
          try {
            const url = new URL(hostUrl);
            url.searchParams.delete("doodlebook");
            url.searchParams.set("doodlebook", `works/${work.id}`);
            shareUrl = url.href;
          } catch {
            // hostUrl 非法时退回当前页地址
          }
        }
      }
      const copied = await copyText(buildWorkShareText(work, shareUrl));
      setDetailMessage(
        copied
          ? t("detail.shareContentCopied")
          : t("detail.shareContentCopyFailed"),
        !copied,
      );
    });

  const loadReplay = async (autoplay: boolean): Promise<void> => {
    if (!work || loadingReplay) {
      return;
    }

    loadingReplay = true;
    if (!loadReplayButton.hidden) {
      loadReplayButton.disabled = true;
      loadReplayButton.textContent = t("replay.loading");
    }
    setReplayMessage(t("replay.loadingRecording"));

    try {
      if (!replay) {
        const [recording, replayModule] = await Promise.all([
          fetchRecording(work.id),
          import("@doodlebook/replay-engine"),
        ]);
        replayCanvas.width = recording.canvas.width;
        replayCanvas.height = recording.canvas.height;
        replayCanvas.style.aspectRatio = `${recording.canvas.width} / ${recording.canvas.height}`;
        const nextReplay = new replayModule.ReplayEngine({
          canvas: replayCanvas,
          onUpdate: updateReplayUi,
        });
        await nextReplay.load(recording);
        speedSelect.value = String(nextReplay.state.speed);
        replay = nextReplay;
      }

      replayControls.hidden = false;
      loadReplayButton.hidden = true;
      updateReplayUi(replay.state);
      setReplayMessage(t("replay.ready"));
      if (autoplay) {
        replayControls.dataset.autoplay = "true";
        replay.play();
      }
    } catch (error) {
      loadReplayButton.hidden = false;
      loadReplayButton.textContent = t("replay.retry");
      setReplayMessage(
        error instanceof Error ? error.message : t("replay.loadFailed"),
        true,
      );
    } finally {
      loadReplayButton.disabled = false;
      loadingReplay = false;
    }
  };

  loadReplayButton.addEventListener("click", () => {
    void loadReplay(true);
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
    const displayTitle = work.nickname;
    document.title = `${displayTitle} — ${titleBrand}`;
    title.textContent = displayTitle;
    nickname.textContent = work.nickname;
    avatar.replaceChildren(createAvatar(work));
    description.textContent = work.description || t("detail.noDescription");
    websiteRow.hidden = !work.website;
    if (work.website) {
      website.href = work.website;
      website.textContent = work.website;
    } else {
      website.removeAttribute("href");
      website.textContent = "";
    }
    created.textContent = formatDateTime(work.createdAt);
    duration.textContent = formatDuration(work.duration);
    bindLikeButton(likeButton, likeCount, work.id, work.likeCount, work.liked);
    loading.hidden = true;
    content.hidden = false;
    void loadReplay(true);
  };

  void load().catch((error: unknown) => {
    loading.hidden = true;
    errorElement.hidden = false;
    errorElement.textContent =
      error instanceof Error ? error.message : t("detail.loadError");
  });
};
