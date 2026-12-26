import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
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

  constructor(databasePath, schema, migrations = []) {
    mkdirSync(dirname(databasePath), { recursive: true });
    this.#database = new DatabaseSync(databasePath);
    this.#database.exec("PRAGMA journal_mode = WAL;");
    this.#database.exec("PRAGMA foreign_keys = ON;");
    this.#database.exec(schema);
    this.#database.exec(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at INTEGER NOT NULL
      )`,
    );
    const settingsColumns = this.#database
      .prepare("PRAGMA table_info(system_settings)")
      .all();
    const hasEmbedColumn = settingsColumns.some(
      (column) => column.name === "embed_allowed_origins",
    );

    // A database created from the current schema already includes the first two
    // migrations. Existing databases without the column still run 0002.
    if (hasEmbedColumn) {
      const markApplied = this.#database.prepare(
        `INSERT OR IGNORE INTO schema_migrations (name, applied_at)
         VALUES (?, ?)`,
      );
      markApplied.run("0001_admin_login_rate_limit.sql", Date.now());
      markApplied.run("0002_system_settings_embed_origins.sql", Date.now());
    }

    const appliedRows = this.#database
      .prepare("SELECT name FROM schema_migrations")
      .all();
    const applied = new Set(appliedRows.map((row) => row.name));

    for (const migration of migrations) {
      if (applied.has(migration.name)) {
        continue;
      }

      this.#database.exec("BEGIN IMMEDIATE");
      try {
        this.#database.exec(migration.sql);
        this.#database
          .prepare(
            `INSERT INTO schema_migrations (name, applied_at)
             VALUES (?, ?)`,
          )
          .run(migration.name, Date.now());
        this.#database.exec("COMMIT");
      } catch (error) {
        this.#database.exec("ROLLBACK");
        throw new Error(`Migration ${migration.name} failed: ${String(error)}`);
      }
    }
  }

  prepare(sql) {
    return new LocalD1PreparedStatement(this.#database, sql);
  }

  async batch(statements) {
    this.#database.exec("BEGIN IMMEDIATE");
    try {
      const results = [];
      for (const statement of statements) {
        results.push(await statement.run());
      }
      this.#database.exec("COMMIT");
      return results;
    } catch (error) {
      this.#database.exec("ROLLBACK");
      throw error;
    }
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
    const paths = this.#paths(key);
    if (!existsSync(paths.dataPath) || !existsSync(paths.metadataPath)) {
      return null;
    }

    const metadata = JSON.parse(readFileSync(paths.metadataPath, "utf8"));
    const stored = {
      bytes: new Uint8Array(readFileSync(paths.dataPath)),
      etag: metadata.etag,
      httpMetadata: metadata.httpMetadata ?? {},
      customMetadata: metadata.customMetadata ?? {},
      uploaded: new Date(metadata.uploaded),
      key,
    };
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
    const paths = this.#paths(key);
    rmSync(paths.dataPath, { force: true });
    rmSync(paths.metadataPath, { force: true });
  }

  async head(key) {
    const paths = this.#paths(key);
    if (!existsSync(paths.dataPath) || !existsSync(paths.metadataPath)) {
      return null;
    }
    const metadata = JSON.parse(readFileSync(paths.metadataPath, "utf8"));
    return {
      key,
      size: statSync(paths.dataPath).size,
      etag: metadata.etag,
      httpMetadata: metadata.httpMetadata ?? {},
      customMetadata: metadata.customMetadata ?? {},
      uploaded: new Date(metadata.uploaded),
    };
  }
}

export const createLocalData = (
  root,
  dataRoot = resolve(root, ".wrangler/dev"),
) => {
  const databasePath = resolve(dataRoot, "doodlebook.sqlite");
  const schema = readFileSync(resolve(root, "database/schema.sql"), "utf8");
  const migrationsDirectory = resolve(root, "database/migrations");
  const migrations = readdirSync(migrationsDirectory)
    .filter((name) => name.endsWith(".sql"))
    .sort()
    .map((name) => ({
      name,
      sql: readFileSync(resolve(migrationsDirectory, name), "utf8"),
    }));
  return {
    database: new LocalD1Database(databasePath, schema, migrations),
    bucket: new LocalR2Bucket(resolve(dataRoot, "r2")),
  };
};
