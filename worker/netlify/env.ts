import { MongoClient } from "mongodb";
import type { DataStore, ObjectStore } from "../src/platform/types.ts";
import type { Env } from "../src/types.ts";
import { createAssetFetcher, resolveAssetsDirectory } from "./asset-fetcher.ts";
import { createMongoObjectStore } from "./mongo-object-store.ts";
import { createMongoDataStore, ensureMongoIndexes } from "./mongo-store.ts";

interface MongoConnection {
  client: MongoClient;
  store: DataStore;
  objectStore: ObjectStore;
}

let connectionPromise: Promise<MongoConnection> | null = null;

const readEnv = (name: string): string | undefined =>
  process.env[name]?.trim() || undefined;

const envPair = (name: string): Record<string, string> => {
  const value = readEnv(name);
  return value === undefined ? {} : { [name]: value };
};

const connectMongo = (): Promise<MongoConnection> => {
  if (!connectionPromise) {
    connectionPromise = (async () => {
      const uri = readEnv("MONGO_URI");
      if (!uri) {
        throw new Error(
          "MONGO_URI is required (MongoDB Atlas connection string, e.g. mongodb+srv://user:pass@cluster.mongodb.net).",
        );
      }
      const databaseName = readEnv("MONGO_DB") ?? "doodlebook";
      const bucketName = readEnv("MONGO_GRIDFS_BUCKET") ?? "doodlebook";
      const client = new MongoClient(uri, {
        serverSelectionTimeoutMS: 8_000,
        maxPoolSize: 10,
      });
      await client.connect();
      const db = client.db(databaseName);
      await ensureMongoIndexes(db);
      return {
        client,
        store: createMongoDataStore(db),
        objectStore: createMongoObjectStore(db, bucketName),
      };
    })().catch((error: unknown) => {
      connectionPromise = null;
      throw error;
    });
  }
  return connectionPromise;
};

// Builds the same Env shape the Cloudflare Worker receives, with MongoDB
// (Atlas) standing in for D1 + R2 and the repository's dist dir for ASSETS.
export const createNetlifyEnv = async (): Promise<Env> => {
  const mongo = await connectMongo();
  const environment = readEnv("ENVIRONMENT") ?? "production";
  const publicAppUrl = readEnv("PUBLIC_APP_URL");
  const publicAppOrigin = (() => {
    if (!publicAppUrl) {
      return undefined;
    }
    try {
      return new URL(publicAppUrl).origin;
    } catch {
      return undefined;
    }
  })();
  const adminPassword =
    readEnv("ADMIN_PASSWORD") ??
    (environment === "production" ? undefined : "admin");
  const emailEncryptionKey =
    readEnv("EMAIL_ENCRYPTION_KEY") ??
    (environment === "production"
      ? undefined
      : "ZGV2ZWxvcG1lbnQtb25seS1lbWFpbC1rZXktMzI=");

  return {
    ASSETS: createAssetFetcher(resolveAssetsDirectory()),
    STORE: mongo.store,
    OBJECT_STORE: mongo.objectStore,
    ENVIRONMENT: environment,
    ALLOW_DEV_ADMIN: readEnv("ALLOW_DEV_ADMIN") === "true" ? "true" : "false",
    ADMIN_USERNAME: readEnv("ADMIN_USERNAME") ?? "admin",
    ...(adminPassword ? { ADMIN_PASSWORD: adminPassword } : {}),
    ...(emailEncryptionKey ? { EMAIL_ENCRYPTION_KEY: emailEncryptionKey } : {}),
    TURNSTILE_SITE_KEY: readEnv("TURNSTILE_SITE_KEY") ?? "",
    TURNSTILE_SECRET_KEY: readEnv("TURNSTILE_SECRET_KEY") ?? "",
    ...envPair("TURNSTILE_VERIFY_URL"),
    ...envPair("ACCESS_TEAM_DOMAIN"),
    ...envPair("ACCESS_AUD"),
    ...envPair("ADMIN_ALLOWED_EMAILS"),
    ...envPair("PUBLIC_APP_URL"),
    ...(publicAppOrigin === undefined
      ? envPair("PUBLIC_API_ALLOWED_ORIGINS")
      : { PUBLIC_API_ALLOWED_ORIGINS: publicAppOrigin }),
    EMBED_ALLOWED_ORIGINS:
      readEnv("EMBED_ALLOWED_ORIGINS") ?? publicAppOrigin ?? "*",
    STATS_UTC_OFFSET_MINUTES: readEnv("STATS_UTC_OFFSET_MINUTES") ?? "480",
    ...envPair("PUBLIC_SUBMISSION_RATE_LIMIT"),
    ...envPair("PUBLIC_LIKE_RATE_LIMIT"),
  };
};
