import { describe, expect, it } from "vitest";
import {
  projectRecordingState,
  validateRecording,
} from "../../packages/data-model/src";
import {
  BASE_PEN_COLORS,
  COLOR_PALETTE_COLORS,
  DrawingEngine,
  DEFAULT_ERASER_SIZE,
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_SIZE,
  renderStrokeToContext,
} from "../../packages/drawing-engine/src";
import { createFakeCanvasFactory, FakeCanvas } from "../helpers/fake-canvas";

describe("DrawingEngine history and recording", () => {
  it("keeps black and white available and exposes a 56-color grid palette", () => {
    expect(BASE_PEN_COLORS).toEqual(["#000000", "#ffffff"]);
    expect(DEFAULT_PEN_COLOR).toBe("#000000");
    expect(COLOR_PALETTE_COLORS).toHaveLength(56);
    expect(new Set(COLOR_PALETTE_COLORS).size).toBe(56);
    expect(COLOR_PALETTE_COLORS).not.toContain(BASE_PEN_COLORS[0]);
    expect(COLOR_PALETTE_COLORS).not.toContain(BASE_PEN_COLORS[1]);
  });

  it("records brush, eraser, undo, redo, and clear with consistent replay state", () => {
    const visible = new FakeCanvas(800, 600, "visible");
    const { factory } = createFakeCanvasFactory();
    let now = 0;
    let id = 0;
    const engine = new DrawingEngine({
      canvas: visible,
      canvasFactory: factory,
      now: () => now,
      createId: () => `op-${++id}`,
    });

    now = 10;
    engine.beginStroke(
      { x: 0.1, y: 0.1, pressure: 0.5 },
      {
        tool: "pen",
        color: DEFAULT_PEN_COLOR,
        size: DEFAULT_PEN_SIZE,
      },
    );
    now = 20;
    engine.appendPoints([
      { x: 0.25, y: 0.22, pressure: 0.6 },
      { x: 0.5, y: 0.4, pressure: 0.8 },
    ]);
    now = 30;
    engine.endStroke();

    now = 40;
    engine.beginStroke(
      { x: 0.2, y: 0.7, pressure: 0.5 },
      {
        tool: "eraser",
        color: DEFAULT_PEN_COLOR,
        size: DEFAULT_ERASER_SIZE,
      },
    );
    now = 50;
    engine.appendPoints([{ x: 0.6, y: 0.3, pressure: 0.5 }]);
    now = 60;
    engine.endStroke();

    now = 70;
    expect(engine.undo()).toBe(true);
    expect(engine.canRedo).toBe(true);

    now = 80;
    engine.beginStroke(
      { x: 0.7, y: 0.2, pressure: 0.4 },
      {
        tool: "pen",
        color: "#e4572e",
        size: 8,
      },
    );
    now = 90;
    engine.appendPoints([{ x: 0.8, y: 0.6, pressure: 0.4 }]);
    now = 100;
    engine.endStroke();

    now = 110;
    engine.undo();
    now = 120;
    engine.redo();
    now = 130;
    engine.clear();
    now = 140;
    engine.undo();

    const recording = engine.getRecording();
    expect(recording.events.map((event) => event.type)).toEqual(
      expect.arrayContaining([
        "stroke_start",
        "stroke_points",
        "stroke_end",
        "undo",
        "redo",
        "clear",
      ]),
    );
    expect(validateRecording(recording).valid).toBe(true);

    const projected = projectRecordingState(recording);
    const actual = engine.getReplayState();
    expect(projected).toEqual(actual);
    expect(actual.cursor).toBe(2);
    expect(actual.operations).toHaveLength(3);
    expect(actual.operations[1]).toMatchObject({
      kind: "stroke",
      tool: "pen",
      color: "#e4572e",
      size: 8,
    });
  });

  it("cancels a live stroke without leaving events behind", () => {
    const visible = new FakeCanvas(800, 600, "visible");
    const { factory } = createFakeCanvasFactory();
    let now = 0;
    const engine = new DrawingEngine({
      canvas: visible,
      canvasFactory: factory,
      now: () => now,
      createId: () => "live",
    });
    now = 10;
    engine.beginStroke(
      { x: 0.1, y: 0.1, pressure: 0.5 },
      { tool: "pen", color: DEFAULT_PEN_COLOR, size: 3 },
    );
    now = 20;
    engine.appendPoints([{ x: 0.2, y: 0.2, pressure: 0.5 }]);
    engine.cancelStroke();
    expect(engine.isDrawing).toBe(false);
    expect(engine.getReplayState().cursor).toBe(0);
    expect(engine.getRecording().events).toHaveLength(0);
  });

  it("varies stroke width only when stylus pressure changes", () => {
    const uniform = new FakeCanvas(800, 600, "uniform");
    renderStrokeToContext(
      uniform.getContext("2d") as CanvasRenderingContext2D,
      {
        kind: "stroke",
        id: "s1",
        tool: "pen",
        color: "#000000",
        size: 4,
        points: [
          { x: 0.1, y: 0.1, time: 0, pressure: 0.5 },
          { x: 0.2, y: 0.2, time: 5, pressure: 0.5 },
          { x: 0.3, y: 0.3, time: 10, pressure: 0.5 },
        ],
      },
      800,
      600,
    );
    expect(
      uniform.context.commands.filter(([name]) => name === "stroke"),
    ).toHaveLength(1);

    const pressure = new FakeCanvas(800, 600, "pressure");
    renderStrokeToContext(
      pressure.getContext("2d") as CanvasRenderingContext2D,
      {
        kind: "stroke",
        id: "s2",
        tool: "pen",
        color: "#000000",
        size: 4,
        points: [
          { x: 0.1, y: 0.1, time: 0, pressure: 0.2 },
          { x: 0.2, y: 0.2, time: 5, pressure: 0.6 },
          { x: 0.3, y: 0.3, time: 10, pressure: 0.9 },
        ],
      },
      800,
      600,
    );
    expect(
      pressure.context.commands.filter(([name]) => name === "stroke").length,
    ).toBeGreaterThan(1);
  });

  it("closes an unfinished live stroke when a draft is restored", () => {
    const visible = new FakeCanvas(800, 600, "visible");
    const { factory } = createFakeCanvasFactory();
    let now = 0;
    const engine = new DrawingEngine({
      canvas: visible,
      canvasFactory: factory,
      now: () => now,
      createId: () => "live-stroke",
    });
    engine.beginStroke(
      { x: 0.2, y: 0.2, pressure: 0.5 },
      { tool: "pen", color: DEFAULT_PEN_COLOR, size: 3 },
    );
    now = 25;
    engine.appendPoints([{ x: 0.5, y: 0.5, pressure: 0.5 }]);
    const draftRecording = engine.getRecording({ finalizeLive: false });
    expect(draftRecording.events.at(-1)?.type).toBe("stroke_points");

    const restoredCanvas = new FakeCanvas(800, 600, "restored");
    const restored = new DrawingEngine({
      canvas: restoredCanvas,
      canvasFactory: createFakeCanvasFactory().factory,
      now: () => 100,
    });
    restored.restore(draftRecording);
    expect(restored.getReplayState().cursor).toBe(1);
    const finalized = restored.getRecording();
    expect(finalized.events.at(-1)?.type).toBe("stroke_end");
    expect(projectRecordingState(finalized).cursor).toBe(1);
  });
});
