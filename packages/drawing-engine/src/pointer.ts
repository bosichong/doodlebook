import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type DrawingTool,
} from "@doodlebook/data-model";
import type { DrawingEngine, StrokeInputPoint } from "./engine";

export interface PointerControllerOptions {
  canvas: HTMLCanvasElement;
  engine: DrawingEngine;
  getTool: () => {
    tool: DrawingTool;
    color: string;
    size: number;
  };
}

export const eventToNormalizedPoint = (
  canvas: HTMLCanvasElement,
  clientX: number,
  clientY: number,
  pressure = 0.5,
): StrokeInputPoint => {
  const bounds = canvas.getBoundingClientRect();
  const width = bounds.width || CANVAS_WIDTH;
  const height = bounds.height || CANVAS_HEIGHT;

  return {
    x: (clientX - bounds.left) / width,
    y: (clientY - bounds.top) / height,
    pressure,
  };
};

export class CanvasPointerController {
  private readonly canvas: HTMLCanvasElement;
  private readonly engine: DrawingEngine;
  private readonly getTool: PointerControllerOptions["getTool"];
  private activePointerId: number | null = null;

  constructor(options: PointerControllerOptions) {
    this.canvas = options.canvas;
    this.engine = options.engine;
    this.getTool = options.getTool;
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerEnd);
    this.canvas.addEventListener("pointercancel", this.handlePointerEnd);
    this.canvas.addEventListener("lostpointercapture", this.handleLostCapture);
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (
      this.activePointerId !== null ||
      (event.pointerType === "mouse" && event.button !== 0)
    ) {
      return;
    }

    event.preventDefault();
    this.activePointerId = event.pointerId;

    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic pointer events.
    }

    this.engine.beginStroke(
      eventToNormalizedPoint(
        this.canvas,
        event.clientX,
        event.clientY,
        event.pressure || 0.5,
      ),
      this.getTool(),
    );
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    const coalescedEvents =
      typeof event.getCoalescedEvents === "function"
        ? event.getCoalescedEvents()
        : [];
    const pointerEvents =
      coalescedEvents.length > 0 ? coalescedEvents : [event];

    this.engine.appendPoints(
      pointerEvents.map((pointerEvent) =>
        eventToNormalizedPoint(
          this.canvas,
          pointerEvent.clientX,
          pointerEvent.clientY,
          pointerEvent.pressure || 0.5,
        ),
      ),
    );
  };

  private handlePointerEnd = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    this.activePointerId = null;
    this.engine.endStroke();

    try {
      if (this.canvas.hasPointerCapture(event.pointerId)) {
        this.canvas.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release failures after pointer cancellation.
    }
  };

  private handleLostCapture = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId) {
      return;
    }

    this.activePointerId = null;
    this.engine.endStroke();
  };

  destroy(): void {
    this.canvas.removeEventListener("pointerdown", this.handlePointerDown);
    this.canvas.removeEventListener("pointermove", this.handlePointerMove);
    this.canvas.removeEventListener("pointerup", this.handlePointerEnd);
    this.canvas.removeEventListener("pointercancel", this.handlePointerEnd);
    this.canvas.removeEventListener(
      "lostpointercapture",
      this.handleLostCapture,
    );
  }
}
