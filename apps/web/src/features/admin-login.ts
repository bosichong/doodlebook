import { loginAdmin } from "./api";
import { t } from "./i18n";

export const getAdminLoginDestination = (
  next: string | null,
  currentOrigin: string,
): string => {
  if (!next?.startsWith("/") || next.startsWith("//")) {
    return "/admin";
  }

  try {
    const destination = new URL(next, currentOrigin);
    if (destination.origin !== currentOrigin) {
      return "/admin";
    }
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return "/admin";
  }
};

export const mountAdminLogin = (root: HTMLElement | null): void => {
  if (!root) {
    return;
  }

  const form = root.matches("#admin-login-form")
    ? (root as HTMLFormElement)
    : root.querySelector<HTMLFormElement>("#admin-login-form");
  const status = document.querySelector<HTMLElement>(
    "[data-admin-login-status]",
  );
  if (!form) {
    return;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const username = String(data.get("username") ?? "");
    const password = String(data.get("password") ?? "");
    const submit = form.querySelector<HTMLButtonElement>(
      'button[type="submit"]',
    );

    if (status) {
      status.textContent = t("login.submitting");
      status.classList.remove("is-error");
    }
    if (submit) {
      submit.disabled = true;
    }

    try {
      await loginAdmin(username, password);
      const next = new URLSearchParams(location.search).get("next");
      const destination = getAdminLoginDestination(next, location.origin);
      location.assign(destination);
    } catch (error) {
      if (status) {
        status.textContent =
          error instanceof Error ? error.message : t("login.failed");
        status.classList.add("is-error");
      }
    } finally {
      if (submit) {
        submit.disabled = false;
      }
    }
  });
};
