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
