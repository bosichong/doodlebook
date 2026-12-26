import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type DrawingOperation,
  type ReplayState,
  type StrokeOperation,
} from "@doodlebook/data-model";

export interface CanvasSurface {
  width: number;
  height: number;
  getContext(contextId: "2d"): CanvasRenderingContext2D | null;
}

export type CanvasFactory = (width: number, height: number) => CanvasSurface;

export const createBrowserCanvasFactory =
  (): CanvasFactory => (width, height) => {
    if (typeof OffscreenCanvas !== "undefined") {
      return new OffscreenCanvas(width, height) as unknown as CanvasSurface;
    }

    if (typeof document !== "undefined") {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      return canvas;
    }

    throw new Error("No canvas implementation is available in this runtime.");
  };

const clamp = (value: number, minimum: number, maximum: number): number =>
  Math.min(maximum, Math.max(minimum, value));

export const getContext2D = (
  canvas: CanvasSurface,
): CanvasRenderingContext2D => {
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  return context;
};

const pressureScale = (pressure: number): number => 0.5 + clamp(pressure, 0, 1);

const tracePressureStroke = (
  context: CanvasRenderingContext2D,
  stroke: StrokeOperation,
  points: Array<{ x: number; y: number; pressure: number }>,
): void => {
  const first = points[0];
  if (!first) {
    return;
  }
  if (points.length === 1) {
    context.lineWidth = stroke.size * pressureScale(first.pressure);
    context.beginPath();
    context.moveTo(first.x, first.y);
    context.lineTo(first.x + 0.01, first.y + 0.01);
    context.stroke();
    return;
  }

  // Stylus pressure changes width smoothly along the stroke: one quadratic
  // segment per input point between the neighbouring midpoints.
  let start = { x: first.x, y: first.y };
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    if (!current) {
      continue;
    }
    const next = points[index + 1];
    const end = next
      ? { x: (current.x + next.x) / 2, y: (current.y + next.y) / 2 }
      : { x: current.x, y: current.y };
    context.lineWidth = stroke.size * pressureScale(current.pressure);
    context.beginPath();
    context.moveTo(start.x, start.y);
    if (index === 0) {
      context.lineTo(end.x, end.y);
    } else {
      context.quadraticCurveTo(current.x, current.y, end.x, end.y);
    }
    context.stroke();
    start = end;
  }
};

const traceSmoothStroke = (
  context: CanvasRenderingContext2D,
  stroke: StrokeOperation,
  width: number,
  height: number,
): void => {
  const points = stroke.points.map((point) => ({
    x: clamp(point.x, 0, 1) * width,
    y: clamp(point.y, 0, 1) * height,
    pressure: point.pressure,
  }));
  const first = points[0];

  if (!first) {
    return;
  }

  if (points.some((point) => Math.abs(point.pressure - 0.5) > 0.02)) {
    tracePressureStroke(context, stroke, points);
    return;
  }

  context.beginPath();
  context.moveTo(first.x, first.y);

  if (points.length === 1) {
    context.lineTo(first.x + 0.01, first.y + 0.01);
    context.stroke();
    return;
  }

  if (points.length === 2) {
    const second = points[1];
    if (second) {
      context.lineTo(second.x, second.y);
    }
    context.stroke();
    return;
  }

  for (let index = 1; index < points.length - 1; index += 1) {
    const current = points[index];
    const next = points[index + 1];

    if (!current || !next) {
      continue;
    }

    const midpointX = (current.x + next.x) / 2;
    const midpointY = (current.y + next.y) / 2;
    context.quadraticCurveTo(current.x, current.y, midpointX, midpointY);
  }

  const penultimate = points[points.length - 2];
  const last = points[points.length - 1];

  if (penultimate && last) {
    context.quadraticCurveTo(penultimate.x, penultimate.y, last.x, last.y);
  }

  context.stroke();
};

export const renderStrokeToContext = (
  context: CanvasRenderingContext2D,
  stroke: StrokeOperation,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
): void => {
  context.save();
  context.globalCompositeOperation =
    stroke.tool === "eraser" ? "destination-out" : "source-over";
  context.strokeStyle = stroke.color;
  context.fillStyle = stroke.color;
  context.lineWidth = stroke.size;
  context.lineCap = "round";
  context.lineJoin = "round";
  traceSmoothStroke(context, stroke, width, height);
  context.restore();
};

export const applyOperationToContext = (
  context: CanvasRenderingContext2D,
  operation: DrawingOperation,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
): void => {
  if (operation.kind === "clear") {
    context.clearRect(0, 0, width, height);
    return;
  }

  renderStrokeToContext(context, operation, width, height);
};

export const renderOperationsToContext = (
  context: CanvasRenderingContext2D,
  state: ReplayState,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
): void => {
  context.save();
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.globalCompositeOperation = "source-over";
  context.clearRect(0, 0, width, height);

  for (const operation of state.operations.slice(0, state.cursor)) {
    applyOperationToContext(context, operation, width, height);
  }

  if (state.liveStroke) {
    renderStrokeToContext(context, state.liveStroke, width, height);
  }

  context.restore();
};

export const composeOnWhite = (
  targetContext: CanvasRenderingContext2D,
  content: CanvasImageSource,
  width = CANVAS_WIDTH,
  height = CANVAS_HEIGHT,
): void => {
  targetContext.save();
  targetContext.setTransform(1, 0, 0, 1, 0, 0);
  targetContext.globalCompositeOperation = "source-over";
  targetContext.fillStyle = "#ffffff";
  targetContext.fillRect(0, 0, width, height);
  targetContext.drawImage(content, 0, 0, width, height);
  targetContext.restore();
};
