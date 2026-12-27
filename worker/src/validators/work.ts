import {
  validateRecording,
  type Recording,
  type SystemSettings,
} from "@doodlebook/data-model";
import {
  normalizeWorkFields,
  validateWorkFields,
  type WorkFieldErrors,
  type WorkFields,
} from "@doodlebook/shared";
import { failure } from "../http/response.ts";
import {
  areSafeImageDimensions,
  getExpectedThumbnailDimensions,
  inspectPng,
  inspectThumbnail,
  type ImageDimensions,
  type ThumbnailContentType,
} from "./image.ts";

export const MAX_REQUEST_BYTES = 32 * 1024 * 1024;

// 上传前 gzip 压缩后的绘画记录按此上限检查；解压后仅设防炸弹上限
const MAX_DECOMPRESSED_RECORDING_BYTES = 16 * 1024 * 1024;

type FormEntry = string | File;

export interface IncomingWorkSubmission {
  fields: WorkFields;
  original: File;
  thumbnail: File;
  thumbnailContentType: ThumbnailContentType;
  recording: Recording;
  turnstileToken: string;
}

export interface ParsedSubmission {
  valid: true;
  value: IncomingWorkSubmission;
}

export interface InvalidSubmission {
  valid: false;
  fieldErrors: WorkFieldErrors;
  errors: string[];
}

const isFile = (value: FormEntry | null): value is File =>
  typeof value !== "string" && value !== null;

const readFileBytes = async (
  file: File,
  maximumBytes: number,
  label: string,
): Promise<Uint8Array<ArrayBuffer> | string> => {
  if (file.size <= 0) {
    return `${label} is empty.`;
  }

  if (file.size > maximumBytes) {
    return `${label} exceeds the configured size limit.`;
  }

  return new Uint8Array(await file.arrayBuffer());
};

const isGzip = (bytes: Uint8Array): boolean =>
  bytes[0] === 0x1f && bytes[1] === 0x8b;

const concatBytes = (chunks: Uint8Array[]): Uint8Array => {
  const total = chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0);
  const result = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    result.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return result;
};

// 解压 gzip 绘画记录，超过 maxBytes 视为解压炸弹
const decompressGzip = async (
  bytes: Uint8Array<ArrayBuffer>,
  maxBytes: number,
): Promise<string | null> => {
  const stream = new Blob([bytes])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  const reader = stream.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done || !value) {
      break;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(concatBytes(chunks));
};

export const parseWorkSubmission = async (
  formData: FormData,
  settings: SystemSettings,
): Promise<ParsedSubmission | InvalidSubmission> => {
  const fields = normalizeWorkFields({
    nickname: formData.get("nickname"),
    email: formData.get("email"),
    website: formData.get("website"),
    title: formData.get("title"),
    description: formData.get("description"),
  });
  const fieldErrors = validateWorkFields(fields, {
    descriptionMaxLength: settings.maxDescriptionLength,
  });
  const errors: string[] = [];
  const original = formData.get("original");
  const thumbnail = formData.get("thumbnail");

  if (!isFile(original)) {
    errors.push("original PNG is required.");
  }

  if (!isFile(thumbnail)) {
    errors.push("thumbnail WebP is required.");
  }

  const recordingEntry = formData.get("recording");
  const recordingIsFile = isFile(recordingEntry);
  if (!recordingIsFile && typeof recordingEntry !== "string") {
    errors.push("recording JSON is required.");
  }

  if (
    errors.length > 0 ||
    Object.keys(fieldErrors).length > 0 ||
    !isFile(original) ||
    !isFile(thumbnail) ||
    (!recordingIsFile && typeof recordingEntry !== "string")
  ) {
    return {
      valid: false,
      fieldErrors,
      errors,
    };
  }

  const [originalBytes, thumbnailBytes] = await Promise.all([
    readFileBytes(original, settings.maxImageBytes, "original PNG"),
    readFileBytes(thumbnail, settings.maxImageBytes, "thumbnail WebP"),
  ]);

  for (const result of [originalBytes, thumbnailBytes] as const) {
    if (typeof result === "string") {
      errors.push(result);
    }
  }

  let originalDimensions: ImageDimensions | null = null;
  let thumbnailDimensions: ImageDimensions | null = null;
  let thumbnailContentType: ThumbnailContentType = "image/webp";

  if (originalBytes instanceof Uint8Array) {
    originalDimensions = inspectPng(originalBytes);
    if (!areSafeImageDimensions(originalDimensions)) {
      errors.push("original is not a valid, supported PNG image.");
    }
  }

  if (thumbnailBytes instanceof Uint8Array) {
    const thumbnail = inspectThumbnail(thumbnailBytes);
    thumbnailDimensions = thumbnail?.dimensions ?? null;
    thumbnailContentType = thumbnail?.contentType ?? "image/webp";
    if (!areSafeImageDimensions(thumbnailDimensions)) {
      errors.push("thumbnail is not a valid, supported WebP or PNG image.");
    }
  }

  // 绘画记录：优先按 gzip 文件解析（前端压缩后上传），兼容旧的 JSON 字符串格式
  let recordingJson: string | null = null;
  let recordingMaxBytes = settings.maxRecordingBytes;
  // gzip 路径已按压缩后字节数检查过大小，其余路径需按原始 JSON 字节数检查
  let sizeChecked = false;

  if (recordingIsFile) {
    const compressed = await readFileBytes(
      recordingEntry,
      settings.maxRecordingBytes,
      "recording",
    );
    if (typeof compressed === "string") {
      errors.push(compressed);
    } else if (isGzip(compressed)) {
      sizeChecked = true;
      const decompressed = await decompressGzip(
        compressed,
        MAX_DECOMPRESSED_RECORDING_BYTES,
      );
      if (decompressed === null) {
        errors.push("recording exceeds the decompressed size limit.");
      } else {
        recordingJson = decompressed;
        recordingMaxBytes = MAX_DECOMPRESSED_RECORDING_BYTES;
      }
    } else {
      recordingJson = new TextDecoder().decode(compressed);
    }
  } else {
    recordingJson = recordingEntry;
  }

  let recording: Recording | null = null;

  if (recordingJson !== null) {
    const recordingBytes = new TextEncoder().encode(recordingJson).byteLength;

    if (!sizeChecked && recordingBytes > settings.maxRecordingBytes) {
      errors.push("recording exceeds the configured data limit.");
    } else {
      try {
        const parsed = JSON.parse(recordingJson) as unknown;
        const validation = validateRecording(parsed, {
          maxBytes: recordingMaxBytes,
          canvasWidth: settings.canvasWidth,
          canvasHeight: settings.canvasHeight,
        });

        if (!validation.valid) {
          errors.push(...validation.errors);
        } else {
          recording = {
            ...(parsed as Recording),
            snapshots: [],
          };
        }
      } catch {
        errors.push("recording must be valid JSON.");
      }
    }
  }

  if (recording && originalDimensions) {
    if (
      originalDimensions.width !== recording.canvas.width ||
      originalDimensions.height !== recording.canvas.height
    ) {
      errors.push("original dimensions must match the recording canvas.");
    }

    const expectedThumbnail = getExpectedThumbnailDimensions(
      recording.canvas.width,
      recording.canvas.height,
    );
    if (
      thumbnailDimensions &&
      (thumbnailDimensions.width !== expectedThumbnail.width ||
        thumbnailDimensions.height !== expectedThumbnail.height)
    ) {
      errors.push(
        "thumbnail dimensions must match the scaled recording canvas.",
      );
    }
  }

  if (errors.length > 0 || Object.keys(fieldErrors).length > 0 || !recording) {
    return {
      valid: false,
      fieldErrors,
      errors,
    };
  }

  return {
    valid: true,
    value: {
      fields,
      original,
      thumbnail,
      thumbnailContentType,
      recording,
      turnstileToken: String(formData.get("turnstileToken") ?? ""),
    },
  };
};

export const submissionFailure = (result: InvalidSubmission): Response =>
  failure(
    400,
    "VALIDATION_ERROR",
    "The submission contains invalid fields or files.",
    {
      fields: result.fieldErrors,
      errors: result.errors,
    },
  );
