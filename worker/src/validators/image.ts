export interface ImageDimensions {
  width: number;
  height: number;
}

const MAX_IMAGE_DIMENSION = 4096;
const MAX_IMAGE_PIXELS = 4_000_000;

const readUint16Le = (bytes: Uint8Array, offset: number): number =>
  (bytes[offset] ?? 0) + (bytes[offset + 1] ?? 0) * 0x100;

const readUint32Be = (bytes: Uint8Array, offset: number): number =>
  ((bytes[offset] ?? 0) * 0x1000000 +
    (bytes[offset + 1] ?? 0) * 0x10000 +
    (bytes[offset + 2] ?? 0) * 0x100 +
    (bytes[offset + 3] ?? 0)) >>>
  0;

const readUint32Le = (bytes: Uint8Array, offset: number): number =>
  ((bytes[offset] ?? 0) +
    (bytes[offset + 1] ?? 0) * 0x100 +
    (bytes[offset + 2] ?? 0) * 0x10000 +
    (bytes[offset + 3] ?? 0) * 0x1000000) >>>
  0;

const readUint24Le = (bytes: Uint8Array, offset: number): number =>
  (bytes[offset] ?? 0) +
  (bytes[offset + 1] ?? 0) * 0x100 +
  (bytes[offset + 2] ?? 0) * 0x10000;

const ascii = (bytes: Uint8Array, start: number, end: number): string =>
  String.fromCharCode(...bytes.subarray(start, end));

export const areSafeImageDimensions = (
  dimensions: ImageDimensions | null,
): dimensions is ImageDimensions =>
  dimensions !== null &&
  dimensions.width > 0 &&
  dimensions.height > 0 &&
  dimensions.width <= MAX_IMAGE_DIMENSION &&
  dimensions.height <= MAX_IMAGE_DIMENSION &&
  dimensions.width * dimensions.height <= MAX_IMAGE_PIXELS;

export const inspectPng = (bytes: Uint8Array): ImageDimensions | null => {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  if (
    bytes.length < 45 ||
    !signature.every((value, index) => bytes[index] === value) ||
    readUint32Be(bytes, 8) !== 13 ||
    ascii(bytes, 12, 16) !== "IHDR" ||
    readUint32Be(bytes, bytes.length - 12) !== 0 ||
    ascii(bytes, bytes.length - 8, bytes.length - 4) !== "IEND"
  ) {
    return null;
  }

  const width = readUint32Be(bytes, 16);
  const height = readUint32Be(bytes, 20);
  const bitDepth = bytes[24] ?? 0;
  const colorType = bytes[25] ?? 0;
  const validDepth = new Set([1, 2, 4, 8, 16]).has(bitDepth);
  const validColorType = new Set([0, 2, 3, 4, 6]).has(colorType);

  if (
    !validDepth ||
    !validColorType ||
    bytes[26] !== 0 ||
    bytes[27] !== 0 ||
    (bytes[28] !== 0 && bytes[28] !== 1)
  ) {
    return null;
  }

  return { width, height };
};

export const inspectWebp = (bytes: Uint8Array): ImageDimensions | null => {
  if (
    bytes.length < 30 ||
    ascii(bytes, 0, 4) !== "RIFF" ||
    ascii(bytes, 8, 12) !== "WEBP" ||
    readUint32Le(bytes, 4) + 8 > bytes.length
  ) {
    return null;
  }

  const chunkType = ascii(bytes, 12, 16);
  const chunkSize = readUint32Le(bytes, 16);
  if (20 + chunkSize > bytes.length) {
    return null;
  }

  if (chunkType === "VP8X") {
    if (chunkSize < 10) {
      return null;
    }
    return {
      width: readUint24Le(bytes, 24) + 1,
      height: readUint24Le(bytes, 27) + 1,
    };
  }

  if (chunkType === "VP8 ") {
    if (
      chunkSize < 10 ||
      bytes[23] !== 0x9d ||
      bytes[24] !== 0x01 ||
      bytes[25] !== 0x2a
    ) {
      return null;
    }
    return {
      width: readUint16Le(bytes, 26) & 0x3fff,
      height: readUint16Le(bytes, 28) & 0x3fff,
    };
  }

  if (chunkType === "VP8L") {
    if (chunkSize < 5 || bytes[20] !== 0x2f) {
      return null;
    }
    const packed = readUint32Le(bytes, 21);
    return {
      width: (packed & 0x3fff) + 1,
      height: ((packed >>> 14) & 0x3fff) + 1,
    };
  }

  return null;
};

export type ThumbnailContentType = "image/webp" | "image/png";

export interface ThumbnailImage {
  dimensions: ImageDimensions;
  contentType: ThumbnailContentType;
}

// Safari/WebKit 的 canvas.toBlob("image/webp") 会静默回落到 PNG（没有 WebP 编码器），
// 所以缩略图两种格式都收，content-type 按真实字节判定。
export const inspectThumbnail = (bytes: Uint8Array): ThumbnailImage | null => {
  const webp = inspectWebp(bytes);
  if (webp) {
    return { dimensions: webp, contentType: "image/webp" };
  }
  const png = inspectPng(bytes);
  if (png) {
    return { dimensions: png, contentType: "image/png" };
  }
  return null;
};

export const getExpectedThumbnailDimensions = (
  sourceWidth: number,
  sourceHeight: number,
): ImageDimensions => {
  const scale = Math.min(1, 480 / sourceWidth);
  return {
    width: Math.max(1, Math.round(sourceWidth * scale)),
    height: Math.max(1, Math.round(sourceHeight * scale)),
  };
};
