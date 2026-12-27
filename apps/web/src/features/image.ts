export interface DecodedImage {
  source: CanvasImageSource;
  release: () => void;
}

export const decodeImageBlob = async (blob: Blob): Promise<DecodedImage> => {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      release: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  const image = new Image();
  image.decoding = "async";
  image.src = url;

  try {
    await image.decode();
  } catch {
    URL.revokeObjectURL(url);
    throw new Error(t("error.imageDecode"));
  }

  return {
    source: image,
    release: () => URL.revokeObjectURL(url),
  };
};
import { t } from "./i18n";

// 网络抖动时自动重试缩略图加载；缓存为 immutable，通过追加 query 绕过缓存强制重新请求
export const withImageRetry = (
  image: HTMLImageElement,
  maxRetries = 2,
): void => {
  let retries = 0;
  image.addEventListener("error", () => {
    if (retries >= maxRetries) {
      return;
    }
    retries += 1;
    image.src = `${image.src}${image.src.includes("?") ? "&" : "?"}retry=${retries}`;
  });
};
