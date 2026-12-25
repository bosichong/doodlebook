import {
  createReplayState,
  applyDrawingEvent,
  type DrawingEvent,
  type RecordingSnapshot,
  type Recording,
  type ReplayState,
} from "@doodlebook/data-model";
import {
  composeOnWhite,
  createBrowserCanvasFactory,
  getContext2D,
  renderOperationsToContext,
  type CanvasFactory,
  type CanvasSurface,
} from "@doodlebook/drawing-engine";

export interface BuiltSnapshot extends RecordingSnapshot {
  blob: Blob;
}

export interface RecordingWithSnapshots {
  recording: Recording;
  snapshots: BuiltSnapshot[];
}

const canvasToPngBlob = async (canvas: CanvasSurface): Promise<Blob> => {
  const convertible = canvas as CanvasSurface & {
    convertToBlob?: (options?: ImageEncodeOptions) => Promise<Blob>;
    toBlob?: (callback: BlobCallback, type?: string, quality?: number) => void;
  };

  if (typeof convertible.convertToBlob === "function") {
    return convertible.convertToBlob({ type: "image/png" });
  }

  if (typeof convertible.toBlob === "function") {
    return new Promise((resolve, reject) => {
      convertible.toBlob?.((blob) => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error("Unable to encode replay snapshot."));
        }
      }, "image/png");
    });
  }

  throw new Error("Canvas implementation cannot encode PNG snapshots.");
};

const snapshotState = (
  state: ReplayState,
  canvasFactory: CanvasFactory,
  width: number,
  height: number,
): Promise<Blob> => {
  const content = canvasFactory(width, height);
  const visible = canvasFactory(width, height);
  renderOperationsToContext(getContext2D(content), state, width, height);
  composeOnWhite(
    getContext2D(visible),
    content as CanvasImageSource,
    width,
    height,
  );
  return canvasToPngBlob(visible);
};

export const buildRecordingSnapshots = async (
  recording: Recording,
  options: {
    interval?: number;
    maxSnapshots?: number;
    canvasFactory?: CanvasFactory;
  } = {},
): Promise<RecordingWithSnapshots> => {
  const interval = options.interval ?? 50;
  const maxSnapshots = options.maxSnapshots ?? 64;
  const canvasFactory = options.canvasFactory ?? createBrowserCanvasFactory();
  const state = createReplayState();
  const snapshots: BuiltSnapshot[] = [];
  let completedHistoryOperations = 0;
  let lastSnapshotOperationCount = 0;
  let snapshotNumber = 0;

  for (const [eventIndex, event] of recording.events.entries()) {
    applyDrawingEvent(state, event);

    if (
      event.type === "stroke_end" ||
      event.type === "clear" ||
      event.type === "undo" ||
      event.type === "redo"
    ) {
      completedHistoryOperations += 1;
    }

    if (
      completedHistoryOperations - lastSnapshotOperationCount >= interval &&
      state.liveStroke === null &&
      snapshots.length < maxSnapshots
    ) {
      snapshotNumber += 1;
      const blob = await snapshotState(
        state,
        canvasFactory,
        recording.canvas.width,
        recording.canvas.height,
      );
      const snapshot: BuiltSnapshot = {
        eventIndex: eventIndex + 1,
        time: event.time,
        historyCursor: state.cursor,
        imageKey: `snapshot-${String(snapshotNumber).padStart(3, "0")}.png`,
        blob,
      };
      snapshots.push(snapshot);
      lastSnapshotOperationCount = completedHistoryOperations;
    }
  }

  const snapshotMetadata: RecordingSnapshot[] = snapshots.map(
    ({ blob: _blob, ...snapshot }) => snapshot,
  );

  return {
    recording: {
      ...recording,
      events: recording.events.map((event: DrawingEvent) =>
        event.type === "stroke_points"
          ? {
              ...event,
              points: event.points.map((point) => ({ ...point })),
            }
          : event.type === "stroke_start"
            ? { ...event, point: { ...event.point } }
            : { ...event },
      ),
      snapshots: snapshotMetadata,
    },
    snapshots,
  };
};

export const createSnapshotIndex = (
  snapshots: BuiltSnapshot[],
): RecordingSnapshot[] =>
  snapshots.map(({ blob: _blob, ...snapshot }) => snapshot);
