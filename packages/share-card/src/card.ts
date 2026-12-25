import { PROJECT_NAME, characterLength } from "@doodlebook/shared";
import { wrapText } from "./text";

export const SHARE_CARD_WIDTH = 1200;
export const SHARE_CARD_HEIGHT = 630;

export interface ShareCardData {
  title: string;
  description: string;
  nickname: string;
  projectUrl: string;
  image: CanvasImageSource;
  tagline?: string;
  byLabel?: string;
  untitledLabel?: string;
}

export interface ShareCardOptions {
  projectName?: string;
  width?: number;
  height?: number;
  createCanvas?: (width: number, height: number) => HTMLCanvasElement;
}

const PAPER = "#f7f5f0";
const SURFACE = "#fffdf9";
const INK = "#171717";
const MUTED = "#68655f";
const LINE = "#d9d5cc";
const ACCENT = "#e4572e";
const FONT_STACK =
  'Inter, "PingFang SC", "Microsoft YaHei", ui-sans-serif, system-ui, sans-serif';

const addRoundedRect = (
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void => {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
};

const drawContainedImage = (
  context: CanvasRenderingContext2D,
  image: CanvasImageSource,
  x: number,
  y: number,
  width: number,
  height: number,
): void => {
  const dimensions = image as CanvasImageSource & {
    width?: number;
    height?: number;
    naturalWidth?: number;
    naturalHeight?: number;
    videoWidth?: number;
    videoHeight?: number;
  };
  const sourceWidth =
    dimensions.naturalWidth || dimensions.videoWidth || dimensions.width || 4;
  const sourceHeight =
    dimensions.naturalHeight ||
    dimensions.videoHeight ||
    dimensions.height ||
    3;
  const scale = Math.min(width / sourceWidth, height / sourceHeight);
  const targetWidth = sourceWidth * scale;
  const targetHeight = sourceHeight * scale;
  const targetX = x + (width - targetWidth) / 2;
  const targetY = y + (height - targetHeight) / 2;
  context.drawImage(image, targetX, targetY, targetWidth, targetHeight);
};

const drawTrackedText = (
  context: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  tracking: number,
): void => {
  let cursor = x;

  for (const character of Array.from(text)) {
    context.fillText(character, cursor, y);
    cursor += context.measureText(character).width + tracking;
  }
};

export const renderShareCard = (
  data: ShareCardData,
  options: ShareCardOptions = {},
): HTMLCanvasElement => {
  const width = options.width ?? SHARE_CARD_WIDTH;
  const height = options.height ?? SHARE_CARD_HEIGHT;
  const createCanvas =
    options.createCanvas ??
    ((canvasWidth: number, canvasHeight: number) => {
      if (typeof document === "undefined") {
        throw new Error("Share card rendering requires a browser document.");
      }

      const canvas = document.createElement("canvas");
      canvas.width = canvasWidth;
      canvas.height = canvasHeight;
      return canvas;
    });
  const canvas = createCanvas(width, height);
  const context = canvas.getContext("2d");

  if (!context) {
    throw new Error("Canvas 2D context is unavailable.");
  }

  const scaleX = width / SHARE_CARD_WIDTH;
  const scaleY = height / SHARE_CARD_HEIGHT;
  context.scale(scaleX, scaleY);

  context.fillStyle = PAPER;
  context.fillRect(0, 0, SHARE_CARD_WIDTH, SHARE_CARD_HEIGHT);

  context.fillStyle = ACCENT;
  context.font = `700 15px ${FONT_STACK}`;
  drawTrackedText(context, options.projectName ?? PROJECT_NAME, 72, 72, 1.6);

  context.fillStyle = INK;
  context.textAlign = "right";
  context.font = `600 15px ${FONT_STACK}`;
  context.fillText(
    (data.tagline ?? "Draw a little. Leave a memory.").toUpperCase(),
    1128,
    72,
  );
  context.textAlign = "left";

  context.strokeStyle = LINE;
  context.lineWidth = 1;
  context.beginPath();
  context.moveTo(72, 96);
  context.lineTo(1128, 96);
  context.stroke();

  const imageX = 72;
  const imageY = 132;
  const imageWidth = 492;
  const imageHeight = 369;
  context.fillStyle = SURFACE;
  addRoundedRect(context, imageX, imageY, imageWidth, imageHeight, 10);
  context.fill();
  context.strokeStyle = LINE;
  context.stroke();
  context.save();
  addRoundedRect(
    context,
    imageX + 12,
    imageY + 12,
    imageWidth - 24,
    imageHeight - 24,
    6,
  );
  context.clip();
  context.fillStyle = "#ffffff";
  context.fillRect(imageX + 12, imageY + 12, imageWidth - 24, imageHeight - 24);
  drawContainedImage(
    context,
    data.image,
    imageX + 12,
    imageY + 12,
    imageWidth - 24,
    imageHeight - 24,
  );
  context.restore();

  const textX = 620;
  const textWidth = 508;
  const title = data.title.trim() || data.untitledLabel || "Untitled doodle";
  context.fillStyle = INK;
  context.font = `650 44px ${FONT_STACK}`;
  context.textBaseline = "alphabetic";
  const titleLines = wrapText(context, title, textWidth, 2).lines;

  let cursorY = 188;
  for (const line of titleLines) {
    context.fillText(line, textX, cursorY);
    cursorY += 52;
  }

  if (data.description.trim()) {
    context.fillStyle = MUTED;
    context.font = `400 22px ${FONT_STACK}`;
    const descriptionLines = wrapText(
      context,
      data.description.trim(),
      textWidth,
      4,
    ).lines;
    cursorY += 8;

    for (const line of descriptionLines) {
      context.fillText(line, textX, cursorY);
      cursorY += 32;
    }
  }

  context.fillStyle = LINE;
  context.beginPath();
  context.moveTo(textX, 502);
  context.lineTo(1128, 502);
  context.stroke();

  context.fillStyle = INK;
  context.font = `650 20px ${FONT_STACK}`;
  const nickname = fitSingleLine(
    context,
    `${data.byLabel ?? "By"} ${data.nickname.trim() || "Anonymous"}`,
    textWidth,
  );
  context.fillText(nickname, textX, 540);

  context.fillStyle = MUTED;
  context.font = `500 17px ${FONT_STACK}`;
  const projectUrl = fitSingleLine(
    context,
    data.projectUrl.replace(/^https?:\/\//u, "").replace(/\/$/u, ""),
    textWidth,
  );
  context.fillText(projectUrl, textX, 584);

  return canvas;
};

const fitSingleLine = (
  context: CanvasRenderingContext2D,
  text: string,
  maximumWidth: number,
): string => {
  if (context.measureText(text).width <= maximumWidth) {
    return text;
  }

  let characters = Array.from(text);
  while (
    characters.length > 0 &&
    context.measureText(`${characters.join("")}…`).width > maximumWidth
  ) {
    characters = characters.slice(0, -1);
  }
  return `${characters.join("")}…`;
};

export const createShareCardBlob = (
  data: ShareCardData,
  options: ShareCardOptions = {},
): Promise<Blob> =>
  new Promise((resolve, reject) => {
    const canvas = renderShareCard(data, options);
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
      } else {
        reject(new Error("Unable to encode share card."));
      }
    }, "image/png");
  });

export const cleanCardText = (value: string): string => {
  const normalized = value.replace(/\s+/g, " ").trim();
  return characterLength(normalized) > 300
    ? Array.from(normalized).slice(0, 300).join("")
    : normalized;
};
