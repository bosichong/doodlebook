export const RECORDING_VERSION = 1 as const;
export const MAX_RECORDING_TIME_MS = 24 * 60 * 60 * 1000;

export const CANVAS_WIDTH = 640;
export const CANVAS_HEIGHT = 480;

export type DrawingTool = "pen" | "eraser";
export type WorkStatus = "published" | "pending" | "rejected" | "hidden" | "deleted";
export type PlaybackSpeed = 0.5 | 1 | 2 | 4 | 6 | 8;
export type SiteLocale = "en" | "zh-CN" | "zh-TW";
export type DefaultLocale = SiteLocale | "auto";
export type EmbedTheme = "light" | "dark";
export const DEFAULT_LOCALES: readonly DefaultLocale[] = [
  "auto",
  "zh-CN",
  "zh-TW",
  "en",
];

export interface RecordedPoint {
  x: number;
  y: number;
  time: number;
  pressure: number;
}

export interface StrokeOperation {
  kind: "stroke";
  id: string;
  tool: DrawingTool;
  color: string;
  size: number;
  points: RecordedPoint[];
}

export interface ClearOperation {
  kind: "clear";
  id: string;
}

export type DrawingOperation = StrokeOperation | ClearOperation;

export interface StrokeStartEvent {
  type: "stroke_start";
  time: number;
  strokeId: string;
  tool: DrawingTool;
  color: string;
  size: number;
  point: RecordedPoint;
  historyFrom: number;
  historyTo: number;
}

export interface StrokePointsEvent {
  type: "stroke_points";
  time: number;
  strokeId: string;
  points: RecordedPoint[];
  historyFrom: number;
  historyTo: number;
}

export interface StrokeEndEvent {
  type: "stroke_end";
  time: number;
  strokeId: string;
  historyFrom: number;
  historyTo: number;
}

export interface UndoEvent {
  type: "undo";
  time: number;
  operationId: string | null;
  historyFrom: number;
  historyTo: number;
}

export interface RedoEvent {
  type: "redo";
  time: number;
  operationId: string | null;
  historyFrom: number;
  historyTo: number;
}

export interface ClearEvent {
  type: "clear";
  time: number;
  operationId: string;
  historyFrom: number;
  historyTo: number;
}

export type DrawingEvent =
  | StrokeStartEvent
  | StrokePointsEvent
  | StrokeEndEvent
  | UndoEvent
  | RedoEvent
  | ClearEvent;

export interface RecordingSnapshot {
  eventIndex: number;
  time: number;
  historyCursor: number;
  imageData?: string;
  imageKey?: string;
}

export interface Recording {
  version: typeof RECORDING_VERSION;
  canvas: {
    width: number;
    height: number;
  };
  duration: number;
  events: DrawingEvent[];
  snapshots: RecordingSnapshot[];
}

export interface PublicWork {
  id: string;
  title: string;
  description: string;
  nickname: string;
  website: string;
  avatarHash: string | null;
  likeCount: number;
  imageUrl: string;
  thumbnailUrl: string;
  canvasWidth: number;
  canvasHeight: number;
  duration: number;
  createdAt: number;
  updatedAt: number;
}

export interface PublicWorkView extends PublicWork {
  liked: boolean;
}

export interface WorkLikeResult {
  liked: true;
  likeCount: number;
}

export interface AdminWorkEmail {
  email: string | null;
}

export interface AdminWork extends PublicWork {
  status: WorkStatus;
  recordingUrl: string;
  hasEmail: boolean;
  recordingSize: number;
}

export interface WorkListPayload {
  items: PublicWorkView[];
  nextCursor: string | null;
}

export interface AdminWorkListPayload {
  items: AdminWork[];
  nextCursor: string | null;
}

export interface PublicConfig {
  pageTitle: string;
  pageWidth: number;
  defaultLocale: DefaultLocale;
  submissionEnabled: boolean;
  turnstileEnabled: boolean;
  turnstileSiteKey: string;
  hostEmbedUrl: string;
  cooldownMs: number;
  maxRecordingBytes: number;
  maxImageBytes: number;
  maxDescriptionLength: number;
  galleryPageSize: number;
  canvasWidth: number;
  canvasHeight: number;
  accentColor: string;
  borderColor: string;
  embedTheme: EmbedTheme;
  homeEyebrow: string;
  homeTitle: string;
  homeLead: string;
  galleryEyebrow: string;
  galleryHeading: string;
  galleryLead: string;
  galleryTitle: string;
  galleryDescription: string;
  pageCopy: Record<string, string>;
}

export interface SystemSettings {
  submissionEnabled: boolean;
  turnstileEnabled: boolean;
  moderationEnabled: boolean;
  standaloneSiteEnabled: boolean;
  hostEmbedUrl: string;
  defaultLocale: DefaultLocale;
  submissionCooldownMs: number;
  maxRecordingBytes: number;
  maxImageBytes: number;
  maxDescriptionLength: number;
  galleryPageSize: number;
  canvasWidth: number;
  canvasHeight: number;
  pageTitle: string;
  pageWidth: number;
  embedAllowedOrigins: string;
  accentColor: string;
  borderColor: string;
  embedTheme: EmbedTheme;
  homeEyebrow: string;
  homeTitle: string;
  homeLead: string;
  galleryEyebrow: string;
  galleryHeading: string;
  galleryLead: string;
  galleryTitle: string;
  galleryDescription: string;
  pageCopy: Record<string, string>;
}

export interface BackupWork {
  id: string;
  title: string;
  description: string;
  nickname: string;
  website: string;
  emailEncrypted: string | null;
  imageKey: string;
  thumbnailKey: string;
  shareKey: string;
  recordingKey: string;
  snapshotKey: string | null;
  canvasWidth: number;
  canvasHeight: number;
  duration: number;
  status: WorkStatus;
  createdAt: number;
  updatedAt: number;
  likeIpHashes: string[];
}

export interface BackupFile {
  format: "doodlebook-backup";
  version: 1;
  exportedAt: string;
  settings: SystemSettings;
  works: BackupWork[];
  objects: Record<string, string>;
}

export interface BackupImportResult {
  works: number;
  created: number;
  updated: number;
  objects: number;
  skippedObjects: string[];
}

export interface AdminStats {
  total: number;
  published: number;
  pending: number;
  hidden: number;
  deleted: number;
  today: number;
}

export interface AuditLogEntry {
  id: number;
  operation: string;
  workId: string | null;
  actor: string;
  createdAt: number;
  result: string;
  details: Record<string, unknown> | null;
}

export interface ReplayState {
  operations: DrawingOperation[];
  cursor: number;
  liveStroke: StrokeOperation | null;
}

export interface ApiSuccess<T> {
  ok: true;
  data: T;
}

export interface ApiFailure {
  ok: false;
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

const TOOL_VALUES = new Set<DrawingTool>(["pen", "eraser"]);
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const EVENT_TYPES = new Set([
  "stroke_start",
  "stroke_points",
  "stroke_end",
  "undo",
  "redo",
  "clear",
]);

export const createReplayState = (): ReplayState => ({
  operations: [],
  cursor: 0,
  liveStroke: null,
});

export const cloneReplayState = (state: ReplayState): ReplayState => ({
  operations: state.operations.map((operation) =>
    operation.kind === "stroke"
      ? {
          ...operation,
          points: operation.points.map((point) => ({ ...point })),
        }
      : { ...operation },
  ),
  cursor: state.cursor,
  liveStroke: state.liveStroke
    ? {
        ...state.liveStroke,
        points: state.liveStroke.points.map((point) => ({ ...point })),
      }
    : null,
});

const insertAtCursor = (
  state: ReplayState,
  operation: DrawingOperation,
): void => {
  state.operations.splice(state.cursor);
  state.operations.push(operation);
  state.cursor = state.operations.length;
};

export const applyDrawingEvent = (
  state: ReplayState,
  event: DrawingEvent,
): void => {
  switch (event.type) {
    case "stroke_start":
      state.liveStroke = {
        kind: "stroke",
        id: event.strokeId,
        tool: event.tool,
        color: event.color,
        size: event.size,
        points: [{ ...event.point }],
      };
      state.cursor = Math.min(
        state.operations.length,
        Math.max(0, event.historyTo),
      );
      break;
    case "stroke_points":
      if (!state.liveStroke || state.liveStroke.id !== event.strokeId) {
        throw new Error(`Stroke ${event.strokeId} is not active.`);
      }
      state.liveStroke.points.push(
        ...event.points.map((point) => ({ ...point })),
      );
      break;
    case "stroke_end":
      if (!state.liveStroke || state.liveStroke.id !== event.strokeId) {
        throw new Error(`Stroke ${event.strokeId} is not active.`);
      }
      insertAtCursor(state, state.liveStroke);
      state.liveStroke = null;
      state.cursor = Math.min(
        state.operations.length,
        Math.max(0, event.historyTo),
      );
      break;
    case "undo":
      state.cursor = Math.max(0, event.historyTo);
      break;
    case "redo":
      state.cursor = Math.min(state.operations.length, event.historyTo);
      break;
    case "clear":
      insertAtCursor(state, {
        kind: "clear",
        id: event.operationId,
      });
      state.cursor = Math.min(
        state.operations.length,
        Math.max(0, event.historyTo),
      );
      break;
  }
};

export const projectRecordingAt = (
  recording: Recording,
  time = Number.POSITIVE_INFINITY,
): ReplayState => {
  const state = createReplayState();

  for (const event of recording.events) {
    if (event.time > time) {
      break;
    }

    if (event.type === "stroke_points") {
      const visiblePoints = event.points.filter((point) => point.time <= time);
      if (visiblePoints.length > 0) {
        applyDrawingEvent(state, {
          ...event,
          points: visiblePoints,
        });
      }
      continue;
    }

    applyDrawingEvent(state, event);
  }

  return state;
};

export const projectRecordingState = (recording: Recording): ReplayState =>
  projectRecordingAt(recording);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

const isRecordedPoint = (value: unknown): value is RecordedPoint => {
  if (!isRecord(value)) {
    return false;
  }

  return (
    isFiniteNumber(value.x) &&
    value.x >= 0 &&
    value.x <= 1 &&
    isFiniteNumber(value.y) &&
    value.y >= 0 &&
    value.y <= 1 &&
    isFiniteNumber(value.time) &&
    value.time >= 0 &&
    value.time <= MAX_RECORDING_TIME_MS &&
    isFiniteNumber(value.pressure) &&
    value.pressure >= 0 &&
    value.pressure <= 1
  );
};

const isHistoryEvent = (event: Record<string, unknown>): boolean =>
  isFiniteNumber(event.time) &&
  event.time >= 0 &&
  event.time <= MAX_RECORDING_TIME_MS &&
  Number.isInteger(event.historyFrom) &&
  (event.historyFrom as number) >= 0 &&
  Number.isInteger(event.historyTo) &&
  (event.historyTo as number) >= 0;

export interface RecordingValidationOptions {
  maxBytes?: number;
  maxEvents?: number;
  canvasWidth?: number;
  canvasHeight?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}

export const validateRecording = (
  input: unknown,
  options: RecordingValidationOptions = {},
): ValidationResult => {
  const errors: string[] = [];
  const maxEvents = options.maxEvents ?? 100_000;
  const canvasWidth = options.canvasWidth ?? CANVAS_WIDTH;
  const canvasHeight = options.canvasHeight ?? CANVAS_HEIGHT;

  if (
    options.maxBytes !== undefined &&
    new TextEncoder().encode(JSON.stringify(input)).byteLength >
      options.maxBytes
  ) {
    errors.push("Recording exceeds the configured byte limit.");
  }

  if (!isRecord(input)) {
    return { valid: false, errors: ["Recording must be an object."] };
  }

  if (input.version !== RECORDING_VERSION) {
    errors.push("Unsupported recording version.");
  }

  if (
    !isRecord(input.canvas) ||
    input.canvas.width !== canvasWidth ||
    input.canvas.height !== canvasHeight
  ) {
    errors.push(`Recording canvas must be ${canvasWidth} × ${canvasHeight}.`);
  }

  if (
    !isFiniteNumber(input.duration) ||
    input.duration < 0 ||
    input.duration > MAX_RECORDING_TIME_MS
  ) {
    errors.push("Recording duration must be within the supported time range.");
  }

  if (!Array.isArray(input.events) || input.events.length === 0) {
    errors.push("Recording must contain drawing events.");
    return { valid: false, errors };
  }

  if (input.events.length > maxEvents) {
    errors.push(`Recording contains more than ${maxEvents} events.`);
  }

  let previousEventTime = 0;
  let previousPointTime = 0;
  leaveEventValidation: for (const [
    index,
    rawEvent,
  ] of input.events.entries()) {
    if (!isRecord(rawEvent) || typeof rawEvent.type !== "string") {
      errors.push(`Event ${index} is malformed.`);
      continue;
    }

    if (!EVENT_TYPES.has(rawEvent.type) || !isHistoryEvent(rawEvent)) {
      errors.push(`Event ${index} has an invalid type or history state.`);
      continue leaveEventValidation;
    }

    const eventTime = rawEvent.time as number;
    if (eventTime < previousEventTime) {
      errors.push(`Event ${index} time is not monotonic.`);
    }
    previousEventTime = eventTime;

    switch (rawEvent.type) {
      case "stroke_start":
        if (
          typeof rawEvent.strokeId !== "string" ||
          !TOOL_VALUES.has(rawEvent.tool as DrawingTool) ||
          typeof rawEvent.color !== "string" ||
          !COLOR_PATTERN.test(rawEvent.color) ||
          !isFiniteNumber(rawEvent.size) ||
          rawEvent.size < 1 ||
          rawEvent.size > 60 ||
          !isRecordedPoint(rawEvent.point)
        ) {
          errors.push(`Stroke start event ${index} is invalid.`);
        } else if (
          rawEvent.point.time < previousPointTime ||
          rawEvent.point.time > eventTime
        ) {
          errors.push(
            `Stroke start event ${index} point time is not monotonic or exceeds the event time.`,
          );
        } else {
          previousPointTime = rawEvent.point.time;
        }
        break;
      case "stroke_points":
        if (
          typeof rawEvent.strokeId !== "string" ||
          !Array.isArray(rawEvent.points) ||
          rawEvent.points.length === 0 ||
          !rawEvent.points.every(isRecordedPoint)
        ) {
          errors.push(`Stroke points event ${index} is invalid.`);
        } else {
          for (const point of rawEvent.points as RecordedPoint[]) {
            if (point.time < previousPointTime || point.time > eventTime) {
              errors.push(
                `Stroke points event ${index} has a non-monotonic point time.`,
              );
              break;
            }
            previousPointTime = point.time;
          }
        }
        break;
      case "stroke_end":
        if (typeof rawEvent.strokeId !== "string") {
          errors.push(`Stroke end event ${index} is invalid.`);
        }
        break;
      case "undo":
      case "redo":
        if (
          rawEvent.operationId !== null &&
          typeof rawEvent.operationId !== "string"
        ) {
          errors.push(`History event ${index} is invalid.`);
        }
        break;
      case "clear":
        if (typeof rawEvent.operationId !== "string") {
          errors.push(`Clear event ${index} is invalid.`);
        }
        break;
    }
  }

  if (input.snapshots !== undefined) {
    if (!Array.isArray(input.snapshots)) {
      errors.push("Recording snapshots must be an array.");
    } else {
      for (const [index, snapshot] of input.snapshots.entries()) {
        if (
          !isRecord(snapshot) ||
          !Number.isInteger(snapshot.eventIndex) ||
          !isFiniteNumber(snapshot.time) ||
          !Number.isInteger(snapshot.historyCursor)
        ) {
          errors.push(`Snapshot ${index} is invalid.`);
        }
      }
    }
  }

  if (
    errors.length === 0 &&
    isFiniteNumber(input.duration) &&
    input.duration < Math.max(previousEventTime, previousPointTime)
  ) {
    errors.push("Recording duration is shorter than its last event.");
  }

  if (errors.length === 0) {
    try {
      projectRecordingState(input as unknown as Recording);
    } catch (error) {
      errors.push(
        error instanceof Error
          ? error.message
          : "Recording event sequence is inconsistent.",
      );
    }
  }

  return { valid: errors.length === 0, errors };
};
