import { likeWork } from "./api";
import { t } from "./i18n";

export const bindLikeButton = (
  button: HTMLButtonElement,
  countElement: HTMLElement,
  workId: string,
  initialCount: number,
): void => {
  let currentLikes = initialCount;
  let liked = false;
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
