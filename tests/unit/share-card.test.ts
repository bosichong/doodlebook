import { describe, expect, it } from "vitest";
import { renderShareCard, wrapText } from "../../packages/share-card/src";
import { FakeCanvas, FakeCanvas2DContext } from "../helpers/fake-canvas";

describe("share card text layout", () => {
  it("wraps Chinese text without overflowing the requested width", () => {
    const context = new FakeCanvas2DContext();
    const result = wrapText(
      context as unknown as CanvasRenderingContext2D,
      "留下一段很长很长的中文记忆",
      50,
      2,
    );
    expect(result.lines.length).toBeLessThanOrEqual(2);
    expect(result.lines.every((line) => line.length * 10 <= 50)).toBe(true);
    expect(result.truncated).toBe(true);
  });

  it("keeps short text unchanged", () => {
    const context = new FakeCanvas2DContext();
    const result = wrapText(
      context as unknown as CanvasRenderingContext2D,
      "short",
      200,
      2,
    );
    expect(result).toEqual({
      lines: ["short"],
      truncated: false,
    });
  });

  it("renders an independent 1200 × 630 canvas with Chinese metadata", () => {
    const canvas = new FakeCanvas(1200, 630, "card");
    const rendered = renderShareCard(
      {
        image: new FakeCanvas(
          800,
          600,
          "artwork",
        ) as unknown as CanvasImageSource,
        title: "中文标题",
        description: "一段不会溢出的中文简介",
        nickname: "作者",
        projectUrl: "https://draw.suiyan.cc",
      },
      {
        createCanvas: () => canvas as unknown as HTMLCanvasElement,
      },
    );
    expect(rendered.width).toBe(1200);
    expect(rendered.height).toBe(630);
    expect(
      canvas.context.commands.some(
        (command) => command[0] === "fillText" && command[1] === "中文标题",
      ),
    ).toBe(true);
    expect(
      canvas.context.commands.some((command) => command[0] === "drawImage"),
    ).toBe(true);
  });
});
