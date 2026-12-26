import type { Env } from "../types.ts";
import { createD1DataStore } from "./d1-store.ts";
import { createR2ObjectStore } from "./r2-store.ts";
import type { DataStore, ObjectStore } from "./types.ts";

const requireBinding = <T>(binding: T | undefined, name: string): T => {
  if (!binding) {
    throw new Error(
      `${name} binding is missing; this deployment must provide STORE/OBJECT_STORE.`,
    );
  }
  return binding;
};

const dataStores = new WeakMap<object, DataStore>();
const objectStores = new WeakMap<object, ObjectStore>();

// Cloudflare bindings (D1/R2) are the default backing stores. Alternate
// platforms (Netlify + MongoDB) inject their own implementations on the env.
export const getDataStore = (env: Env): DataStore => {
  if (env.STORE) {
    return env.STORE;
  }
  const cached = dataStores.get(env);
  if (cached) {
    return cached;
  }
  const store = createD1DataStore(requireBinding(env.DB, "DB"));
  dataStores.set(env, store);
  return store;
};

export const getObjectStore = (env: Env): ObjectStore => {
  if (env.OBJECT_STORE) {
    return env.OBJECT_STORE;
  }
  const cached = objectStores.get(env);
  if (cached) {
    return cached;
  }
  const store = createR2ObjectStore(requireBinding(env.BUCKET, "BUCKET"));
  objectStores.set(env, store);
  return store;
};

export type {
  AuditLogFilter,
  AuditLogRow,
  ObjectStore,
  DataStore,
  SettingsRow,
  StoredObject,
  StoredObjectHead,
  WorkRow,
} from "./types.ts";
