import type { PublicWork, PublicWorkView } from "@doodlebook/data-model";
import { createAvatar } from "./avatar";
import { fetchWorks } from "./api";
import { formatDate } from "./format";
import { withImageRetry } from "./image";
import { t } from "./i18n";
import { bindLikeButton, createLikeHeart } from "./like-button";

export interface GalleryOptions {
  limit?: number;
  onWorkSelected?: (work: PublicWork) => void;
}

export interface GalleryController {
  reload(): Promise<void>;
}

const createCard = (work: PublicWorkView): HTMLElement => {
  const article = document.createElement("article");
  article.className = "gallery-card";
  article.dataset.workId = work.id;
  const displayTitle = work.nickname;

  const link = document.createElement("a");
  link.className = "gallery-card-link";
  const workUrl = new URL(
    `/works/${encodeURIComponent(work.id)}`,
    work.imageUrl,
  );
  // 嵌入模式：把宿主页面完整地址带到详情页，供分享链接拼接
  const hostUrl = new URLSearchParams(window.location.search).get("hostUrl");
  if (hostUrl) {
    workUrl.searchParams.set("hostUrl", hostUrl);
  }
  // 嵌入模式：把宿主 color-scheme 一并带上。不带的话详情页落回
  // color-scheme: light dark，Safari 会按系统明暗解析、与宿主不一致时
  // 把 iframe 画成不透明白底（画板页有 scheme 所以正常，详情页没有就白）。
  if (window.self !== window.top) {
    const scheme = new URLSearchParams(window.location.search).get("scheme");
    if (scheme === "dark" || scheme === "light") {
      workUrl.searchParams.set("scheme", scheme);
    }
  }
  link.href = workUrl.href;
  link.setAttribute(
    "aria-label",
    t("gallery.viewAria", { title: displayTitle }),
  );

  const media = document.createElement("div");
  media.className = "gallery-card-media";

  const image = document.createElement("img");
  image.src = work.thumbnailUrl;
  image.width = 480;
  image.height = 360;
  image.loading = "lazy";
  image.decoding = "async";
  image.alt = t("gallery.alt", { author: work.nickname });
  withImageRetry(image);

  const replayBadge = document.createElement("span");
  replayBadge.className = "replay-badge";
  const playIcon = document.createElement("span");
  playIcon.setAttribute("aria-hidden", "true");
  playIcon.textContent = "▶";
  replayBadge.append(
    playIcon,
    document.createTextNode(` ${t("gallery.replay")}`),
  );

  media.append(image, replayBadge);

  const body = document.createElement("div");
  body.className = "gallery-card-body";

  const author = document.createElement("div");
  author.className = "gallery-card-author";
  const title = document.createElement("h3");
  title.textContent = displayTitle;
  author.append(createAvatar(work), title);

  const meta = document.createElement("p");
  meta.className = "gallery-card-meta";
  const websiteHost = (() => {
    if (!work.website) {
      return "";
    }
    try {
      return new URL(work.website).hostname.replace(/^www\./u, "");
    } catch {
      return work.website;
    }
  })();
  meta.textContent = [websiteHost, formatDate(work.createdAt)]
    .filter(Boolean)
    .join(" · ");

  body.append(author, meta);

  if (work.description || work.website) {
    const description = document.createElement("p");
    description.className = "gallery-card-description";
    description.textContent = work.description || work.website;
    body.append(description);
  }

  link.append(media, body);

  const footer = document.createElement("div");
  footer.className = "gallery-card-footer";

  const likeButton = document.createElement("button");
  likeButton.className = "gallery-like-button";
  likeButton.type = "button";
  likeButton.setAttribute("aria-pressed", "false");
  const heart = createLikeHeart();
  const likeCount = document.createElement("span");
  likeCount.className = "gallery-like-count";
  likeButton.append(heart, likeCount);

  bindLikeButton(likeButton, likeCount, work.id, work.likeCount, work.liked);

  footer.append(likeButton);
  article.append(link, footer);
  return article;
};

export const mountGallery = (
  root: HTMLElement | null,
  options: GalleryOptions = {},
): GalleryController => {
  if (!root) {
    return { reload: async () => {} };
  }

  const grid = root.querySelector<HTMLElement>("[data-gallery-grid]");
  const moreButton = root.querySelector<HTMLButtonElement>(
    "[data-gallery-more]",
  );
  const status = root.querySelector<HTMLElement>("[data-gallery-status]");
  const limit = options.limit;
  let cursor: string | null = null;
  let loading = false;
  let requestId = 0;

  const setStatus = (message: string, isError = false): void => {
    if (!status) {
      return;
    }
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  };

  const loadPage = async (reset: boolean): Promise<void> => {
    if (!grid || (!reset && loading)) {
      return;
    }

    const currentRequest = ++requestId;
    const requestedCursor = reset ? null : cursor;
    loading = true;
    if (moreButton) {
      moreButton.disabled = true;
    }
    setStatus(reset ? t("gallery.loading") : t("gallery.loadingMore"));

    try {
      const payload = await fetchWorks({
        ...(limit === undefined ? {} : { limit }),
        cursor: requestedCursor,
      });
      if (currentRequest !== requestId) {
        return;
      }

      if (reset) {
        grid.replaceChildren();
      }

      for (const work of payload.items) {
        grid.append(createCard(work));
      }

      cursor = payload.nextCursor;
      if (moreButton) {
        moreButton.hidden = !cursor;
      }
      setStatus(
        payload.items.length === 0 && reset ? t("gallery.emptyStatus") : "",
      );

      if (payload.items.length === 0 && reset) {
        const empty = document.createElement("p");
        empty.className = "gallery-empty";
        empty.textContent = t("gallery.emptyCard");
        grid.append(empty);
      }
    } catch (error) {
      if (currentRequest !== requestId) {
        return;
      }
      setStatus(
        error instanceof Error ? error.message : t("gallery.loadError"),
        true,
      );
    } finally {
      if (currentRequest === requestId) {
        loading = false;
        if (moreButton) {
          moreButton.disabled = false;
        }
      }
    }
  };

  moreButton?.addEventListener("click", () => {
    void loadPage(false);
  });
  void loadPage(true);
  return {
    reload: () => loadPage(true),
  };
};
