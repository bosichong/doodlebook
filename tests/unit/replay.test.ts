import { describe, expect, it } from "vitest";
import {
  DrawingEngine,
  DEFAULT_PEN_COLOR,
} from "../../packages/drawing-engine/src";
import {
  ReplayEngine,
  buildRecordingSnapshots,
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
    replay.seek(recording.duration);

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
    expect(replay.state.speed).toBe(2);
    replay.setSpeed(2);
    replay.play();
    replay.advance(10);
    expect(replay.state.currentTime).toBe(20);
    replay.pause();
    expect(replay.state.playing).toBe(false);
    replay.play();
    replay.advance(5);
    expect(replay.state.currentTime).toBe(30);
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
