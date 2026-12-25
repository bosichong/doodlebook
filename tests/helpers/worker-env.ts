import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  RECORDING_VERSION,
  type DrawingEvent,
  type Recording,
  type RecordingSnapshot,
} from "../../packages/data-model/src";
import type { Env } from "../../worker/src/types";

type BindingValue = string | number | null;

const normalize = (value: unknown): BindingValue => {
  if (value === undefined) {
    return null;
  }
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  return value as BindingValue;
};

class TestStatement {
  #database: DatabaseSync;
  #sql: string;
  #values: BindingValue[];

  constructor(
    database: DatabaseSync,
    sql: string,
    values: BindingValue[] = [],
  ) {
    this.#database = database;
    this.#sql = sql;
    this.#values = values;
  }

  bind(...values: unknown[]): TestStatement {
    return new TestStatement(this.#database, this.#sql, values.map(normalize));
  }

  async first(columnName?: string): Promise<unknown> {
    const row = this.#database.prepare(this.#sql).get(...this.#values);
    if (!row) {
      return null;
    }
    const plain = { ...row };
    return columnName ? plain[columnName] : plain;
  }

  async all(): Promise<{
    results: Record<string, unknown>[];
    success: true;
    meta: Record<string, unknown>;
  }> {
    const rows = this.#database
      .prepare(this.#sql)
      .all(...this.#values)
      .map((row) => ({ ...row }));
    return {
      results: rows,
      success: true,
      meta: {},
    };
  }

  async run(): Promise<{
    results: unknown[];
    success: true;
    meta: { changes: number; last_row_id: number };
  }> {
    const result = this.#database.prepare(this.#sql).run(...this.#values);
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(result.changes),
        last_row_id: Number(result.lastInsertRowid),
      },
    };
  }
}

export class TestD1 {
  readonly sqlite: DatabaseSync;

  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.sqlite.exec("PRAGMA foreign_keys = ON;");
    const migrationDirectory = resolve(process.cwd(), "database/migrations");
    for (const migration of readdirSync(migrationDirectory)
      .filter((name) => name.endsWith(".sql"))
      .sort()) {
      this.sqlite.exec(
        readFileSync(resolve(migrationDirectory, migration), "utf8"),
      );
    }
  }

  prepare(sql: string): TestStatement {
    return new TestStatement(this.sqlite, sql);
  }

  async batch(statements: TestStatement[]): Promise<unknown[]> {
    return Promise.all(statements.map((statement) => statement.run()));
  }

  async exec(sql: string): Promise<unknown> {
    this.sqlite.exec(sql);
    return { count: 0, duration: 0 };
  }
}

interface StoredObject {
  bytes: Uint8Array;
  etag: string;
  httpMetadata: R2HTTPMetadata;
  customMetadata: Record<string, string>;
  uploaded: Date;
}

const toBytes = async (
  value: Blob | ArrayBuffer | ArrayBufferView | string,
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

export class TestR2 {
  readonly objects = new Map<string, StoredObject>();
  failDeletes = false;
  failPutSuffix: string | null = null;

  async put(
    key: string,
    value: Blob | ArrayBuffer | ArrayBufferView | string,
    options: R2PutOptions = {},
  ): Promise<R2Object> {
    if (this.failPutSuffix && key.endsWith(this.failPutSuffix)) {
      throw new Error("Simulated R2 put failure");
    }
    const bytes = await toBytes(value);
    const digest = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
    const etag = Array.from(new Uint8Array(digest), (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join("");
    const httpMetadata =
      options.httpMetadata instanceof Headers
        ? {}
        : (options.httpMetadata ?? {});
    const stored: StoredObject = {
      bytes,
      etag: `"${etag}"`,
      httpMetadata,
      customMetadata: options.customMetadata ?? {},
      uploaded: new Date(),
    };
    this.objects.set(key, stored);
    return {
      key,
      version: "",
      size: bytes.byteLength,
      etag: stored.etag,
      httpEtag: stored.etag,
      checksums: { toJSON: () => ({}) },
      uploaded: stored.uploaded,
      httpMetadata: stored.httpMetadata,
      customMetadata: stored.customMetadata,
      storageClass: "Standard",
      writeHttpMetadata: () => {},
    } as unknown as R2Object;
  }

  async get(key: string): Promise<R2ObjectBody | null> {
    const stored = this.objects.get(key);
    if (!stored) {
      return null;
    }
    const bytes = stored.bytes;
    const response = new Response(
      bytes.buffer.slice(
        bytes.byteOffset,
        bytes.byteOffset + bytes.byteLength,
      ) as ArrayBuffer,
    );
    return {
      key,
      version: "",
      size: bytes.byteLength,
      etag: stored.etag,
      httpEtag: stored.etag,
      checksums: { toJSON: () => ({}) },
      uploaded: stored.uploaded,
      httpMetadata: stored.httpMetadata,
      customMetadata: stored.customMetadata,
      storageClass: "Standard",
      body: response.body,
      bodyUsed: false,
      writeHttpMetadata: () => {},
      arrayBuffer: async () =>
        bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        ),
      bytes: async () => bytes,
      text: async () => new TextDecoder().decode(bytes),
      json: async <T>() => JSON.parse(new TextDecoder().decode(bytes)) as T,
      blob: async () =>
        new Blob([
          bytes.buffer.slice(
            bytes.byteOffset,
            bytes.byteOffset + bytes.byteLength,
          ) as ArrayBuffer,
        ]),
    } as unknown as R2ObjectBody;
  }

  async delete(key: string): Promise<void> {
    if (this.failDeletes) {
      throw new Error("Simulated R2 delete failure");
    }
    this.objects.delete(key);
  }

  async head(key: string): Promise<R2Object | null> {
    return this.get(key);
  }
}

const shellHtml = `<!doctype html>
<html>
  <head>
    <title>Work | Doodlebook</title>
    <meta name="description" content="Default description" />
  </head>
  <body><div data-work-detail></div></body>
</html>`;

const assetFetcher = {
  async fetch(input: RequestInfo | URL): Promise<Response> {
    const request = input instanceof Request ? input : new Request(input);
    const path = new URL(request.url).pathname;

    if (path === "/works/index.html") {
      return new Response(shellHtml, {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }

    if (path === "/404.html") {
      return new Response("<h1>Not found</h1>", {
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }

    return new Response("static asset", {
      headers: { "content-type": "text/plain; charset=utf-8" },
    });
  },
};

export interface TestWorkerContext {
  env: Env;
  d1: TestD1;
  r2: TestR2;
}

export const createTestWorkerContext = (
  overrides: Partial<Env> = {},
): TestWorkerContext => {
  const d1 = new TestD1();
  const r2 = new TestR2();
  const env = {
    DB: d1 as unknown as D1Database,
    BUCKET: r2 as unknown as R2Bucket,
    ASSETS: assetFetcher,
    ENVIRONMENT: "test",
    ALLOW_DEV_ADMIN: "true",
    EMAIL_ENCRYPTION_KEY: "test-email-encryption-secret",
    PUBLIC_APP_URL: "https://draw.example",
    PUBLIC_API_ALLOWED_ORIGINS: "https://blog.example",
    EMBED_ALLOWED_ORIGINS: "https://blog.example",
    ...overrides,
  } satisfies Env;
  return { env, d1, r2 };
};

export const createRecording = (
  strokeCount = 1,
  snapshots: RecordingSnapshot[] = [],
): Recording => {
  const events: DrawingEvent[] = [];
  let time = 0;

  for (let index = 0; index < strokeCount; index += 1) {
    const historyFrom = Math.max(0, events.length === 0 ? 0 : index);
    const strokeId = `stroke-${index + 1}`;
    time += 5;
    events.push({
      type: "stroke_start",
      time,
      strokeId,
      tool: index % 3 === 2 ? "eraser" : "pen",
      color: index % 3 === 2 ? "#171717" : "#1a73e8",
      size: index % 3 === 2 ? 20 : 3,
      point: {
        x: 0.1 + (index % 5) * 0.08,
        y: 0.2 + (index % 4) * 0.06,
        time,
        pressure: 0.5,
      },
      historyFrom,
      historyTo: historyFrom,
    });
    time += 8;
    events.push({
      type: "stroke_points",
      time,
      strokeId,
      points: [
        {
          x: 0.3 + (index % 5) * 0.08,
          y: 0.4 + (index % 4) * 0.06,
          time,
          pressure: 0.7,
        },
      ],
      historyFrom,
      historyTo: historyFrom,
    });
    time += 5;
    events.push({
      type: "stroke_end",
      time,
      strokeId,
      historyFrom,
      historyTo: index + 1,
    });
  }

  return {
    version: RECORDING_VERSION,
    canvas: {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
    },
    duration: time,
    events,
    snapshots,
  };
};

const pngBytes = Uint8Array.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]);
const webpBytes = Uint8Array.from([82, 73, 70, 70, 0, 0, 0, 0, 87, 69, 66, 80]);

export interface CreateFormOptions {
  nickname?: string;
  email?: string;
  website?: string;
  title?: string;
  description?: string;
  recording?: Recording;
}

export const createWorkFormData = (
  options: CreateFormOptions = {},
): FormData => {
  const form = new FormData();
  const recording = options.recording ?? createRecording();
  form.set("nickname", options.nickname ?? "Tester");
  form.set("email", options.email ?? "tester@example.com");
  form.set("website", options.website ?? "");
  form.set("title", options.title ?? "Test doodle");
  form.set("description", options.description ?? "A small memory.");
  form.set(
    "original",
    new Blob([pngBytes], { type: "image/png" }),
    "original.png",
  );
  form.set(
    "thumbnail",
    new Blob([webpBytes], { type: "image/webp" }),
    "thumbnail.webp",
  );
  form.set(
    "shareCard",
    new Blob([pngBytes], { type: "image/png" }),
    "share-card.png",
  );
  form.set("recording", JSON.stringify(recording));
  form.set("snapshotIndex", JSON.stringify(recording.snapshots));

  for (const [index] of recording.snapshots.entries()) {
    form.set(
      `snapshot-${index}`,
      new Blob([pngBytes], { type: "image/png" }),
      `snapshot-${index + 1}.png`,
    );
  }

  return form;
};

export const createWorkRequest = (options: CreateFormOptions = {}): Request =>
  new Request("https://draw.example/api/works", {
    method: "POST",
    body: createWorkFormData(options),
    headers: {
      "cf-connecting-ip": "203.0.113.10",
      "user-agent": "Doodlebook test browser",
    },
  });

export const parseSuccess = async <T>(response: Response): Promise<T> => {
  const body = (await response.json()) as {
    ok: true;
    data: T;
  };
  return body.data;
};
