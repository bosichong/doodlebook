import type { PlaybackSpeed, PublicWorkView } from "@doodlebook/data-model";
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
import { setReplayPlayIcon } from "./replay-icons";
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

const escapeHtml = (value: string): string =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");

// 分享代码：纯 iframe，粘贴到任何支持 HTML 的地方（博客、markdown 文档）。
// 宽高全走 CSS（100% 宽 + max-width + aspect-ratio），随视口缩放，不撑爆页面。
const buildShareCode = (
  workId: string,
  nickname: string,
  speed: string,
  aspectRatio: string,
): string => {
  const origin = location.origin;
  return `<iframe
  src="${origin}/embed/replay?work=${workId}&speed=${speed}"
  title="Doodlebook 回放：${escapeHtml(nickname)}"
  style="width:100%;max-width:800px;aspect-ratio:${aspectRatio};height:auto;border:0;display:block;margin:0 auto"
  loading="lazy"
  allow="clipboard-write">
</iframe>`;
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
      const fallbackBack = (): void => {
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
      };
      back
        .querySelector<HTMLButtonElement>("[data-embed-back-button]")
        ?.addEventListener("click", () => {
          // 后台「宿主嵌入页地址」配了就直接回宿主嵌入页（访客是从宿主点进来的）。
          void getSiteConfig()
            .then((config) => {
              if (config.hostEmbedUrl) {
                window.top?.location.replace(config.hostEmbedUrl);
                return;
              }
              fallbackBack();
            })
            .catch(() => fallbackBack());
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

    // 高度同步：iframe 高度跟随内容。嵌入页/分享模式 iframe 初始 1200px，
    // 详情页不回传高度就会停在旧值，内容比它短 → 下方一片空白。
    const embedHostOrigin = (() => {
      try {
        const host = new URLSearchParams(location.search).get("host");
        return host ? new URL(host).origin : null;
      } catch {
        return null;
      }
    })();
    const sendEmbedHeight = (origin: string | null): void => {
      if (window.parent === window) {
        return;
      }
      const height = Math.ceil(document.body.getBoundingClientRect().height);
      window.parent.postMessage(
        { type: "doodlebook:height", height },
        origin ?? "*",
      );
    };
    window.addEventListener("message", (event) => {
      if (
        typeof event.data !== "object" ||
        event.data === null ||
        (event.data as { type?: unknown }).type !== "doodlebook:request-height"
      ) {
        return;
      }
      sendEmbedHeight(embedHostOrigin);
    });
    const embedObserver = new ResizeObserver(() =>
      sendEmbedHeight(embedHostOrigin),
    );
    embedObserver.observe(document.body);
    window.addEventListener("load", () => sendEmbedHeight(embedHostOrigin), {
      once: true,
    });
    sendEmbedHeight(embedHostOrigin);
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
  const replayIntroMarker = required<HTMLElement>(
    root,
    "[data-replay-intro-marker]",
  );
  const playButton = required<HTMLButtonElement>(root, "#replay-play");
  const playIcon = required<HTMLElement>(root, "[data-replay-play-icon]");
  const pauseIcon = required<HTMLElement>(root, "[data-replay-pause-icon]");
  const restartButton = required<HTMLButtonElement>(root, "#replay-restart");
  const progress = required<HTMLInputElement>(root, "#replay-progress");
  const currentTime = required<HTMLOutputElement>(root, "#replay-current");
  const totalTime = required<HTMLOutputElement>(root, "#replay-total");
  const speedButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-speed]"),
  );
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
    playButton.setAttribute("aria-pressed", String(update.playing));
    // 图标切换：播放 ▶ / 暂停 ⏸（ended 回到 ▶，实现见 replay-icons.ts）
    setReplayPlayIcon(playIcon, pauseIcon, update.playing, update.ended);
    playButton.setAttribute(
      "aria-label",
      update.playing
        ? t("replay.pause")
        : update.ended
          ? t("replay.playAgain")
          : t("replay.play"),
    );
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

  // 分享代码对话框在 [data-work-detail] 之外，从 document 查询
  const shareCodeDialog = document.querySelector<HTMLDialogElement>(
    "[data-share-code-dialog]",
  );
  const shareCodeBlock = document.querySelector<HTMLElement>(
    "[data-share-code-block]",
  );
  const shareCodeSpeed =
    document.querySelector<HTMLSelectElement>("#share-code-speed");
  const shareCodeMessage = document.querySelector<HTMLElement>(
    "[data-share-code-message]",
  );

  const renderShareCode = (): void => {
    if (!work || !shareCodeBlock || !shareCodeSpeed) {
      return;
    }
    // 画布真实比例（页面加载时已按录屏尺寸设置），保证嵌入页与 iframe 比例一致
    const replayCanvas =
      root.querySelector<HTMLCanvasElement>("#replay-canvas");
    const aspectRatio =
      replayCanvas && replayCanvas.width > 0 && replayCanvas.height > 0
        ? `${replayCanvas.width}/${replayCanvas.height}`
        : "800/600";
    shareCodeBlock.textContent = buildShareCode(
      work.id,
      work.nickname,
      shareCodeSpeed.value,
      aspectRatio,
    );
  };

  root
    .querySelector<HTMLButtonElement>('[data-work-action="share-code"]')
    ?.addEventListener("click", () => {
      if (!work) {
        return;
      }
      renderShareCode();
      shareCodeDialog?.showModal();
    });

  shareCodeSpeed?.addEventListener("change", renderShareCode);

  const shareCodeCopyButton = document.querySelector<HTMLButtonElement>(
    "[data-share-code-copy]",
  );
  let copiedButtonTimer: ReturnType<typeof setTimeout> | undefined;

  shareCodeCopyButton?.addEventListener("click", async () => {
    if (!shareCodeBlock || !shareCodeMessage || !shareCodeCopyButton) {
      return;
    }
    const copied = await copyText(shareCodeBlock.textContent ?? "");
    shareCodeMessage.textContent = copied
      ? t("shareCode.copied")
      : t("shareCode.copyFailed");
    shareCodeMessage.classList.toggle("is-error", !copied);
    if (copied) {
      // 复制成功：按钮短暂变成「已复制 ✓」，比状态文字更直观
      const original = shareCodeCopyButton.textContent;
      shareCodeCopyButton.textContent = t("shareCode.copiedButton");
      clearTimeout(copiedButtonTimer);
      copiedButtonTimer = setTimeout(() => {
        shareCodeCopyButton.textContent = original;
      }, 2000);
    }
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
        replay = nextReplay;
        replayIntroMarker.style.left = `${Math.min(
          100,
          (replayModule.REPLAY_FINAL_HOLD_MS / nextReplay.state.duration) * 100,
        )}%`;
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

  for (const button of speedButtons) {
    button.addEventListener("click", () => {
      if (!replay) {
        return;
      }
      const speed = Number(button.dataset.speed) as PlaybackSpeed;
      replay.setSpeed(speed);
      for (const item of speedButtons) {
        item.setAttribute(
          "aria-pressed",
          String(item.dataset.speed === button.dataset.speed),
        );
      }
    });
  }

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
