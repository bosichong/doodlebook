import {
  projectRecordingAt,
  type PlaybackSpeed,
  type Recording,
  type ReplayState,
} from "@doodlebook/data-model";
import {
  applyOperationToContext,
  composeOnWhite,
  createBrowserCanvasFactory,
  getContext2D,
  renderOperationsToContext,
  renderStrokeToContext,
  type CanvasFactory,
  type CanvasSurface,
} from "@doodlebook/drawing-engine";
import { normalizeRecordingTimeline } from "./timeline";

export const REPLAY_FINAL_HOLD_MS = 2000;

export interface ReplayUpdate {
  currentTime: number;
  duration: number;
  playing: boolean;
  speed: PlaybackSpeed;
  ended: boolean;
}

export interface FrameScheduler {
  request(callback: (timestamp: number) => void): number;
  cancel(handle: number): void;
  now(): number;
}

const defaultScheduler = (): FrameScheduler => ({
  request(callback) {
    if (
      typeof requestAnimationFrame === "function" &&
      typeof performance !== "undefined"
    ) {
      return requestAnimationFrame(callback);
    }

    return setTimeout(() => callback(Date.now()), 16) as unknown as number;
  },
  cancel(handle) {
    if (typeof cancelAnimationFrame === "function") {
      cancelAnimationFrame(handle);
      return;
    }

    clearTimeout(handle as unknown as ReturnType<typeof setTimeout>);
  },
  now() {
    if (typeof performance !== "undefined") {
      return performance.now();
    }

    return Date.now();
  },
});

export interface ReplayEngineOptions {
  canvas: CanvasSurface;
  canvasFactory?: CanvasFactory;
  scheduler?: FrameScheduler;
  onUpdate?: (update: ReplayUpdate) => void;
}

interface DecodedSnapshot {
  eventIndex: number;
  time: number;
  historyCursor: number;
  image: CanvasImageSource;
}

interface ImageElementLike {
  src: string;
  decode?: () => Promise<void>;
  onload: (() => void) | null;
  onerror: (() => void) | null;
}

const loadSnapshotImage = async (
  dataUrl: string,
): Promise<CanvasImageSource> => {
  if (typeof Image === "undefined") {
    throw new Error(
      "Replay snapshot decoding requires an Image implementation.",
    );
  }

  const image = new Image() as unknown as ImageElementLike;
  const loaded = new Promise<void>((resolve, reject) => {
    image.onload = () => resolve();
    image.onerror = () =>
      reject(new Error("Unable to decode replay snapshot."));
  });
  image.src = dataUrl;

  if (typeof image.decode === "function") {
    try {
      await image.decode();
      return image as unknown as CanvasImageSource;
    } catch {
      await loaded;
      return image as unknown as CanvasImageSource;
    }
  }

  await loaded;
  return image as unknown as CanvasImageSource;
};

export class ReplayEngine {
  readonly canvas: CanvasSurface;
  width: number;
  height: number;

  private readonly canvasFactory: CanvasFactory;
  private readonly scheduler: FrameScheduler;
  private readonly onUpdate: ((update: ReplayUpdate) => void) | undefined;
  private readonly visibleContext: CanvasRenderingContext2D;
  private contentCanvas: CanvasSurface;
  private contentContext: CanvasRenderingContext2D;

  private recording: Recording | null = null;
  private decodedSnapshots: DecodedSnapshot[] = [];
  private recordingDuration = 0;
  private currentTime = 0;
  private duration = 0;
  private speed: PlaybackSpeed = 2;
  private playing = false;
  private ended = false;
  private frameHandle: number | null = null;
  private lastFrameTimestamp: number | null = null;

  constructor(options: ReplayEngineOptions) {
    this.canvas = options.canvas;
    this.canvasFactory = options.canvasFactory ?? createBrowserCanvasFactory();
    this.scheduler = options.scheduler ?? defaultScheduler();
    this.onUpdate = options.onUpdate;
    this.width = options.canvas.width;
    this.height = options.canvas.height;
    this.visibleContext = getContext2D(this.canvas);
    this.contentCanvas = this.canvasFactory(this.width, this.height);
    this.contentContext = getContext2D(this.contentCanvas);
    this.render();
  }

  async load(source: Recording): Promise<void> {
    this.pause();
    const recording = normalizeRecordingTimeline(source);
    this.recording = recording;
    this.width = recording.canvas.width;
    this.height = recording.canvas.height;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.contentCanvas = this.canvasFactory(this.width, this.height);
    this.contentContext = getContext2D(this.contentCanvas);
    this.recordingDuration = Math.max(
      recording.duration,
      recording.events.at(-1)?.time ?? 0,
    );
    this.duration =
      this.recordingDuration > 0
        ? REPLAY_FINAL_HOLD_MS + this.recordingDuration
        : 0;
    this.currentTime = 0;
    this.ended = this.duration === 0;
    this.decodedSnapshots = [];

    if (typeof Image !== "undefined") {
      const decoded = (
        await Promise.all(
          recording.snapshots
            .filter((snapshot) => typeof snapshot.imageData === "string")
            .map(async (snapshot) => {
              try {
                return {
                  eventIndex: snapshot.eventIndex,
                  time: snapshot.time,
                  historyCursor: snapshot.historyCursor,
                  image: await loadSnapshotImage(snapshot.imageData ?? ""),
                };
              } catch {
                return null;
              }
            }),
        )
      ).filter((snapshot): snapshot is DecodedSnapshot => snapshot !== null);
      this.decodedSnapshots = decoded.sort(
        (left, right) => left.time - right.time,
      );
    }

    this.render();
    this.notify();
  }

  get state(): ReplayUpdate {
    return {
      currentTime: this.currentTime,
      duration: this.duration,
      playing: this.playing,
      speed: this.speed,
      ended: this.ended,
    };
  }

  play(): void {
    if (!this.recording || this.playing) {
      return;
    }

    if (this.ended || this.currentTime >= this.duration) {
      this.currentTime = 0;
      this.ended = false;
      this.render();
    }

    this.playing = true;
    this.lastFrameTimestamp = null;
    this.notify();
    this.frameHandle = this.scheduler.request(this.handleFrame);
  }

  pause(): void {
    if (!this.playing && this.frameHandle === null) {
      return;
    }

    this.playing = false;
    this.lastFrameTimestamp = null;

    if (this.frameHandle !== null) {
      this.scheduler.cancel(this.frameHandle);
      this.frameHandle = null;
    }

    this.notify();
  }

  restart(): void {
    this.pause();
    this.currentTime = 0;
    this.ended = false;
    this.render();
    this.notify();
  }

  seek(time: number): void {
    const clamped = Math.min(this.duration, Math.max(0, time));
    // 进度条刻度是取整后的秒/毫秒值，拖到最右端时可能比真实 duration 少不到 1ms；
    // 这里吸附到结尾，避免最后几毫秒的事件（如 stroke_end）被截掉看不到完整画面
    this.currentTime =
      this.duration > 0 && this.duration - clamped < 1
        ? this.duration
        : clamped;
    this.ended = this.currentTime >= this.duration && this.duration > 0;
    this.render();
    this.notify();
  }

  setSpeed(speed: PlaybackSpeed): void {
    this.speed = speed;
    this.lastFrameTimestamp = null;
    this.notify();
  }

  advance(deltaMs: number): void {
    if (!this.recording || deltaMs <= 0) {
      return;
    }

    let remaining = deltaMs;
    // 开头展示最终作品的 2 秒同样计入进度，但固定按实际时间走，不受倍速影响。
    if (this.recordingDuration > 0 && this.currentTime < REPLAY_FINAL_HOLD_MS) {
      const introDelta = Math.min(
        remaining,
        REPLAY_FINAL_HOLD_MS - this.currentTime,
      );
      this.currentTime += introDelta;
      remaining -= introDelta;
    }
    if (remaining > 0) {
      this.currentTime = Math.min(
        this.duration,
        this.currentTime + remaining * this.speed,
      );
    }
    this.ended = this.currentTime >= this.duration;
    this.render();

    if (this.ended) {
      this.pause();
    } else {
      this.notify();
    }
  }

  private handleFrame = (timestamp: number): void => {
    if (!this.playing || !this.recording) {
      return;
    }

    const delta =
      this.lastFrameTimestamp === null
        ? 0
        : Math.min(100, Math.max(0, timestamp - this.lastFrameTimestamp));
    this.lastFrameTimestamp = timestamp;
    this.advance(delta);

    if (this.playing) {
      this.frameHandle = this.scheduler.request(this.handleFrame);
    }
  };

  private canIncrementSnapshot(
    snapshot: DecodedSnapshot,
    state: ReplayState,
    playbackTime: number,
  ): boolean {
    if (!this.recording || state.cursor < snapshot.historyCursor) {
      return false;
    }

    for (
      let index = snapshot.eventIndex;
      index < this.recording.events.length;
      index += 1
    ) {
      const event = this.recording.events[index];

      if (!event || event.time > playbackTime) {
        break;
      }

      if (
        event.type === "undo" ||
        event.type === "redo" ||
        event.type === "clear"
      ) {
        return false;
      }
    }

    return true;
  }

  private renderFromSnapshot(
    snapshot: DecodedSnapshot,
    state: ReplayState,
  ): void {
    this.contentContext.save();
    this.contentContext.setTransform(1, 0, 0, 1, 0, 0);
    this.contentContext.clearRect(0, 0, this.width, this.height);
    this.contentContext.drawImage(
      snapshot.image,
      0,
      0,
      this.width,
      this.height,
    );
    this.contentContext.restore();

    for (const operation of state.operations.slice(
      snapshot.historyCursor,
      state.cursor,
    )) {
      applyOperationToContext(
        this.contentContext,
        operation,
        this.width,
        this.height,
      );
    }

    if (state.liveStroke) {
      renderStrokeToContext(
        this.contentContext,
        state.liveStroke,
        this.width,
        this.height,
      );
    }
  }

  private render(): void {
    if (!this.recording) {
      this.visibleContext.save();
      this.visibleContext.fillStyle = "#ffffff";
      this.visibleContext.fillRect(0, 0, this.width, this.height);
      this.visibleContext.restore();
      return;
    }

    const recording = this.recording;
    const playbackTime =
      this.currentTime < REPLAY_FINAL_HOLD_MS
        ? this.recordingDuration
        : Math.min(
            this.recordingDuration,
            this.currentTime - REPLAY_FINAL_HOLD_MS,
          );
    const state = projectRecordingAt(recording, playbackTime);
    const snapshot = [...this.decodedSnapshots]
      .reverse()
      .find(
        (candidate) =>
          candidate.time <= playbackTime &&
          candidate.eventIndex <= recording.events.length &&
          this.canIncrementSnapshot(candidate, state, playbackTime),
      );

    if (snapshot) {
      this.renderFromSnapshot(snapshot, state);
    } else {
      renderOperationsToContext(
        this.contentContext,
        state,
        this.width,
        this.height,
      );
    }

    composeOnWhite(
      this.visibleContext,
      this.contentCanvas as CanvasImageSource,
      this.width,
      this.height,
    );
  }

  private notify(): void {
    this.onUpdate?.(this.state);
  }

  destroy(): void {
    this.pause();
  }
}
