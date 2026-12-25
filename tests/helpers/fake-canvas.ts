import type {
  CanvasFactory,
  CanvasSurface,
} from "../../packages/drawing-engine/src";

export class FakeCanvas2DContext {
  commands: Array<[string, ...unknown[]]> = [];
  fillStyle = "#000000";
  strokeStyle = "#000000";
  globalCompositeOperation = "source-over";
  lineWidth = 1;
  lineCap = "butt";
  lineJoin = "miter";
  font = "10px sans-serif";
  textAlign = "left";
  textBaseline = "alphabetic";

  save(): void {
    this.commands.push(["save"]);
  }

  restore(): void {
    this.commands.push(["restore"]);
  }

  setTransform(
    a: number,
    b: number,
    c: number,
    d: number,
    e: number,
    f: number,
  ): void {
    this.commands.push(["setTransform", a, b, c, d, e, f]);
  }

  clearRect(x: number, y: number, width: number, height: number): void {
    this.commands.push(["clearRect", x, y, width, height]);
  }

  fillRect(x: number, y: number, width: number, height: number): void {
    this.commands.push(["fillRect", x, y, width, height]);
  }

  drawImage(source: CanvasImageSource, ...coordinates: number[]): void {
    this.commands.push([
      "drawImage",
      (source as { id?: string }).id ?? "canvas",
      ...coordinates,
    ]);
  }

  beginPath(): void {
    this.commands.push(["beginPath"]);
  }

  moveTo(x: number, y: number): void {
    this.commands.push(["moveTo", x, y]);
  }

  lineTo(x: number, y: number): void {
    this.commands.push(["lineTo", x, y]);
  }

  quadraticCurveTo(
    controlX: number,
    controlY: number,
    x: number,
    y: number,
  ): void {
    this.commands.push(["quadraticCurveTo", controlX, controlY, x, y]);
  }

  stroke(): void {
    this.commands.push(["stroke"]);
  }

  fill(): void {
    this.commands.push(["fill"]);
  }

  arcTo(x1: number, y1: number, x2: number, y2: number, radius: number): void {
    this.commands.push(["arcTo", x1, y1, x2, y2, radius]);
  }

  closePath(): void {
    this.commands.push(["closePath"]);
  }

  clip(): void {
    this.commands.push(["clip"]);
  }

  scale(x: number, y: number): void {
    this.commands.push(["scale", x, y]);
  }

  fillText(text: string, x: number, y: number): void {
    this.commands.push(["fillText", text, x, y]);
  }

  measureText(text: string): TextMetrics {
    return { width: text.length * 10 } as TextMetrics;
  }
}

export class FakeCanvas implements CanvasSurface {
  width: number;
  height: number;
  readonly id: string;
  readonly context = new FakeCanvas2DContext();
  readonly imageSources: CanvasImageSource[] = [];

  constructor(
    width: number,
    height: number,
    id = "canvas",
    sources: CanvasImageSource[] = [],
  ) {
    this.width = width;
    this.height = height;
    this.id = id;
    this.imageSources = sources;
  }

  getContext(contextId: "2d"): CanvasRenderingContext2D | null {
    return contextId === "2d"
      ? (this.context as unknown as CanvasRenderingContext2D)
      : null;
  }

  async convertToBlob(options?: ImageEncodeOptions): Promise<Blob> {
    return new Blob([new Uint8Array([137, 80, 78, 71])], {
      type: options?.type ?? "image/png",
    });
  }
}

export interface FakeCanvasFactoryResult {
  factory: CanvasFactory;
  canvases: FakeCanvas[];
}

export const createFakeCanvasFactory = (): FakeCanvasFactoryResult => {
  const canvases: FakeCanvas[] = [];
  return {
    canvases,
    factory(width, height) {
      const canvas = new FakeCanvas(
        width,
        height,
        `internal-${canvases.length + 1}`,
        canvases as unknown as CanvasImageSource[],
      );
      canvases.push(canvas);
      return canvas;
    },
  };
};
