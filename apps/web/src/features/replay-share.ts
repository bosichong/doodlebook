import type { PlaybackSpeed } from "@doodlebook/data-model";
import { fetchRecording, fetchWork } from "./api";
import { normalizeEmbedTheme, systemHostTheme } from "./embed-theme";
import { formatReplayTime } from "./format";
import { t } from "./i18n";
import { getSiteConfig } from "./site-config";

// UI 显示倍速 → 实际播放倍速：与作品详情页下拉一致（1/2/4 → 2/4/6）
const ACTUAL_SPEED_FROM_DISPLAY: Record<string, PlaybackSpeed> = {
  "1": 2,
  "2": 4,
  "4": 6,
};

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
  const displaySpeed: "1" | "2" | "4" =
    requestedSpeed === "1" || requestedSpeed === "2" || requestedSpeed === "4"
      ? (requestedSpeed as "1" | "2" | "4")
      : "2";

  const canvas = root.querySelector<HTMLCanvasElement>("#replay-canvas");
  const speedSelect = root.querySelector<HTMLSelectElement>("#replay-speed");
  const message = root.querySelector<HTMLElement>("[data-replay-message]");
  const controls = root.querySelector<HTMLElement>("[data-replay-controls]");
  const playButton = root.querySelector<HTMLButtonElement>("#replay-play");
  const progress = root.querySelector<HTMLInputElement>("#replay-progress");
  const currentTime = root.querySelector<HTMLOutputElement>("#replay-current");
  const totalTime = root.querySelector<HTMLOutputElement>("#replay-total");
  if (!canvas || !speedSelect || !playButton || !progress || !controls) {
    return;
  }

  const updateControls = (state: {
    playing: boolean;
    currentTime: number;
    duration: number;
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
    playButton.textContent = state.playing
      ? t("replay.pause")
      : t("replay.play");
    playButton.setAttribute("aria-pressed", String(state.playing));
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
    canvas.style.aspectRatio = `${recording.canvas.width} / ${recording.canvas.height}`;

    const engineInstance = new replayModule.ReplayEngine({
      canvas,
      onUpdate: (update) => updateControls(update),
    });
    await engineInstance.load(recording);
    engineInstance.setSpeed(ACTUAL_SPEED_FROM_DISPLAY[displaySpeed] ?? 4);
    speedSelect.value = displaySpeed;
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

  speedSelect.addEventListener("change", () => {
    const speed = ACTUAL_SPEED_FROM_DISPLAY[speedSelect.value];
    if (speed) {
      engine?.setSpeed(speed);
    }
  });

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
