import {
  createReplayState,
  projectRecordingState,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  RECORDING_VERSION,
  type DrawingEvent,
  type DrawingTool,
  type RecordedPoint,
  type Recording,
  type ReplayState,
  type StrokeOperation,
} from "@doodlebook/data-model";
import {
  composeOnWhite,
  createBrowserCanvasFactory,
  getContext2D,
  renderOperationsToContext,
  renderStrokeToContext,
  type CanvasFactory,
  type CanvasSurface,
} from "./render";

export interface StrokeInputPoint {
  x: number;
  y: number;
  pressure: number;
}

export interface DrawingEngineOptions {
  canvas: CanvasSurface;
  width?: number;
  height?: number;
  canvasFactory?: CanvasFactory;
  now?: () => number;
  createId?: () => string;
  onChange?: () => void;
}

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

const clonePoint = (point: RecordedPoint): RecordedPoint => ({ ...point });

const cloneEvent = (event: DrawingEvent): DrawingEvent => {
  if (event.type === "stroke_points") {
    return {
      ...event,
      points: event.points.map(clonePoint),
    };
  }

  if (event.type === "stroke_start") {
    return {
      ...event,
      point: clonePoint(event.point),
    };
  }

  return { ...event };
};

export class DrawingEngine {
  readonly canvas: CanvasSurface;
  readonly width: number;
  readonly height: number;

  private readonly canvasFactory: CanvasFactory;
  private readonly now: () => number;
  private readonly createId: () => string;
  private readonly onChange: (() => void) | undefined;
  private readonly visibleContext: CanvasRenderingContext2D;
  private readonly committedCanvas: CanvasSurface;
  private readonly committedContext: CanvasRenderingContext2D;
  private readonly contentCanvas: CanvasSurface;
  private readonly contentContext: CanvasRenderingContext2D;

  private state: ReplayState = createReplayState();
  private events: DrawingEvent[] = [];
  private sessionStartedAt: number;
  private latestEventTime = 0;

  constructor(options: DrawingEngineOptions) {
    this.canvas = options.canvas;
    this.width = options.width ?? CANVAS_WIDTH;
    this.height = options.height ?? CANVAS_HEIGHT;
    this.canvas.width = this.width;
    this.canvas.height = this.height;
    this.canvasFactory = options.canvasFactory ?? createBrowserCanvasFactory();
    this.now = options.now ?? (() => performance.now());
    this.createId =
      options.createId ??
      (() => {
        if (typeof crypto.randomUUID === "function") {
          return crypto.randomUUID();
        }

        return `id-${Date.now()}-${Math.random().toString(16).slice(2)}`;
      });
    this.onChange = options.onChange;
    this.visibleContext = getContext2D(this.canvas);
    this.committedCanvas = this.canvasFactory(this.width, this.height);
    this.committedContext = getContext2D(this.committedCanvas);
    this.contentCanvas = this.canvasFactory(this.width, this.height);
    this.contentContext = getContext2D(this.contentCanvas);
    this.sessionStartedAt = this.now();
    this.render();
  }

  get canUndo(): boolean {
    return this.state.cursor > 0;
  }

  get canRedo(): boolean {
    return this.state.cursor < this.state.operations.length;
  }

  get isDrawing(): boolean {
    return this.state.liveStroke !== null;
  }

  get operationCount(): number {
    return this.state.operations.length;
  }

  get historyCursor(): number {
    return this.state.cursor;
  }

  private currentTime(): number {
    const elapsed = Math.max(0, this.now() - this.sessionStartedAt);
    this.latestEventTime = Math.max(this.latestEventTime, Math.floor(elapsed));
    return this.latestEventTime;
  }

  private emit(event: DrawingEvent): void {
    this.events.push(event);
  }

  private notifyChange(): void {
    this.onChange?.();
  }

  private renderCommitted(): void {
    renderOperationsToContext(
      this.committedContext,
      {
        operations: this.state.operations,
        cursor: this.state.cursor,
        liveStroke: null,
      },
      this.width,
      this.height,
    );
  }

  private renderContent(): void {
    this.contentContext.save();
    this.contentContext.setTransform(1, 0, 0, 1, 0, 0);
    this.contentContext.clearRect(0, 0, this.width, this.height);
    this.contentContext.drawImage(
      this.committedCanvas as CanvasImageSource,
      0,
      0,
      this.width,
      this.height,
    );
    this.contentContext.restore();

    if (this.state.liveStroke) {
      renderStrokeToContext(
        this.contentContext,
        this.state.liveStroke,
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

  private render(): void {
    this.renderCommitted();
    this.renderContent();
  }

  private toRecordedPoint(
    input: StrokeInputPoint,
    time: number,
  ): RecordedPoint {
    return {
      x: clamp(input.x, 0, 1),
      y: clamp(input.y, 0, 1),
      time,
      pressure: clamp(input.pressure, 0, 1),
    };
  }

  beginStroke(
    input: StrokeInputPoint,
    options: {
      tool: DrawingTool;
      color: string;
      size: number;
    },
  ): void {
    if (this.state.liveStroke) {
      this.endStroke();
    }

    const time = this.currentTime();
    const point = this.toRecordedPoint(input, time);
    const stroke: StrokeOperation = {
      kind: "stroke",
      id: this.createId(),
      tool: options.tool,
      color: options.color,
      size: clamp(options.size, 1, 60),
      points: [point],
    };
    const historyIndex = this.state.cursor;
    this.state.liveStroke = stroke;
    this.emit({
      type: "stroke_start",
      time,
      strokeId: stroke.id,
      tool: stroke.tool,
      color: stroke.color,
      size: stroke.size,
      point,
      historyFrom: historyIndex,
      historyTo: historyIndex,
    });
    this.renderContent();
    this.notifyChange();
  }

  appendPoints(inputs: StrokeInputPoint[]): void {
    const liveStroke = this.state.liveStroke;

    if (!liveStroke || inputs.length === 0) {
      return;
    }

    const newPoints: RecordedPoint[] = [];

    for (const input of inputs) {
      const time = this.currentTime();
      const normalized = this.toRecordedPoint(input, time);
      const previous = liveStroke.points[liveStroke.points.length - 1];

      if (previous) {
        const distance = Math.hypot(
          (normalized.x - previous.x) * this.width,
          (normalized.y - previous.y) * this.height,
        );
        const elapsed = normalized.time - previous.time;

        if (distance < 0.35 && elapsed < 12) {
          continue;
        }
      }

      newPoints.push(normalized);
    }

    if (newPoints.length === 0) {
      return;
    }

    liveStroke.points.push(...newPoints);
    this.emit({
      type: "stroke_points",
      time: newPoints[newPoints.length - 1]?.time ?? this.latestEventTime,
      strokeId: liveStroke.id,
      points: newPoints.map(clonePoint),
      historyFrom: this.state.cursor,
      historyTo: this.state.cursor,
    });
    this.renderContent();
    this.notifyChange();
  }

  cancelStroke(): void {
    const liveStroke = this.state.liveStroke;

    if (!liveStroke) {
      return;
    }

    this.state.liveStroke = null;
    while (this.events.length > 0) {
      const last = this.events[this.events.length - 1];
      if (
        last &&
        (last.type === "stroke_start" || last.type === "stroke_points") &&
        last.strokeId === liveStroke.id
      ) {
        this.events.pop();
      } else {
        break;
      }
    }
    this.render();
    this.notifyChange();
  }

  endStroke(): void {
    const liveStroke = this.state.liveStroke;

    if (!liveStroke) {
      return;
    }

    const time = this.currentTime();
    const historyFrom = this.state.cursor;
    this.state.operations.splice(this.state.cursor);
    this.state.operations.push(liveStroke);
    this.state.cursor = this.state.operations.length;
    this.state.liveStroke = null;
    this.emit({
      type: "stroke_end",
      time,
      strokeId: liveStroke.id,
      historyFrom,
      historyTo: this.state.cursor,
    });
    this.render();
    this.notifyChange();
  }

  undo(): boolean {
    if (this.state.liveStroke) {
      this.endStroke();
    }

    if (this.state.cursor === 0) {
      return false;
    }

    const historyFrom = this.state.cursor;
    const historyTo = historyFrom - 1;
    const operationId = this.state.operations[historyTo]?.id ?? null;
    this.state.cursor = historyTo;
    this.emit({
      type: "undo",
      time: this.currentTime(),
      operationId,
      historyFrom,
      historyTo,
    });
    this.render();
    this.notifyChange();
    return true;
  }

  redo(): boolean {
    if (this.state.cursor >= this.state.operations.length) {
      return false;
    }

    const historyFrom = this.state.cursor;
    const historyTo = historyFrom + 1;
    const operationId = this.state.operations[historyTo - 1]?.id ?? null;
    this.state.cursor = historyTo;
    this.emit({
      type: "redo",
      time: this.currentTime(),
      operationId,
      historyFrom,
      historyTo,
    });
    this.render();
    this.notifyChange();
    return true;
  }

  clear(): void {
    if (this.state.liveStroke) {
      this.endStroke();
    }

    const historyFrom = this.state.cursor;
    const operationId = this.createId();
    this.state.operations.splice(this.state.cursor);
    this.state.operations.push({
      kind: "clear",
      id: operationId,
    });
    this.state.cursor = this.state.operations.length;
    this.emit({
      type: "clear",
      time: this.currentTime(),
      operationId,
      historyFrom,
      historyTo: this.state.cursor,
    });
    this.render();
    this.notifyChange();
  }

  reset(): void {
    this.state = createReplayState();
    this.events = [];
    this.sessionStartedAt = this.now();
    this.latestEventTime = 0;
    this.render();
    this.notifyChange();
  }

  restore(recording: Recording): void {
    this.state = projectRecordingState(recording);
    const restoredEvents = recording.events.map(cloneEvent);
    if (this.state.liveStroke) {
      const liveStroke = this.state.liveStroke;
      const historyFrom = this.state.cursor;
      this.state.operations.splice(this.state.cursor);
      this.state.operations.push(liveStroke);
      this.state.cursor = this.state.operations.length;
      this.state.liveStroke = null;
      restoredEvents.push({
        type: "stroke_end",
        time: recording.duration,
        strokeId: liveStroke.id,
        historyFrom,
        historyTo: this.state.cursor,
      });
    }
    this.events = restoredEvents;
    this.sessionStartedAt = this.now() - recording.duration;
    this.latestEventTime = recording.duration;
    this.render();
    this.notifyChange();
  }

  getRecording(options: { finalizeLive?: boolean } = {}): Recording {
    const finalizeLive = options.finalizeLive !== false;
    if (finalizeLive && this.state.liveStroke) {
      this.endStroke();
    }
    const liveStroke = this.state.liveStroke;
    const liveTime =
      liveStroke?.points.at(-1)?.time ?? liveStroke?.points[0]?.time ?? 0;

    return {
      version: RECORDING_VERSION,
      canvas: {
        width: this.width,
        height: this.height,
      },
      duration: Math.max(this.latestEventTime, liveTime),
      events: this.events.map(cloneEvent),
      snapshots: [],
    };
  }

  getReplayState(): ReplayState {
    return {
      operations: this.state.operations.map((operation) =>
        operation.kind === "stroke"
          ? {
              ...operation,
              points: operation.points.map(clonePoint),
            }
          : { ...operation },
      ),
      cursor: this.state.cursor,
      liveStroke: this.state.liveStroke
        ? {
            ...this.state.liveStroke,
            points: this.state.liveStroke.points.map(clonePoint),
          }
        : null,
    };
  }

  renderState(state: ReplayState): void {
    renderOperationsToContext(
      this.contentContext,
      state,
      this.width,
      this.height,
    );
    composeOnWhite(
      this.visibleContext,
      this.contentCanvas as CanvasImageSource,
      this.width,
      this.height,
    );
  }

  exportCanvas(): CanvasSurface {
    return this.canvas;
  }
}
