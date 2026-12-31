import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, expect, it } from "vitest";
import { createLocalData, LocalR2Bucket } from "../../worker/dev-data.mjs";
import {
  createLocalRequest,
  readRequestBody,
} from "../../worker/local-runtime.mjs";

const temporaryDirectories: string[] = [];

const createTemporaryDirectory = (): string => {
  const directory = mkdtempSync(join(tmpdir(), "doodlebook-runtime-"));
  temporaryDirectories.push(directory);
  return directory;
};

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("self-hosted runtime", () => {
  it("bounds request buffering and normalizes proxy addresses", async () => {
    const oversizedStream = Readable.from([
      Buffer.alloc(8),
    ]) as unknown as Parameters<typeof readRequestBody>[0];
    Object.defineProperty(oversizedStream, "method", { value: "POST" });
    Object.defineProperty(oversizedStream, "headers", { value: {} });
    await expect(readRequestBody(oversizedStream, 4)).resolves.toBe(
      "too-large",
    );

    const incoming = {
      url: "/api/works?draft=1",
      method: "POST",
      headers: {
        host: "public.example",
        "x-forwarded-for": "198.51.100.1, 203.0.113.8",
        "x-forwarded-host": "draw.example",
        "x-forwarded-proto": "https",
        "cf-connecting-ip": "192.0.2.99",
      },
      socket: { remoteAddress: "::ffff:198.51.100.4" },
    } as unknown as Parameters<typeof createLocalRequest>[0];

    const direct = createLocalRequest(incoming, undefined, 8787);
    expect(direct.request.url).toBe("http://public.example/api/works?draft=1");
    expect(direct.request.headers.get("cf-connecting-ip")).toBe("198.51.100.4");
    expect(direct.request.headers.get("x-forwarded-for")).toBe("198.51.100.4");

    const proxied = createLocalRequest(incoming, undefined, 8787, {
      trustProxy: true,
    });
    expect(proxied.request.url).toBe("https://draw.example/api/works?draft=1");
    expect(proxied.request.headers.get("cf-connecting-ip")).toBe("203.0.113.8");
  });

  it("applies migrations to existing databases and reads R2 from disk without an in-memory cache", async () => {
    const directory = createTemporaryDirectory();
    const databasePath = join(directory, "doodlebook.sqlite");
    const legacy = new DatabaseSync(databasePath);
    legacy.exec(`
      CREATE TABLE system_settings (
        id TEXT PRIMARY KEY CHECK (id = 'global'),
        submission_enabled INTEGER NOT NULL DEFAULT 1,
        turnstile_enabled INTEGER NOT NULL DEFAULT 0,
        submission_cooldown_ms INTEGER NOT NULL DEFAULT 30000,
        max_recording_bytes INTEGER NOT NULL DEFAULT 2097152,
        max_image_bytes INTEGER NOT NULL DEFAULT 3145728,
        gallery_page_size INTEGER NOT NULL DEFAULT 20,
        canvas_width INTEGER NOT NULL DEFAULT 640,
        canvas_height INTEGER NOT NULL DEFAULT 480,
        page_title TEXT NOT NULL DEFAULT 'Doodlebook',
        project_id TEXT NOT NULL DEFAULT 'doodlebook',
        page_width INTEGER NOT NULL DEFAULT 680,
        accent_color TEXT NOT NULL DEFAULT '#557694',
        border_color TEXT NOT NULL DEFAULT '#546474',
        home_eyebrow TEXT NOT NULL DEFAULT '',
        home_title TEXT NOT NULL DEFAULT '',
        home_lead TEXT NOT NULL DEFAULT '',
        page_copy TEXT NOT NULL DEFAULT '{}',
        gallery_eyebrow TEXT NOT NULL DEFAULT '',
        gallery_heading TEXT NOT NULL DEFAULT '',
        gallery_lead TEXT NOT NULL DEFAULT '',
        gallery_title TEXT NOT NULL DEFAULT '',
        gallery_description TEXT NOT NULL DEFAULT '',
        updated_at INTEGER NOT NULL
      );
      INSERT INTO system_settings (id, page_title, updated_at)
      VALUES ('global', 'Legacy title', 1);
      CREATE TABLE admin_sessions (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        expires_at INTEGER NOT NULL
      );
    `);
    legacy.close();

    const data = createLocalData(resolve(process.cwd()), directory);
    const settings = await data.database
      .prepare(
        "SELECT page_title, page_width, embed_allowed_origins FROM system_settings WHERE id = 'global'",
      )
      .first<{
        page_title: string;
        page_width: number;
        embed_allowed_origins: string | null;
      }>();
    expect(settings).toMatchObject({
      page_title: "Legacy title",
      page_width: 700,
      embed_allowed_origins: null,
    });

    const sessionColumns = await data.database
      .prepare("PRAGMA table_info(admin_sessions)")
      .all<{ name: string }>();
    expect(sessionColumns.results.map((column) => column.name)).toContain(
      "credential_version",
    );
    const applied = await data.database
      .prepare("SELECT name FROM schema_migrations ORDER BY name")
      .all<{ name: string }>();
    expect(applied.results.map((row) => row.name)).toEqual([
      "0001_admin_login_rate_limit.sql",
      "0002_system_settings_embed_origins.sql",
      "0003_default_page_width_700.sql",
      "0004_admin_session_credentials.sql",
      "0005_request_rate_limits.sql",
      "0006_standalone_site_setting.sql",
      "0007_default_locale_setting.sql",
      "0008_gallery_page_size_default_9.sql",
      "0009_max_description_length.sql",
      "0010_embed_theme_setting.sql",
      "0011_host_embed_url.sql",
      "0012_moderation.sql",
      "0013_drop_default_locale.sql",
      "0014_drop_embed_theme.sql",
    ]);
    await data.database
      .prepare(
        "UPDATE system_settings SET embed_allowed_origins = ? WHERE id = 'global'",
      )
      .bind("https://embed.example")
      .run();
    data.database.close();

    const reopenedData = createLocalData(resolve(process.cwd()), directory);
    const preservedSettings = await reopenedData.database
      .prepare(
        "SELECT embed_allowed_origins FROM system_settings WHERE id = 'global'",
      )
      .first<{ embed_allowed_origins: string }>();
    expect(preservedSettings?.embed_allowed_origins).toBe(
      "https://embed.example",
    );
    reopenedData.database.close();

    const firstBucket = new LocalR2Bucket(join(directory, "r2"));
    await firstBucket.put("doodlebook/test.txt", "persisted");
    const reopenedBucket = new LocalR2Bucket(join(directory, "r2"));
    const object = await reopenedBucket.get("doodlebook/test.txt");
    expect(await object?.text()).toBe("persisted");
    expect((await reopenedBucket.head("doodlebook/test.txt"))?.size).toBe(9);
  });
});
