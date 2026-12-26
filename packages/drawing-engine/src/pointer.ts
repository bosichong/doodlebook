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

const pressureFor = (event: PointerEvent): number => {
  // Only a stylus reports meaningful pressure; fingers/mice keep a steady width.
  if (event.pointerType === "pen" && event.pressure > 0) {
    return Math.min(1, Math.max(0, event.pressure));
  }
  return 0.5;
};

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
  private activePointerType: string | null = null;
  private lastPenActivityAt = 0;

  constructor(options: PointerControllerOptions) {
    this.canvas = options.canvas;
    this.engine = options.engine;
    this.getTool = options.getTool;
    this.canvas.addEventListener("pointerdown", this.handlePointerDown);
    this.canvas.addEventListener("pointermove", this.handlePointerMove);
    this.canvas.addEventListener("pointerup", this.handlePointerEnd);
    this.canvas.addEventListener("pointercancel", this.handlePointerEnd);
    this.canvas.addEventListener("lostpointercapture", this.handleLostCapture);
    this.canvas.addEventListener("contextmenu", this.handleContextMenu);
    // iOS Safari 对 touch-action: none 不可靠，长按/拖动会被系统手势抢走并弹菜单，
    // 必须在原生 touch 事件上 preventDefault（pointer 事件前就拦住），所以监听要 passive: false。
    this.canvas.addEventListener("touchstart", this.handleTouchStart, {
      passive: false,
    });
    this.canvas.addEventListener("touchmove", this.handleTouchMove, {
      passive: false,
    });
  }

  private pointFor = (event: PointerEvent): StrokeInputPoint =>
    eventToNormalizedPoint(
      this.canvas,
      event.clientX,
      event.clientY,
      pressureFor(event),
    );

  private stopActiveStroke(cancel = false): void {
    const pointerId = this.activePointerId;
    this.activePointerId = null;
    this.activePointerType = null;
    if (cancel) {
      this.engine.cancelStroke();
    } else {
      this.engine.endStroke();
    }
    if (pointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture(pointerId)) {
          this.canvas.releasePointerCapture(pointerId);
        }
      } catch {
        // Ignore release failures after pointer cancellation.
      }
    }
  }

  private handlePointerDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) {
      return;
    }

    if (event.pointerType === "pen") {
      this.lastPenActivityAt = Date.now();
      // Palm/finger already touching: drop that stray stroke, the stylus wins.
      if (this.activePointerId !== null && this.activePointerType !== "pen") {
        this.stopActiveStroke(true);
      }
    }

    if (this.activePointerId !== null) {
      return;
    }

    // Palm rejection: ignore finger touches right after stylus activity.
    if (
      event.pointerType === "touch" &&
      Date.now() - this.lastPenActivityAt < 500
    ) {
      return;
    }

    event.preventDefault();
    this.activePointerId = event.pointerId;
    this.activePointerType = event.pointerType;

    try {
      this.canvas.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture can fail for synthetic pointer events.
    }

    this.engine.beginStroke(this.pointFor(event), this.getTool());
  };

  private handlePointerMove = (event: PointerEvent): void => {
    if (event.pointerType === "pen") {
      // Hovering pen also counts as stylus activity for palm rejection.
      this.lastPenActivityAt = Date.now();
    }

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
      pointerEvents.map((pointerEvent) => this.pointFor(pointerEvent)),
    );
  };

  private handlePointerEnd = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId) {
      return;
    }

    event.preventDefault();
    this.stopActiveStroke();
  };

  private handleLostCapture = (event: PointerEvent): void => {
    if (this.activePointerId !== event.pointerId) {
      return;
    }

    this.activePointerId = null;
    this.activePointerType = null;
    this.engine.endStroke();
  };

  private handleContextMenu = (event: Event): void => {
    event.preventDefault();
  };

  private handleTouchStart = (event: TouchEvent): void => {
    event.preventDefault();
  };

  private handleTouchMove = (event: TouchEvent): void => {
    event.preventDefault();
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
    this.canvas.removeEventListener("contextmenu", this.handleContextMenu);
    this.canvas.removeEventListener("touchstart", this.handleTouchStart);
    this.canvas.removeEventListener("touchmove", this.handleTouchMove);
  }
}
