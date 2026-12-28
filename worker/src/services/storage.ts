import type { Recording } from "@doodlebook/data-model";
import { getObjectStore } from "../platform/index.ts";
import { bytesToBase64 } from "../security/crypto.ts";
import type { Env } from "../types.ts";
import { parseSnapshotKeys, type WorkRow } from "./works.ts";

export interface WorkObjectKeys {
  image: string;
  thumbnail: string;
  recording: string;
}

const MAX_EMBEDDED_SNAPSHOT_COUNT = 24;
const MAX_EMBEDDED_SNAPSHOT_BYTES = 16 * 1024 * 1024;

export const createWorkObjectKeys = (id: string): WorkObjectKeys => ({
  image: `doodlebook/images/${id}/original.png`,
  thumbnail: `doodlebook/images/${id}/thumbnail.webp`,
  recording: `doodlebook/recordings/${id}/events.json`,
});

export const rowObjectKeys = (work: WorkRow): string[] =>
  [
    work.image_key,
    work.thumbnail_key,
    work.share_key,
    work.recording_key,
    ...parseSnapshotKeys(work.snapshot_key),
  ].filter((key): key is string => Boolean(key));

export const putObject = async (
  env: Env,
  key: string,
  body: Blob | ArrayBuffer | Uint8Array | string,
  contentType: string,
  cacheControl: string,
): Promise<void> => {
  await getObjectStore(env).put(key, body, {
    contentType,
    cacheControl,
  });
};

export const deleteObjectKeys = async (
  env: Env,
  keys: string[],
): Promise<{
  deleted: string[];
  failed: Array<{ key: string; message: string }>;
}> => {
  const store = getObjectStore(env);
  const deleted: string[] = [];
  const failed: Array<{ key: string; message: string }> = [];

  for (const key of keys) {
    try {
      await store.delete(key);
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

export const findMissingObjectKeys = async (
  env: Env,
  keys: string[],
): Promise<string[]> => {
  const store = getObjectStore(env);
  const uniqueKeys = Array.from(new Set(keys));
  const results = await Promise.all(
    uniqueKeys.map(async (key) => ({
      key,
      exists: Boolean(await store.head(key)),
    })),
  );
  return results.filter((result) => !result.exists).map((result) => result.key);
};

// gzip 压缩绘画记录：高度重复的 JSON 通常可压缩 70% 以上。
// 兼容旧数据：读取时按 gzip magic bytes（1f 8b）判断是否解压。
const gzipBytes = async (json: string): Promise<ArrayBuffer> =>
  new Response(
    new Blob([json]).stream().pipeThrough(new CompressionStream("gzip")),
  ).arrayBuffer();

const gunzipBytes = async (bytes: Uint8Array): Promise<string> =>
  new Response(
    new Blob([bytes as unknown as ArrayBuffer]).stream().pipeThrough(
      new DecompressionStream("gzip"),
    ),
  ).text();

export const isGzip = (bytes: Uint8Array): boolean =>
  bytes.byteLength >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;

// 解析存储的绘画记录：gzip 压缩的新数据自动解压，未压缩的旧数据原样解析
export const parseStoredRecording = async (
  bytes: Uint8Array,
): Promise<unknown> =>
  JSON.parse(
    isGzip(bytes) ? await gunzipBytes(bytes) : new TextDecoder().decode(bytes),
  );

export const uploadRecording = async (
  env: Env,
  id: string,
  recording: Recording,
): Promise<void> => {
  const keys = createWorkObjectKeys(id);

  // 上传前 gzip 压缩，存储占用省 70% 左右
  const compressed = await gzipBytes(JSON.stringify(recording));

  await putObject(
    env,
    keys.recording,
    compressed,
    "application/gzip",
    "public, max-age=86400",
  );
};

export const readRecordingWithSnapshots = async (
  env: Env,
  work: WorkRow,
): Promise<Recording | null> => {
  const store = getObjectStore(env);
  const recordingObject = await store.get(work.recording_key);

  if (!recordingObject) {
    return null;
  }

  // 兼容未压缩的旧数据：gzip magic bytes 检测
  const bytes = await recordingObject.bytes();
  const recording = (await parseStoredRecording(bytes)) as Recording;
  const recordingSnapshots = Array.isArray(recording.snapshots)
    ? recording.snapshots
    : [];
  const keys = parseSnapshotKeys(work.snapshot_key);
  const snapshotKeys = recordingSnapshots.map(
    (snapshot, index) => keys[index] ?? snapshot.imageKey,
  );
  const selected = new Set<number>();
  let selectedBytes = 0;

  for (
    let index = snapshotKeys.length - 1;
    index >= 0 && selected.size < MAX_EMBEDDED_SNAPSHOT_COUNT;
    index -= 1
  ) {
    const key = snapshotKeys[index];
    if (!key) {
      continue;
    }

    const object = await store.head(key);
    if (!object || selectedBytes + object.size > MAX_EMBEDDED_SNAPSHOT_BYTES) {
      continue;
    }
    selected.add(index);
    selectedBytes += object.size;
  }

  const snapshots = await Promise.all(
    recordingSnapshots.map(async (snapshot, index) => {
      const key = snapshotKeys[index];
      if (!key || !selected.has(index)) {
        return snapshot;
      }

      const object = await store.get(key);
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
