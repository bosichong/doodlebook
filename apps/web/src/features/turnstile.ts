export interface TurnstileWidget {
  getToken(): string;
  reset(): void;
}

interface TurnstileApi {
  render(
    container: HTMLElement,
    options: {
      sitekey: string;
      theme?: "light" | "dark" | "auto";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    },
  ): string;
  reset(widgetId?: string): void;
}

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let scriptPromise: Promise<void> | null = null;

const loadTurnstileScript = (): Promise<void> => {
  if (window.turnstile) {
    return Promise.resolve();
  }

  if (scriptPromise) {
    return scriptPromise;
  }

  scriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[data-doodlebook-turnstile="true"]',
    );

    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener(
        "error",
        () => reject(new Error(t("workbench.turnstileFailed"))),
        { once: true },
      );
      return;
    }

    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.dataset.doodlebookTurnstile = "true";
    script.addEventListener("load", () => resolve(), { once: true });
    script.addEventListener(
      "error",
      () => {
        scriptPromise = null;
        reject(new Error(t("workbench.turnstileFailed")));
      },
      { once: true },
    );
    document.head.append(script);
  });

  return scriptPromise;
};

export const mountTurnstile = async (
  container: HTMLElement,
  siteKey: string,
): Promise<TurnstileWidget> => {
  await loadTurnstileScript();

  if (!window.turnstile) {
    throw new Error(t("workbench.turnstileFailed"));
  }

  let token = "";
  const widgetId = window.turnstile.render(container, {
    sitekey: siteKey,
    theme: "light",
    callback: (value) => {
      token = value;
    },
    "expired-callback": () => {
      token = "";
    },
    "error-callback": () => {
      token = "";
    },
  });

  return {
    getToken: () => token,
    reset: () => {
      token = "";
      window.turnstile?.reset(widgetId);
    },
  };
};
import { t } from "./i18n";
