import type { DataStore, ObjectStore } from "./platform/types.ts";

export type Env = {
  // Cloudflare bindings. Optional so alternate platforms (Netlify + MongoDB)
  // can inject STORE / OBJECT_STORE instead.
  DB?: D1Database;
  BUCKET?: R2Bucket;
  ASSETS: AssetFetcher;
  STORE?: DataStore;
  OBJECT_STORE?: ObjectStore;
  ENVIRONMENT: string;
  EMAIL_ENCRYPTION_KEY?: string;
  ADMIN_USERNAME?: string;
  ADMIN_PASSWORD?: string;
  TURNSTILE_SECRET_KEY?: string;
  TURNSTILE_SITE_KEY?: string;
  TURNSTILE_VERIFY_URL?: string;
  ACCESS_TEAM_DOMAIN?: string;
  ACCESS_AUD?: string;
  ADMIN_ALLOWED_EMAILS?: string;
  ALLOW_DEV_ADMIN?: string;
  PUBLIC_APP_URL?: string;
  PUBLIC_API_ALLOWED_ORIGINS?: string;
  EMBED_ALLOWED_ORIGINS?: string;
  STATS_UTC_OFFSET_MINUTES?: string;
  PUBLIC_SUBMISSION_RATE_LIMIT?: string;
  PUBLIC_LIKE_RATE_LIMIT?: string;
};

export interface AdminIdentity {
  email: string;
}

export interface AssetFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}
