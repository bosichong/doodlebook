import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";

const normalizeValue = (value) => {
  if (value === undefined) {
    return null;
  }

  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }

  return value;
};

class LocalD1PreparedStatement {
  #database;
  #sql;
  #values;

  constructor(database, sql, values = []) {
    this.#database = database;
    this.#sql = sql;
    this.#values = values;
  }

  bind(...values) {
    return new LocalD1PreparedStatement(
      this.#database,
      this.#sql,
      values.map(normalizeValue),
    );
  }

  async first(columnName) {
    const statement = this.#database.prepare(this.#sql);
    const row = statement.get(...this.#values);

    if (!row) {
      return null;
    }

    const plainRow = { ...row };
    return columnName ? (plainRow[columnName] ?? null) : plainRow;
  }

  async all() {
    const statement = this.#database.prepare(this.#sql);
    return {
      results: statement.all(...this.#values).map((row) => ({ ...row })),
      success: true,
      meta: {},
    };
  }

  async run() {
    const statement = this.#database.prepare(this.#sql);
    const result = statement.run(...this.#values);
    return {
      results: [],
      success: true,
      meta: {
        changes: Number(result.changes),
        last_row_id: Number(result.lastInsertRowid),
      },
    };
  }

  async raw(options = {}) {
    const result = await this.all();
    const rows = result.results.map((row) => Object.values(row));
    return options.columnNames
      ? [Object.keys(result.results[0] ?? {}), ...rows]
      : rows;
  }
}

export class LocalD1Database {
  #database;

  constructor(databasePath, migrations) {
    mkdirSync(dirname(databasePath), { recursive: true });
    this.#database = new DatabaseSync(databasePath);
    this.#database.exec("PRAGMA journal_mode = WAL;");
    this.#database.exec("PRAGMA foreign_keys = ON;");
    const versionRow = this.#database.prepare("PRAGMA user_version").get();
    let version = Number(versionRow.user_version ?? 0);
    for (const [index, migration] of migrations.entries()) {
      const targetVersion = index + 1;
      if (version < targetVersion) {
        this.#database.exec(
          `BEGIN; ${migration}; PRAGMA user_version = ${targetVersion}; COMMIT;`,
        );
        version = targetVersion;
      }
    }
  }

  prepare(sql) {
    return new LocalD1PreparedStatement(this.#database, sql);
  }

  async batch(statements) {
    return Promise.all(statements.map((statement) => statement.run()));
  }

  async exec(sql) {
    this.#database.exec(sql);
    return { count: 0, duration: 0 };
  }

  close() {
    this.#database.close();
  }
}

const bytesFromInput = async (value) => {
  if (typeof value === "string") {
    return new TextEncoder().encode(value);
  }

  if (value instanceof Blob) {
    return new Uint8Array(await value.arrayBuffer());
  }

  if (value instanceof ArrayBuffer) {
    return new Uint8Array(value);
  }

  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }

  throw new TypeError("Unsupported R2 object body.");
};

export class LocalR2Bucket {
  #objects = new Map();
  #root;

  constructor(root) {
    this.#root = resolve(root);
    mkdirSync(this.#root, { recursive: true });
  }

  #paths(key) {
    const dataPath = resolve(this.#root, key);

    if (
      dataPath !== this.#root &&
      !dataPath.startsWith(`${this.#root}${sep}`)
    ) {
      throw new Error("Invalid local R2 key.");
    }

    return {
      dataPath,
      metadataPath: `${dataPath}.meta.json`,
    };
  }

  async put(key, value, options = {}) {
    const bytes = await bytesFromInput(value);
    const digest = createHash("sha256").update(bytes).digest("hex");
    const stored = {
      bytes,
      etag: `"${digest}"`,
      httpMetadata: options.httpMetadata ?? {},
      customMetadata: options.customMetadata ?? {},
      uploaded: new Date(),
      key,
    };
    this.#objects.set(key, stored);
    const paths = this.#paths(key);
    mkdirSync(dirname(paths.dataPath), { recursive: true });
    writeFileSync(paths.dataPath, bytes);
    writeFileSync(
      paths.metadataPath,
      JSON.stringify({
        etag: stored.etag,
        httpMetadata: stored.httpMetadata,
        customMetadata: stored.customMetadata,
        uploaded: stored.uploaded.toISOString(),
      }),
    );
    return stored;
  }

  async get(key) {
    let stored = this.#objects.get(key);
    if (!stored) {
      const paths = this.#paths(key);
      if (!existsSync(paths.dataPath) || !existsSync(paths.metadataPath)) {
        return null;
      }
      const metadata = JSON.parse(readFileSync(paths.metadataPath, "utf8"));
      stored = {
        bytes: new Uint8Array(readFileSync(paths.dataPath)),
        etag: metadata.etag,
        httpMetadata: metadata.httpMetadata ?? {},
        customMetadata: metadata.customMetadata ?? {},
        uploaded: new Date(metadata.uploaded),
        key,
      };
      this.#objects.set(key, stored);
    }
    if (!stored) {
      return null;
    }

    const bytes = stored.bytes;
    const response = new Response(bytes);
    return {
      ...stored,
      size: bytes.byteLength,
      body: response.body,
      async arrayBuffer() {
        return bytes.buffer.slice(
          bytes.byteOffset,
          bytes.byteOffset + bytes.byteLength,
        );
      },
      async bytes() {
        return bytes;
      },
      async text() {
        return new TextDecoder().decode(bytes);
      },
      async json() {
        return JSON.parse(new TextDecoder().decode(bytes));
      },
    };
  }

  async delete(key) {
    this.#objects.delete(key);
    const paths = this.#paths(key);
    rmSync(paths.dataPath, { force: true });
    rmSync(paths.metadataPath, { force: true });
  }

  async head(key) {
    return (await this.get(key)) ?? null;
  }
}

export const createLocalData = (root) => {
  const databasePath = resolve(root, ".wrangler/dev/doodlebook.sqlite");
  const migrationDirectory = resolve(root, "database/migrations");
  const migrations = readdirSync(migrationDirectory)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => readFileSync(resolve(migrationDirectory, name), "utf8"));
  return {
    database: new LocalD1Database(databasePath, migrations),
    bucket: new LocalR2Bucket(resolve(root, ".wrangler/dev/r2")),
  };
};
