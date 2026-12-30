import type { PlaybackSpeed } from "@doodlebook/data-model";
import { fetchRecording, fetchWork } from "./api";
import { normalizeEmbedTheme, systemHostTheme } from "./embed-theme";
import { formatReplayTime } from "./format";
import { setReplayPlayIcon } from "./replay-icons";
import { t } from "./i18n";
import { getSiteConfig } from "./site-config";

const normalizeOrigin = (value: string | null): string | null => {
  if (!value) {
    return null;
  }
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
};

const sendHeight = (hostOrigin: string | null): void => {
  if (window.parent === window) {
    return;
  }
  const height = Math.ceil(document.body.getBoundingClientRect().height);
  window.parent.postMessage(
    { type: "doodlebook:height", height },
    hostOrigin ?? "*",
  );
};

export const mountReplayShare = async (): Promise<void> => {
  const root = document.querySelector<HTMLElement>("[data-replay-share]");
  if (!root) {
    return;
  }

  const params = new URLSearchParams(location.search);
  const workParam = params.get("work");
  const requestedSpeed = params.get("speed");
  const displaySpeed: "2" | "4" | "8" =
    requestedSpeed === "2" || requestedSpeed === "4" || requestedSpeed === "8"
      ? (requestedSpeed as "2" | "4" | "8")
      : "4";

  const canvas = root.querySelector<HTMLCanvasElement>("#replay-canvas");
  const stage = root.querySelector<HTMLElement>("[data-replay-stage]");
  const speedButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-speed]"),
  );
  const message = root.querySelector<HTMLElement>("[data-replay-message]");
  const controls = root.querySelector<HTMLElement>("[data-replay-controls]");
  const playButton = root.querySelector<HTMLButtonElement>("#replay-play");
  const playIcon = root.querySelector<HTMLElement>("[data-replay-play-icon]");
  const pauseIcon = root.querySelector<HTMLElement>("[data-replay-pause-icon]");
  const progress = root.querySelector<HTMLInputElement>("#replay-progress");
  const introMarker = root.querySelector<HTMLElement>(
    "[data-replay-intro-marker]",
  );
  const currentTime = root.querySelector<HTMLOutputElement>("#replay-current");
  const totalTime = root.querySelector<HTMLOutputElement>("#replay-total");
  if (
    !canvas ||
    !stage ||
    speedButtons.length === 0 ||
    !playButton ||
    !progress ||
    !controls
  ) {
    return;
  }

  const updateControls = (state: {
    playing: boolean;
    currentTime: number;
    duration: number;
    ended: boolean;
  }): void => {
    progress.max = String(Math.max(1, Math.round(state.duration)));
    progress.value = String(Math.round(state.currentTime));
    if (currentTime) {
      currentTime.value = formatReplayTime(state.currentTime);
      currentTime.textContent = formatReplayTime(state.currentTime);
    }
    if (totalTime) {
      totalTime.value = formatReplayTime(state.duration);
      totalTime.textContent = formatReplayTime(state.duration);
    }
    playButton.setAttribute("aria-pressed", String(state.playing));
    // 图标切换：播放 ▶ / 暂停 ⏸（ended 回到 ▶，实现见 replay-icons.ts）
    if (playIcon && pauseIcon) {
      setReplayPlayIcon(playIcon, pauseIcon, state.playing, state.ended);
    }
    playButton.setAttribute(
      "aria-label",
      state.playing ? t("replay.pause") : t("replay.play"),
    );
  };

  document.documentElement.dataset.embedHostTheme = systemHostTheme();
  try {
    const configured = normalizeEmbedTheme((await getSiteConfig()).embedTheme);
    if (configured) {
      document.documentElement.dataset.embedHostTheme = configured;
    }
  } catch {
    // 设置读取失败：保留系统深浅兜底。
  }

  if (!workParam) {
    if (message) {
      message.textContent = t("replayShare.missingWork");
    }
    return;
  }

  let engine: {
    play: () => void;
    pause: () => void;
    seek: (time: number) => void;
    setSpeed: (speed: PlaybackSpeed) => void;
    state: {
      playing: boolean;
      currentTime: number;
      duration: number;
      speed: number;
    };
  } | null = null;

  try {
    const [work, recording, replayModule] = await Promise.all([
      fetchWork(workParam),
      fetchRecording(workParam),
      import("@doodlebook/replay-engine"),
    ]);

    document.title = `${work.nickname} — Doodlebook`;
    canvas.width = recording.canvas.width;
    canvas.height = recording.canvas.height;
    // 舞台比例 = 画布比例，iframe 的 aspect-ratio 与之一致 → 任何宽度都不变形、不出滚动条
    stage.style.aspectRatio = `${recording.canvas.width} / ${recording.canvas.height}`;

    const engineInstance = new replayModule.ReplayEngine({
      canvas,
      onUpdate: (update) => updateControls(update),
    });
    await engineInstance.load(recording);
    if (introMarker) {
      introMarker.style.left = `${Math.min(
        100,
        (replayModule.REPLAY_FINAL_HOLD_MS / engineInstance.state.duration) *
          100,
      )}%`;
    }
    engineInstance.setSpeed(Number(displaySpeed) as PlaybackSpeed);
    for (const button of speedButtons) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.speed === displaySpeed),
      );
    }
    engine = engineInstance;
    controls.hidden = false;
    updateControls(engineInstance.state);
    engineInstance.play();
  } catch (error) {
    if (message) {
      message.textContent =
        error instanceof Error ? error.message : t("replayShare.loadFailed");
      message.classList.add("is-error");
    }
    return;
  }

  playButton.addEventListener("click", () => {
    if (!engine) {
      return;
    }
    if (engine.state.playing) {
      engine.pause();
    } else {
      engine.play();
    }
  });

  progress.addEventListener("input", () => {
    engine?.seek(Number(progress.value));
  });

  for (const button of speedButtons) {
    button.addEventListener("click", () => {
      if (!engine) {
        return;
      }
      const speed = Number(button.dataset.speed) as PlaybackSpeed;
      engine.setSpeed(speed);
      for (const item of speedButtons) {
        item.setAttribute(
          "aria-pressed",
          String(item.dataset.speed === button.dataset.speed),
        );
      }
    });
  }

  const explicitHostOrigin = normalizeOrigin(params.get("host"));
  const referrerOrigin = normalizeOrigin(document.referrer);
  const expectedHostOrigin =
    explicitHostOrigin ?? referrerOrigin ?? location.origin;

  window.addEventListener("message", (event) => {
    if (
      event.origin !== expectedHostOrigin ||
      typeof event.data !== "object" ||
      event.data === null ||
      (event.data as { type?: unknown }).type !== "doodlebook:request-height"
    ) {
      return;
    }
    sendHeight(event.origin);
  });

  const observer = new ResizeObserver(() =>
    sendHeight(explicitHostOrigin ?? referrerOrigin),
  );
  observer.observe(document.body);
  window.addEventListener(
    "load",
    () => sendHeight(explicitHostOrigin ?? referrerOrigin),
    { once: true } as AddEventListenerOptions,
  );
  sendHeight(explicitHostOrigin ?? referrerOrigin);
};
