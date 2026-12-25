import {
  validateRecording,
  type Recording,
  type RecordingSnapshot,
  type SystemSettings,
} from "@doodlebook/data-model";
import {
  normalizeWorkFields,
  validateWorkFields,
  type WorkFieldErrors,
  type WorkFields,
} from "@doodlebook/shared";
import { failure } from "../http/response.ts";

export const MAX_REQUEST_BYTES = 32 * 1024 * 1024;
export const MAX_SNAPSHOTS = 64;

type FormEntry = string | File;

export interface IncomingWorkSubmission {
  fields: WorkFields;
  original: File;
  thumbnail: File;
  shareCard: File;
  recording: Recording;
  snapshots: Array<{ index: number; blob: Blob }>;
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

const hasPngSignature = (bytes: Uint8Array): boolean => {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10];
  return (
    bytes.length >= signature.length &&
    signature.every((value, index) => bytes[index] === value)
  );
};

const hasWebpSignature = (bytes: Uint8Array): boolean => {
  const ascii = (start: number, end: number): string =>
    String.fromCharCode(...bytes.subarray(start, end));
  return (
    bytes.length >= 12 && ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP"
  );
};

const isFile = (value: FormEntry | null): value is File =>
  typeof value !== "string" && value !== null;

const readFileBytes = async (
  file: File,
  maximumBytes: number,
  label: string,
): Promise<Uint8Array | string> => {
  if (file.size <= 0) {
    return `${label} is empty.`;
  }

  if (file.size > maximumBytes) {
    return `${label} exceeds the configured size limit.`;
  }

  return new Uint8Array(await file.arrayBuffer());
};

const parseSnapshotIndex = (
  value: FormEntry | null,
): RecordingSnapshot[] | string => {
  if (typeof value !== "string" || value.trim().length === 0) {
    return [];
  }

  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) {
      return "snapshotIndex must be an array.";
    }

    for (const snapshot of parsed) {
      if (
        typeof snapshot !== "object" ||
        snapshot === null ||
        !Number.isInteger((snapshot as RecordingSnapshot).eventIndex) ||
        typeof (snapshot as RecordingSnapshot).time !== "number" ||
        !Number.isInteger((snapshot as RecordingSnapshot).historyCursor)
      ) {
        return "snapshotIndex contains an invalid entry.";
      }
    }

    return parsed as RecordingSnapshot[];
  } catch {
    return "snapshotIndex must be valid JSON.";
  }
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
  const fieldErrors = validateWorkFields(fields);
  const errors: string[] = [];
  const original = formData.get("original");
  const thumbnail = formData.get("thumbnail");
  const shareCard = formData.get("shareCard");

  if (!isFile(original)) {
    errors.push("original PNG is required.");
  }

  if (!isFile(thumbnail)) {
    errors.push("thumbnail WebP is required.");
  }

  if (!isFile(shareCard)) {
    errors.push("share card PNG is required.");
  }

  const recordingValue = formData.get("recording");
  if (typeof recordingValue !== "string") {
    errors.push("recording JSON is required.");
  }

  const snapshotIndexValue = parseSnapshotIndex(formData.get("snapshotIndex"));
  if (typeof snapshotIndexValue === "string") {
    errors.push(snapshotIndexValue);
  }

  if (
    errors.length > 0 ||
    Object.keys(fieldErrors).length > 0 ||
    !isFile(original) ||
    !isFile(thumbnail) ||
    !isFile(shareCard) ||
    typeof recordingValue !== "string" ||
    typeof snapshotIndexValue === "string"
  ) {
    return {
      valid: false,
      fieldErrors,
      errors,
    };
  }

  const [originalBytes, thumbnailBytes, shareCardBytes] = await Promise.all([
    readFileBytes(original, settings.maxImageBytes, "original PNG"),
    readFileBytes(thumbnail, settings.maxImageBytes, "thumbnail WebP"),
    readFileBytes(shareCard, settings.maxImageBytes, "share card PNG"),
  ]);

  for (const result of [
    originalBytes,
    thumbnailBytes,
    shareCardBytes,
  ] as const) {
    if (typeof result === "string") {
      errors.push(result);
    }
  }

  if (originalBytes instanceof Uint8Array && !hasPngSignature(originalBytes)) {
    errors.push("original has an invalid PNG signature.");
  }

  if (
    thumbnailBytes instanceof Uint8Array &&
    !hasWebpSignature(thumbnailBytes)
  ) {
    errors.push("thumbnail has an invalid WebP signature.");
  }

  if (
    shareCardBytes instanceof Uint8Array &&
    !hasPngSignature(shareCardBytes)
  ) {
    errors.push("share card has an invalid PNG signature.");
  }

  const recordingMetadata = snapshotIndexValue as RecordingSnapshot[];
  if (recordingMetadata.length > MAX_SNAPSHOTS) {
    errors.push(`At most ${MAX_SNAPSHOTS} replay snapshots are supported.`);
  }

  const recordingBytes = new TextEncoder().encode(recordingValue).byteLength;
  let recording: Recording | null = null;

  if (recordingBytes > settings.maxRecordingBytes) {
    errors.push("recording exceeds the configured data limit.");
  } else {
    try {
      const parsed = JSON.parse(recordingValue) as unknown;
      const validation = validateRecording(parsed, {
        maxBytes: settings.maxRecordingBytes,
      });

      if (!validation.valid) {
        errors.push(...validation.errors);
      } else {
        recording = {
          ...(parsed as Recording),
          snapshots: recordingMetadata,
        };
      }
    } catch {
      errors.push("recording must be valid JSON.");
    }
  }

  const snapshots: Array<{ index: number; blob: Blob }> = [];

  for (const [index] of recordingMetadata.entries()) {
    const file = formData.get(`snapshot-${index}`);
    if (!isFile(file)) {
      errors.push(`snapshot-${index} PNG is required.`);
      continue;
    }

    const bytes = await readFileBytes(
      file,
      settings.maxImageBytes,
      `snapshot-${index}`,
    );
    if (typeof bytes === "string") {
      errors.push(bytes);
    } else if (!hasPngSignature(bytes)) {
      errors.push(`snapshot-${index} has an invalid PNG signature.`);
    } else {
      snapshots.push({ index, blob: file });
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
      shareCard,
      recording,
      snapshots,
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
