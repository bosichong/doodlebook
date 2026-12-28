import { describe, expect, it } from "vitest";
import {
  DrawingEngine,
  DEFAULT_PEN_COLOR,
} from "../../packages/drawing-engine/src";
import {
  validateRecording,
  type Recording,
} from "../../packages/data-model/src";
import {
  MAX_REPLAY_EVENT_GAP_MS,
  REPLAY_FINAL_HOLD_MS,
  ReplayEngine,
  buildRecordingSnapshots,
  normalizeRecordingTimeline,
  type FrameScheduler,
} from "../../packages/replay-engine/src";
import { createRecording } from "../helpers/worker-env";
import { createFakeCanvasFactory, FakeCanvas } from "../helpers/fake-canvas";

const manualScheduler = (): FrameScheduler => ({
  request: () => 1,
  cancel: () => {},
  now: () => 0,
});

describe("ReplayEngine", () => {
  it("starts at the first event and drops pauses from the playback timeline", () => {
    const recording: Recording = {
      version: 1,
      canvas: { width: 640, height: 480 },
      duration: 25_000,
      events: [
        {
          type: "stroke_start",
          time: 5_000,
          strokeId: "first",
          tool: "pen",
          color: "#000000",
          size: 3,
          point: { x: 0.1, y: 0.2, time: 5_000, pressure: 0.5 },
          historyFrom: 0,
          historyTo: 0,
        },
        {
          type: "stroke_points",
          time: 5_020,
          strokeId: "first",
          points: [{ x: 0.3, y: 0.4, time: 5_020, pressure: 0.7 }],
          historyFrom: 0,
          historyTo: 0,
        },
        {
          type: "stroke_end",
          time: 5_040,
          strokeId: "first",
          historyFrom: 0,
          historyTo: 1,
        },
        {
          type: "stroke_start",
          time: 12_040,
          strokeId: "second",
          tool: "pen",
          color: "#000000",
          size: 3,
          point: { x: 0.2, y: 0.3, time: 12_040, pressure: 0.5 },
          historyFrom: 1,
          historyTo: 1,
        },
        {
          type: "stroke_points",
          time: 12_070,
          strokeId: "second",
          points: [{ x: 0.5, y: 0.6, time: 12_070, pressure: 0.7 }],
          historyFrom: 1,
          historyTo: 1,
        },
        {
          type: "stroke_points",
          time: 19_070,
          strokeId: "second",
          points: [{ x: 0.8, y: 0.7, time: 19_070, pressure: 0.7 }],
          historyFrom: 1,
          historyTo: 1,
        },
        {
          type: "stroke_end",
          time: 19_080,
          strokeId: "second",
          historyFrom: 1,
          historyTo: 2,
        },
      ],
      snapshots: [{ eventIndex: 3, time: 5_040, historyCursor: 1 }],
    };

    const normalized = normalizeRecordingTimeline(recording);

    expect(normalized.events.map((event) => event.time)).toEqual([
      0, 20, 40, 90, 120, 170, 180,
    ]);
    expect(normalized.duration).toBe(180);
    expect(normalized.events[0]).toMatchObject({
      type: "stroke_start",
      point: { time: 0 },
    });
    expect(normalized.events[5]).toMatchObject({
      type: "stroke_points",
      points: [{ time: 170 }],
    });
    expect(normalized.snapshots[0]?.time).toBe(40);
    expect(validateRecording(normalized).valid).toBe(true);

    expect(recording.events[0]?.time).toBe(5_000);
    expect(recording.snapshots[0]?.time).toBe(5_040);
    expect(MAX_REPLAY_EVENT_GAP_MS).toBe(50);
  });

  it("counts the final-artwork preview in playback progress", async () => {
    const recording = createRecording(10);
    const replayCanvas = new FakeCanvas(640, 480, "replay");
    const replayFactory = createFakeCanvasFactory();
    const replay = new ReplayEngine({
      canvas: replayCanvas,
      canvasFactory: replayFactory.factory,
      scheduler: manualScheduler(),
    });
    await replay.load(recording);
    expect(replay.state).toMatchObject({
      currentTime: 0,
      duration: REPLAY_FINAL_HOLD_MS + 175,
      ended: false,
    });
    replay.setSpeed(8);
    const content = replayFactory.canvases.at(-1);
    if (!content) {
      throw new Error("Replay content canvas was not created.");
    }
    content.context.commands.length = 0;
    replay.play();
    replay.advance(999);
    expect(replay.state.currentTime).toBe(999);
    const previewCommands = JSON.stringify(content.context.commands);
    content.context.commands.length = 0;
    replay.advance(1_000);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS - 1);
    expect(JSON.stringify(content.context.commands)).toBe(previewCommands);
    content.context.commands.length = 0;
    replay.advance(1);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS);
    expect(JSON.stringify(content.context.commands)).not.toBe(previewCommands);
    replay.advance(5);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS + 40);

    replay.pause();
    content.context.commands.length = 0;
    replay.seek(replay.state.duration);
    expect(JSON.stringify(content.context.commands)).toBe(previewCommands);
  });

  it("renders the same final draw commands as the painting engine", async () => {
    const paintingCanvas = new FakeCanvas(800, 600, "paint");
    const paintingFactory = createFakeCanvasFactory();
    let now = 0;
    let id = 0;
    const painting = new DrawingEngine({
      canvas: paintingCanvas,
      canvasFactory: paintingFactory.factory,
      now: () => now,
      createId: () => `stroke-${++id}`,
    });

    now = 10;
    painting.beginStroke(
      { x: 0.1, y: 0.2, pressure: 0.5 },
      { tool: "pen", color: DEFAULT_PEN_COLOR, size: 3 },
    );
    now = 20;
    painting.appendPoints([
      { x: 0.4, y: 0.3, pressure: 0.5 },
      { x: 0.8, y: 0.7, pressure: 0.5 },
    ]);
    now = 30;
    painting.endStroke();
    now = 40;
    painting.beginStroke(
      { x: 0.45, y: 0.4, pressure: 0.5 },
      { tool: "eraser", color: DEFAULT_PEN_COLOR, size: 20 },
    );
    now = 50;
    painting.appendPoints([{ x: 0.7, y: 0.6, pressure: 0.5 }]);
    now = 60;
    painting.endStroke();
    painting.undo();
    const recording = painting.getRecording();
    const lastRenderCommand = (
      commands: Array<[string, ...unknown[]]>,
    ): Array<[string, ...unknown[]]> => {
      let transformIndex = -1;
      for (const [index, command] of commands.entries()) {
        if (command[0] === "setTransform") {
          transformIndex = index;
        }
      }
      return transformIndex > 0 ? commands.slice(transformIndex - 1) : commands;
    };
    const expectedCommands = lastRenderCommand(
      paintingFactory.canvases[0]?.context.commands ?? [],
    );

    const replayCanvas = new FakeCanvas(800, 600, "replay");
    const replayFactory = createFakeCanvasFactory();
    const replay = new ReplayEngine({
      canvas: replayCanvas,
      canvasFactory: replayFactory.factory,
      scheduler: manualScheduler(),
    });
    await replay.load(recording);
    replay.seek(replay.state.duration);

    const actualCommands = lastRenderCommand(
      replayFactory.canvases.at(-1)?.context.commands ?? [],
    );
    expect(actualCommands).toEqual(expectedCommands);
    expect(replay.state.ended).toBe(true);
  });

  it("supports pause, resume, seek, restart, and playback speed", async () => {
    const replay = new ReplayEngine({
      canvas: new FakeCanvas(800, 600, "replay"),
      canvasFactory: createFakeCanvasFactory().factory,
      scheduler: manualScheduler(),
    });
    const updates: number[] = [];
    await replay.load(createRecording(2));
    expect(replay.state.duration).toBe(REPLAY_FINAL_HOLD_MS + 31);
    expect(replay.state.speed).toBe(2);
    replay.setSpeed(2);
    replay.play();
    replay.advance(REPLAY_FINAL_HOLD_MS - 1);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS - 1);
    replay.advance(1);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS);
    replay.advance(10);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS + 20);
    replay.pause();
    expect(replay.state.playing).toBe(false);
    replay.play();
    replay.advance(5);
    expect(replay.state.currentTime).toBe(REPLAY_FINAL_HOLD_MS + 30);
    replay.pause();
    replay.seek(10);
    expect(replay.state.currentTime).toBe(10);
    replay.restart();
    expect(replay.state.currentTime).toBe(0);
    expect(replay.state.ended).toBe(false);
    updates.push(replay.state.currentTime);
    expect(updates).toEqual([0]);
  });

  it("creates a periodic PNG snapshot every 50 completed history operations", async () => {
    const recording = createRecording(51);
    const { recording: withSnapshots, snapshots } =
      await buildRecordingSnapshots(recording, {
        canvasFactory: createFakeCanvasFactory().factory,
        interval: 50,
      });
    expect(snapshots).toHaveLength(1);
    expect(withSnapshots.snapshots).toHaveLength(1);
    expect(withSnapshots.snapshots[0]).toMatchObject({
      eventIndex: 150,
      historyCursor: 50,
      imageKey: "snapshot-001.png",
    });
    expect(snapshots[0]?.blob.type).toBe("image/png");
  });
});
