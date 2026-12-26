import { likeWork } from "./api";
import { t } from "./i18n";

const HEART_PATH =
  "M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z";

export const createLikeHeart = (): HTMLSpanElement => {
  const wrapper = document.createElement("span");
  wrapper.className = "like-heart";
  wrapper.setAttribute("aria-hidden", "true");
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("focusable", "false");
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", HEART_PATH);
  svg.append(path);
  wrapper.append(svg);
  return wrapper;
};

export const bindLikeButton = (
  button: HTMLButtonElement,
  countElement: HTMLElement,
  workId: string,
  initialCount: number,
  initialLiked = false,
): void => {
  let currentLikes = initialCount;
  let liked = initialLiked;
  let liking = false;

  const render = (): void => {
    countElement.textContent = String(currentLikes);
    button.classList.toggle("is-liked", liked);
    button.setAttribute("aria-pressed", String(liked));
    button.setAttribute(
      "aria-label",
      t(liked ? "gallery.likedAria" : "gallery.likeAria", {
        count: currentLikes,
      }),
    );
  };

  render();
  button.disabled = false;

  button.addEventListener("click", async () => {
    if (liking || liked) {
      return;
    }

    const previousLikes = currentLikes;
    currentLikes += 1;
    render();
    liking = true;
    button.disabled = true;

    try {
      const result = await likeWork(workId);
      currentLikes = result.likeCount;
      liked = true;
      render();
    } catch {
      currentLikes = previousLikes;
      render();
    } finally {
      liking = false;
      button.disabled = false;
    }
  });
};
