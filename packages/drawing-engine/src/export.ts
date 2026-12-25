export type ImageMimeType = "image/png" | "image/webp";

export interface ExportCanvas {
  toBlob(callback: BlobCallback, type?: string, quality?: number): void;
}

export const canvasToBlob = (
  canvas: ExportCanvas,
  type: ImageMimeType,
  quality?: number,
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Unable to export ${type}.`));
          return;
        }

        resolve(blob);
      },
      type,
      quality,
    );
  });

export const createThumbnailBlob = async (
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  maximumWidth = 480,
): Promise<Blob> => {
  if (typeof document === "undefined") {
    throw new Error("Thumbnail export requires a browser document.");
  }

  const scale = Math.min(1, maximumWidth / sourceWidth);
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, width, height);

  return canvasToBlob(canvas, "image/webp", 0.84);
};

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
};

export const blobToDataUrl = (blob: Blob): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(reader.error);
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(blob);
  });

export const dataUrlToBlob = (dataUrl: string): Blob => {
  const [metadata = "", encoded = ""] = dataUrl.split(",", 2);
  const mimeType = metadata.match(/^data:([^;]+)/u)?.[1] ?? "text/plain";
  const binary = atob(encoded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return new Blob([bytes], { type: mimeType });
};
