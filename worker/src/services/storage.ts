import type { Recording } from "@doodlebook/data-model";
import { bytesToBase64 } from "../security/crypto.ts";
import type { Env } from "../types.ts";
import { parseSnapshotKeys, type WorkRow } from "./works.ts";

export interface WorkObjectKeys {
  image: string;
  thumbnail: string;
  share: string;
  recording: string;
  snapshots: string[];
}

export const createWorkObjectKeys = (id: string): WorkObjectKeys => ({
  image: `doodlebook/images/${id}/original.png`,
  thumbnail: `doodlebook/images/${id}/thumbnail.webp`,
  share: `doodlebook/shares/${id}/share-card.png`,
  recording: `doodlebook/recordings/${id}/events.json`,
  snapshots: [],
});

export const createSnapshotObjectKey = (id: string, index: number): string =>
  `doodlebook/snapshots/${id}/snapshot-${String(index + 1).padStart(3, "0")}.png`;

export const rowObjectKeys = (work: WorkRow): string[] => [
  work.image_key,
  work.thumbnail_key,
  work.share_key,
  work.recording_key,
  ...parseSnapshotKeys(work.snapshot_key),
];

export const putObject = async (
  env: Env,
  key: string,
  body: Blob | ArrayBuffer | Uint8Array | string,
  contentType: string,
  cacheControl: string,
): Promise<void> => {
  await env.BUCKET.put(key, body, {
    httpMetadata: {
      contentType,
      cacheControl,
    },
  });
};

export const deleteObjectKeys = async (
  env: Env,
  keys: string[],
): Promise<{
  deleted: string[];
  failed: Array<{ key: string; message: string }>;
}> => {
  const deleted: string[] = [];
  const failed: Array<{ key: string; message: string }> = [];

  for (const key of keys) {
    try {
      await env.BUCKET.delete(key);
      deleted.push(key);
    } catch (error) {
      failed.push({
        key,
        message:
          error instanceof Error ? error.message : "Unknown delete error",
      });
    }
  }

  return { deleted, failed };
};

export const uploadRecording = async (
  env: Env,
  id: string,
  recording: Recording,
  snapshots: Array<{ index: number; blob: Blob }>,
): Promise<WorkObjectKeys> => {
  const keys = createWorkObjectKeys(id);
  keys.snapshots = snapshots.map(({ index }) =>
    createSnapshotObjectKey(id, index),
  );

  const storedRecording: Recording = {
    ...recording,
    snapshots: recording.snapshots.map((snapshot, index) => {
      const { imageData: _imageData, ...metadata } = snapshot;
      const imageKey = keys.snapshots[index];
      return {
        ...metadata,
        ...(imageKey ? { imageKey } : {}),
      };
    }),
  };

  await putObject(
    env,
    keys.recording,
    JSON.stringify(storedRecording),
    "application/json; charset=utf-8",
    "public, max-age=86400",
  );

  for (const snapshot of snapshots) {
    const key = keys.snapshots[snapshot.index];
    if (key) {
      await putObject(
        env,
        key,
        snapshot.blob,
        "image/png",
        "public, max-age=31536000, immutable",
      );
    }
  }

  return keys;
};

export const readRecordingWithSnapshots = async (
  env: Env,
  work: WorkRow,
): Promise<Recording | null> => {
  const recordingObject = await env.BUCKET.get(work.recording_key);

  if (!recordingObject) {
    return null;
  }

  const recording = (await recordingObject.json()) as Recording;
  const keys = parseSnapshotKeys(work.snapshot_key);
  const snapshots = await Promise.all(
    recording.snapshots.map(async (snapshot, index) => {
      const key = keys[index] ?? snapshot.imageKey;
      if (!key) {
        return snapshot;
      }

      const object = await env.BUCKET.get(key);
      if (!object) {
        return snapshot;
      }

      const bytes = new Uint8Array(await object.arrayBuffer());
      return {
        ...snapshot,
        imageData: `data:image/png;base64,${bytesToBase64(bytes)}`,
      };
    }),
  );

  return {
    ...recording,
    snapshots,
  };
};
