import type {
  ObjectStore,
  ObjectWriteOptions,
  StoredObjectHead,
} from "./types.ts";

export const createR2ObjectStore = (bucket: R2Bucket): ObjectStore => ({
  put: async (key: string, body, options: ObjectWriteOptions) => {
    await bucket.put(key, body as Parameters<R2Bucket["put"]>[1], {
      httpMetadata: {
        contentType: options.contentType,
        cacheControl: options.cacheControl,
      },
    });
  },

  get: async (key: string) => {
    const object = await bucket.get(key);
    if (!object) {
      return null;
    }
    return {
      key,
      size: object.size,
      etag: object.etag,
      httpEtag: object.httpEtag,
      httpMetadata: {
        ...(object.httpMetadata?.contentType === undefined
          ? {}
          : { contentType: object.httpMetadata.contentType }),
        ...(object.httpMetadata?.cacheControl === undefined
          ? {}
          : { cacheControl: object.httpMetadata.cacheControl }),
      },
      body: object.body,
      arrayBuffer: () => object.arrayBuffer(),
      bytes: async () => new Uint8Array(await object.arrayBuffer()),
      text: () => object.text(),
      json: () => object.json(),
    };
  },

  head: async (key: string): Promise<StoredObjectHead | null> => {
    const object = await bucket.head(key);
    if (!object) {
      return null;
    }
    return {
      key,
      size: object.size,
      etag: object.etag,
      httpMetadata: {
        ...(object.httpMetadata?.contentType === undefined
          ? {}
          : { contentType: object.httpMetadata.contentType }),
        ...(object.httpMetadata?.cacheControl === undefined
          ? {}
          : { cacheControl: object.httpMetadata.cacheControl }),
      },
    };
  },

  delete: async (key: string) => {
    await bucket.delete(key);
  },
});
