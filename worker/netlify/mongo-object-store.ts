import { GridFSBucket, type Db, type ObjectId } from "mongodb";
import type {
  ObjectStore,
  ObjectWriteOptions,
  StoredObject,
  StoredObjectHead,
} from "../src/platform/types.ts";

const bytesFromInput = async (
  value: Blob | ArrayBuffer | Uint8Array | string,
): Promise<Uint8Array> => {
  if (typeof value === "string") {
    return new TextEncoder().encode(value);
  }
  if (value instanceof Blob) {
    return new Uint8Array(await value.arrayBuffer());
  }
  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }
  return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
};

interface GridFsFileDoc {
  _id: ObjectId;
  filename: string;
  length: number;
  md5?: string;
  uploadDate?: Date;
  metadata?: { contentType?: string; cacheControl?: string };
}

export const createMongoObjectStore = (
  db: Db,
  bucketName = "doodlebook",
): ObjectStore => {
  const bucket = new GridFSBucket(db, { bucketName });
  const files = db.collection<GridFsFileDoc>(`${bucketName}.files`);

  const downloadBytes = async (id: ObjectId): Promise<Uint8Array> => {
    const chunks: Buffer[] = [];
    for await (const chunk of bucket.openDownloadStream(id)) {
      chunks.push(Buffer.from(chunk as Buffer));
    }
    return new Uint8Array(Buffer.concat(chunks));
  };

  const httpMetadataOf = (
    file: GridFsFileDoc,
  ): { contentType?: string; cacheControl?: string } => ({
    ...(file.metadata?.contentType === undefined
      ? {}
      : { contentType: file.metadata.contentType }),
    ...(file.metadata?.cacheControl === undefined
      ? {}
      : { cacheControl: file.metadata.cacheControl }),
  });

  const etagOf = (file: GridFsFileDoc): string =>
    `"${file.md5 ?? String(file._id)}"`;

  const store: ObjectStore = {
    put: async (key: string, body, options: ObjectWriteOptions) => {
      const bytes = await bytesFromInput(body);
      const existing = await files
        .find({ filename: key }, { projection: { _id: 1 } })
        .toArray();
      for (const file of existing) {
        await bucket.delete(file._id);
      }
      await new Promise<void>((resolve, reject) => {
        const upload = bucket.openUploadStream(key, {
          metadata: {
            contentType: options.contentType,
            cacheControl: options.cacheControl,
          },
        });
        upload.once("error", reject);
        upload.once("finish", () => resolve());
        upload.end(Buffer.from(bytes));
      });
    },

    get: async (key: string): Promise<StoredObject | null> => {
      const file = await files
        .find({ filename: key })
        .sort({ uploadDate: -1 })
        .limit(1)
        .next();
      if (!file) {
        return null;
      }
      const bytes = await downloadBytes(file._id);
      const etag = etagOf(file);
      return {
        key,
        size: bytes.byteLength,
        etag,
        httpEtag: etag,
        httpMetadata: httpMetadataOf(file),
        body: new Response(bytes as BodyInit).body,
        arrayBuffer: async () =>
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer,
        bytes: async () => bytes,
        text: async () => new TextDecoder().decode(bytes),
        json: async () =>
          JSON.parse(new TextDecoder().decode(bytes)) as unknown,
      };
    },

    head: async (key: string): Promise<StoredObjectHead | null> => {
      const file = await files
        .find({ filename: key })
        .sort({ uploadDate: -1 })
        .limit(1)
        .next();
      if (!file) {
        return null;
      }
      return {
        key,
        size: file.length,
        etag: etagOf(file),
        httpMetadata: httpMetadataOf(file),
      };
    },

    delete: async (key: string) => {
      const matches = await files
        .find({ filename: key }, { projection: { _id: 1 } })
        .toArray();
      for (const file of matches) {
        await bucket.delete(file._id);
      }
    },
  };

  return store;
};
