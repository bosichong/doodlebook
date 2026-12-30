import type {
  AdminStats,
  BackupWork,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import type { Db, Document, Filter, UpdateFilter } from "mongodb";
import type {
  AdminSessionRow,
  AuditLogFilter,
  AuditLogRow,
  DataStore,
  LoginAttemptRow,
  NewAdminSessionRow,
  NewAuditLogRow,
  RateLimitRow,
  SettingsRow,
  WorkContentUpdate,
  WorkRow,
  CreateWorkRow,
} from "../src/platform/types.ts";

export interface MongoStoreOptions {
  database: Db;
  gridFsBucket?: string;
}

type WorkDoc = {
  _id: string;
  title: string;
  description: string;
  nickname: string;
  website: string;
  email_encrypted: string | null;
  image_key: string;
  thumbnail_key: string;
  share_key: string;
  recording_key: string;
  snapshot_key: string | null;
  like_count: number;
  canvas_width: number;
  canvas_height: number;
  duration: number;
  status: WorkStatus;
  created_at: number;
  updated_at: number;
};

type AuditDoc = {
  _id: number;
  operation: string;
  work_id: string | null;
  actor: string;
  created_at: number;
  result: string;
  details: string | null;
};

type SettingsDoc = SettingsRow & { _id: string };

const isDuplicateKeyError = (error: unknown): boolean =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

const escapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/gu, "\\$&");

const settingsToDoc = (
  settings: SystemSettings,
  updatedAt: number,
): SettingsDoc => ({
  _id: "global",
  submission_enabled: settings.submissionEnabled ? 1 : 0,
  turnstile_enabled: settings.turnstileEnabled ? 1 : 0,
  moderation_enabled: settings.moderationEnabled ? 1 : 0,
  standalone_site_enabled: settings.standaloneSiteEnabled ? 1 : 0,
  host_embed_url: settings.hostEmbedUrl,
  default_locale: settings.defaultLocale,
  submission_cooldown_ms: settings.submissionCooldownMs,
  max_recording_bytes: settings.maxRecordingBytes,
  max_image_bytes: settings.maxImageBytes,
  max_description_length: settings.maxDescriptionLength,
  gallery_page_size: settings.galleryPageSize,
  canvas_width: settings.canvasWidth,
  canvas_height: settings.canvasHeight,
  page_title: settings.pageTitle,
  page_width: settings.pageWidth,
  embed_allowed_origins: settings.embedAllowedOrigins,
  accent_color: settings.accentColor,
  border_color: settings.borderColor,
  embed_theme: settings.embedTheme,
  home_eyebrow: settings.homeEyebrow,
  home_title: settings.homeTitle,
  home_lead: settings.homeLead,
  page_copy: JSON.stringify(settings.pageCopy),
  gallery_eyebrow: settings.galleryEyebrow,
  gallery_heading: settings.galleryHeading,
  gallery_lead: settings.galleryLead,
  gallery_title: settings.galleryTitle,
  gallery_description: settings.galleryDescription,
  updated_at: updatedAt,
});

const docToWorkRow = (doc: WorkDoc, liked?: boolean): WorkRow => ({
  id: doc._id,
  title: doc.title,
  description: doc.description,
  nickname: doc.nickname,
  website: doc.website,
  email_encrypted: doc.email_encrypted ?? null,
  image_key: doc.image_key,
  thumbnail_key: doc.thumbnail_key,
  share_key: doc.share_key ?? "",
  recording_key: doc.recording_key,
  snapshot_key: doc.snapshot_key ?? null,
  like_count: doc.like_count ?? 0,
  canvas_width: doc.canvas_width,
  canvas_height: doc.canvas_height,
  duration: doc.duration,
  status: doc.status,
  created_at: doc.created_at,
  updated_at: doc.updated_at,
  ...(liked === undefined ? {} : { liked: liked ? 1 : 0 }),
});

const docToAuditRow = (doc: AuditDoc): AuditLogRow => ({
  id: doc._id,
  operation: doc.operation,
  work_id: doc.work_id ?? null,
  actor: doc.actor,
  created_at: doc.created_at,
  result: doc.result,
  details: doc.details ?? null,
});

const auditFilterToMongo = (filter: AuditLogFilter): Filter<AuditDoc> => {
  const clauses: Filter<AuditDoc>[] = [];
  const operation = filter.operation?.trim();
  if (operation && operation !== "all") {
    clauses.push({ operation });
  }
  const query = filter.query?.trim().slice(0, 200);
  if (query) {
    const pattern = new RegExp(escapeRegex(query), "iu");
    clauses.push({
      $or: [
        { operation: pattern },
        { actor: pattern },
        { work_id: pattern },
        { details: pattern },
      ],
    });
  }
  if (typeof filter.from === "number") {
    clauses.push({ created_at: { $gte: filter.from } });
  }
  if (typeof filter.to === "number") {
    clauses.push({ created_at: { $lte: filter.to } });
  }
  return clauses.length === 0 ? {} : { $and: clauses };
};

export const createMongoDataStore = (db: Db): DataStore => {
  const works = db.collection<WorkDoc>("works");
  const likes = db.collection<{
    work_id: string;
    ip_hash: string;
    created_at: number;
  }>("work_likes");
  const auditLogs = db.collection<AuditDoc>("audit_logs");
  const counters = db.collection<{ _id: string; seq: number }>("counters");
  const settings = db.collection<SettingsDoc>("system_settings");
  const sessions = db.collection<{
    _id: string;
    email: string;
    credential_version: string;
    created_at: number;
    expires_at: number;
  }>("admin_sessions");
  const loginAttempts = db.collection<{
    _id: string;
    failed_count: number;
    window_started_at: number;
  }>("admin_login_attempts");
  const rateLimits = db.collection<{
    _id: string;
    hits: number;
    expires_at: number;
  }>("request_rate_limits");

  const likedWorkIds = async (
    workIds: string[],
    viewerIpHash: string,
  ): Promise<Set<string>> => {
    if (workIds.length === 0) {
      return new Set();
    }
    const rows = await likes
      .find(
        { work_id: { $in: workIds }, ip_hash: viewerIpHash },
        { projection: { _id: 0, work_id: 1 } },
      )
      .toArray();
    return new Set(rows.map((row) => row.work_id));
  };

  const listWorkIds = async (): Promise<string[]> => {
    const ids = await works.distinct("_id");
    return ids.map((id) => String(id));
  };

  const saveSettings = async (
    next: SystemSettings,
    updatedAt: number,
  ): Promise<void> => {
    await settings.replaceOne(
      { _id: "global" },
      settingsToDoc(next, updatedAt),
      {
        upsert: true,
      },
    );
  };

  const store: DataStore = {
    ping: async () => {
      await db.command({ ping: 1 });
    },

    getWork: async (id: string): Promise<WorkRow | null> => {
      const doc = await works.findOne({ _id: id });
      return doc ? docToWorkRow(doc) : null;
    },

    getPublishedWork: async (
      id: string,
      viewerIpHash?: string,
    ): Promise<WorkRow | null> => {
      const doc = await works.findOne({ _id: id, status: "published" });
      if (!doc) {
        return null;
      }
      if (!viewerIpHash) {
        return docToWorkRow(doc);
      }
      const liked = await likes.findOne(
        { work_id: id, ip_hash: viewerIpHash },
        { projection: { _id: 1 } },
      );
      return docToWorkRow(doc, Boolean(liked));
    },

    listPublishedWorks: async ({ limit, cursor, viewerIpHash }) => {
      const filter: Filter<WorkDoc> = { status: "published" };
      if (cursor) {
        filter.$or = [
          { created_at: { $lt: cursor.createdAt } },
          { created_at: cursor.createdAt, _id: { $lt: cursor.id } },
        ];
      }
      const docs = await works
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .limit(limit + 1)
        .toArray();
      const liked = await likedWorkIds(
        docs.map((doc) => doc._id),
        viewerIpHash,
      );
      return docs.map((doc) => docToWorkRow(doc, liked.has(doc._id)));
    },

    listAdminWorks: async ({ limit, cursor, status, query }) => {
      const clauses: Filter<WorkDoc>[] = [];
      if (status && status !== "all") {
        clauses.push({ status });
      }
      if (query?.trim()) {
        const pattern = new RegExp(escapeRegex(query.trim()), "iu");
        clauses.push({
          $or: [
            { title: pattern },
            { nickname: pattern },
            { description: pattern },
          ],
        });
      }
      if (cursor) {
        clauses.push({
          $or: [
            { created_at: { $lt: cursor.createdAt } },
            { created_at: cursor.createdAt, _id: { $lt: cursor.id } },
          ],
        });
      }
      const filter: Filter<WorkDoc> =
        clauses.length === 0 ? {} : { $and: clauses };
      const docs = await works
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .limit(limit + 1)
        .toArray();
      return docs.map((doc) => docToWorkRow(doc));
    },

    insertWork: async (work: CreateWorkRow): Promise<void> => {
      await works.insertOne({
        _id: work.id,
        title: work.title,
        description: work.description,
        nickname: work.nickname,
        website: work.website,
        email_encrypted: work.emailEncrypted,
        image_key: work.imageKey,
        thumbnail_key: work.thumbnailKey,
        share_key: "",
        recording_key: work.recordingKey,
        snapshot_key: null,
        like_count: 0,
        canvas_width: work.canvasWidth,
        canvas_height: work.canvasHeight,
        duration: work.duration,
        status: "published",
        created_at: work.createdAt,
        updated_at: work.createdAt,
      });
    },

    updateWorkStatus: async (
      id: string,
      status: WorkStatus,
      updatedAt: number,
    ): Promise<void> => {
      await works.updateOne(
        { _id: id },
        { $set: { status, updated_at: updatedAt } },
      );
    },

    updateWorkContent: async (
      id: string,
      input: WorkContentUpdate,
      updatedAt: number,
    ): Promise<void> => {
      await works.updateOne(
        { _id: id },
        {
          $set: {
            title: input.title,
            description: input.description,
            nickname: input.nickname,
            website: input.website,
            updated_at: updatedAt,
          },
        },
      );
    },

    getWorkStats: async (startOfDay: number): Promise<AdminStats> => {
      const [total, published, pending, hidden, deleted, today] =
        await Promise.all([
          works.countDocuments({}),
          works.countDocuments({ status: "published" }),
          works.countDocuments({ status: "pending" }),
          works.countDocuments({ status: "hidden" }),
          works.countDocuments({ status: "deleted" }),
          works.countDocuments({ created_at: { $gte: startOfDay } }),
        ]);
      return { total, published, pending, hidden, deleted, today };
    },

    addWorkLike: async (
      workId: string,
      ipHash: string,
      createdAt: number,
    ): Promise<boolean> => {
      try {
        await likes.insertOne({
          work_id: workId,
          ip_hash: ipHash,
          created_at: createdAt,
        });
      } catch (error) {
        if (isDuplicateKeyError(error)) {
          return false;
        }
        throw error;
      }
      const likeCount = await likes.countDocuments({ work_id: workId });
      await works.updateOne(
        { _id: workId },
        { $set: { like_count: likeCount } },
      );
      return true;
    },

    countWorkLikes: async (workId: string): Promise<number> =>
      likes.countDocuments({ work_id: workId }),

    getSettingsRow: async (): Promise<SettingsRow | null> => {
      const doc = await settings.findOne({ _id: "global" });
      if (!doc) {
        return null;
      }
      const { _id: _ignored, ...row } = doc;
      return row;
    },

    saveSettings,

    insertAuditLog: async (row: NewAuditLogRow): Promise<number> => {
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const counter = await counters.findOneAndUpdate(
          { _id: "audit_logs" },
          { $inc: { seq: 1 } },
          { upsert: true, returnDocument: "after" },
        );
        const id = counter?.seq ?? 0;
        try {
          await auditLogs.insertOne({ _id: id, ...row });
          return id;
        } catch (error) {
          if (!isDuplicateKeyError(error)) {
            throw error;
          }
        }
      }
      throw new Error("Could not allocate an audit log id.");
    },

    updateAuditLog: async (
      id: number,
      result: string,
      details: string | null,
    ): Promise<void> => {
      const update: UpdateFilter<AuditDoc> = {
        $set: details === null ? { result } : { result, details },
      };
      await auditLogs.updateOne({ _id: id }, update);
    },

    listAuditLogs: async ({ limit, beforeId, filter }) => {
      const query: Filter<AuditDoc> = auditFilterToMongo(filter);
      const combined: Filter<AuditDoc>[] = [query];
      if (beforeId) {
        combined.push({ _id: { $lt: beforeId } });
      }
      const docs = await auditLogs
        .find(combined.length === 1 ? query : { $and: combined })
        .sort({ _id: -1 })
        .limit(limit)
        .toArray();
      return docs.map(docToAuditRow);
    },

    listAuditLogsAsc: async ({ limit, filter }) => {
      const docs = await auditLogs
        .find(auditFilterToMongo(filter))
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      return docs.map(docToAuditRow);
    },

    findPendingCleanupLogs: async (limit: number) => {
      const docs = await auditLogs
        .find({
          operation: "cleanup_pending",
          result: { $in: ["pending", "failed"] },
        })
        .sort({ _id: 1 })
        .limit(limit)
        .toArray();
      return docs.map(docToAuditRow);
    },

    getLatestWorkAudit: async (workId: string, operation: string) => {
      const doc = await auditLogs
        .find({ work_id: workId, operation })
        .sort({ _id: -1 })
        .limit(1)
        .next();
      return doc ? docToAuditRow(doc) : null;
    },

    purgeExpiredAdminSessions: async (now: number): Promise<void> => {
      await sessions.deleteMany({ expires_at: { $lte: now } });
    },

    insertAdminSession: async (row: NewAdminSessionRow): Promise<void> => {
      await sessions.insertOne({ _id: row.id, ...row });
    },

    getAdminSession: async (id: string): Promise<AdminSessionRow | null> => {
      const doc = await sessions.findOne(
        { _id: id },
        {
          projection: {
            _id: 0,
            email: 1,
            credential_version: 1,
            expires_at: 1,
          },
        },
      );
      return doc
        ? {
            email: doc.email,
            credential_version: doc.credential_version,
            expires_at: doc.expires_at,
          }
        : null;
    },

    deleteAdminSession: async (id: string): Promise<void> => {
      await sessions.deleteOne({ _id: id });
    },

    getLoginAttempt: async (key: string): Promise<LoginAttemptRow | null> => {
      const doc = await loginAttempts.findOne(
        { _id: key },
        { projection: { _id: 0, failed_count: 1, window_started_at: 1 } },
      );
      return doc
        ? {
            failed_count: doc.failed_count,
            window_started_at: doc.window_started_at,
          }
        : null;
    },

    recordLoginFailure: async (
      key: string,
      now: number,
      staleBefore: number,
    ): Promise<void> => {
      const reset = await loginAttempts.updateOne(
        { _id: key, window_started_at: { $lte: staleBefore } },
        { $set: { failed_count: 1, window_started_at: now } },
      );
      if (reset.matchedCount > 0) {
        return;
      }
      const bumped = await loginAttempts.updateOne(
        { _id: key },
        { $inc: { failed_count: 1 } },
      );
      if (bumped.matchedCount > 0) {
        return;
      }
      try {
        await loginAttempts.insertOne({
          _id: key,
          failed_count: 1,
          window_started_at: now,
        });
      } catch (error) {
        if (!isDuplicateKeyError(error)) {
          throw error;
        }
        await loginAttempts.updateOne(
          { _id: key },
          { $inc: { failed_count: 1 } },
        );
      }
    },

    deleteLoginAttempts: async (keys: string[]): Promise<void> => {
      if (keys.length === 0) {
        return;
      }
      await loginAttempts.deleteMany({ _id: { $in: keys } });
    },

    purgeLoginAttempts: async (before: number): Promise<void> => {
      await loginAttempts.deleteMany({ window_started_at: { $lt: before } });
    },

    incrementRateLimit: async (
      key: string,
      expiresAt: number,
    ): Promise<RateLimitRow> => {
      const doc = await rateLimits.findOneAndUpdate(
        { _id: key },
        { $inc: { hits: 1 }, $setOnInsert: { expires_at: expiresAt } },
        { upsert: true, returnDocument: "after" },
      );
      return {
        hits: doc?.hits ?? 1,
        expires_at: doc?.expires_at ?? expiresAt,
      };
    },

    purgeRateLimits: async (now: number): Promise<void> => {
      await rateLimits.deleteMany({ expires_at: { $lte: now } });
    },

    listAllWorks: async (): Promise<WorkRow[]> => {
      const docs = await works
        .find({})
        .sort({ created_at: 1, _id: 1 })
        .toArray();
      return docs.map((doc) => docToWorkRow(doc));
    },

    listAllLikes: async () => {
      const rows = await db
        .collection<{ work_id: string; ip_hash: string }>("work_likes")
        .find({}, { projection: { _id: 0, work_id: 1, ip_hash: 1 } })
        .sort({ work_id: 1 })
        .toArray();
      return rows.map((row) => ({
        work_id: row.work_id,
        ip_hash: row.ip_hash,
      }));
    },

    listWorkIds,

    applyBackupImport: async ({
      works: backupWorks,
      settings: nextSettings,
      updatedAt,
    }) => {
      const existingIds = new Set(await listWorkIds());
      let created = 0;
      let updated = 0;
      const likeDocs: Array<{
        work_id: string;
        ip_hash: string;
        created_at: number;
      }> = [];

      if (backupWorks.length > 0) {
        await works.bulkWrite(
          backupWorks.map((work: BackupWork) => ({
            replaceOne: {
              filter: { _id: work.id },
              replacement: {
                _id: work.id,
                title: work.title,
                description: work.description,
                nickname: work.nickname,
                website: work.website,
                email_encrypted: work.emailEncrypted,
                image_key: work.imageKey,
                thumbnail_key: work.thumbnailKey,
                share_key: work.shareKey,
                recording_key: work.recordingKey,
                snapshot_key: work.snapshotKey,
                like_count: work.likeIpHashes.length,
                canvas_width: work.canvasWidth,
                canvas_height: work.canvasHeight,
                duration: work.duration,
                status: work.status,
                created_at: work.createdAt,
                updated_at: work.updatedAt,
              },
              upsert: true,
            },
          })),
          { ordered: false },
        );
        const ids = backupWorks.map((work) => work.id);
        for (const work of backupWorks) {
          if (existingIds.has(work.id)) {
            updated += 1;
          } else {
            created += 1;
          }
          for (const hash of work.likeIpHashes) {
            likeDocs.push({
              work_id: work.id,
              ip_hash: hash,
              created_at: work.createdAt,
            });
          }
        }
        await likes.deleteMany({ work_id: { $in: ids } });
        for (let index = 0; index < likeDocs.length; index += 1000) {
          const chunk = likeDocs.slice(index, index + 1000);
          if (chunk.length > 0) {
            await likes.insertMany(chunk, { ordered: false });
          }
        }
      }

      await saveSettings(nextSettings, updatedAt);
      return { created, updated };
    },
  };

  return store;
};

const ensureLikesUniqueIndex = async (db: Db): Promise<void> => {
  const likes = db.collection("work_likes");
  try {
    await likes.createIndex(
      { work_id: 1, ip_hash: 1 },
      { name: "work_likes_work_id_ip_hash", unique: true },
    );
  } catch (error) {
    if (!isDuplicateKeyError(error)) {
      throw error;
    }
    // Duplicates can only come from data written before the index existed:
    // keep one row per (work_id, ip_hash) pair and retry.
    const duplicates = await likes
      .aggregate([
        {
          $group: {
            _id: { work_id: "$work_id", ip_hash: "$ip_hash" },
            ids: { $push: "$_id" },
            count: { $sum: 1 },
          },
        },
        { $match: { count: { $gt: 1 } } },
      ])
      .toArray();
    for (const group of duplicates) {
      const extraIds = group.ids.slice(1);
      if (extraIds.length > 0) {
        await likes.deleteMany({ _id: { $in: extraIds } });
      }
    }
    await likes.createIndex(
      { work_id: 1, ip_hash: 1 },
      { name: "work_likes_work_id_ip_hash", unique: true },
    );
  }
};

// Indexes mirroring database/schema.sql.
export const ensureMongoIndexes = async (db: Db): Promise<void> => {
  await Promise.all([
    db
      .collection("works")
      .createIndex(
        { created_at: -1, _id: -1 },
        { name: "works_created_at_id" },
      ),
    db
      .collection("works")
      .createIndex(
        { status: 1, created_at: -1, _id: -1 },
        { name: "works_status_created_at_id" },
      ),
    ensureLikesUniqueIndex(db),
    db
      .collection("audit_logs")
      .createIndex(
        { work_id: 1, operation: 1 },
        { name: "audit_logs_work_id_operation" },
      ),
    db
      .collection("admin_sessions")
      .createIndex({ expires_at: 1 }, { name: "admin_sessions_expires_at" }),
    db
      .collection("admin_login_attempts")
      .createIndex(
        { window_started_at: 1 },
        { name: "admin_login_attempts_window" },
      ),
    db
      .collection("request_rate_limits")
      .createIndex(
        { expires_at: 1 },
        { name: "request_rate_limits_expires_at" },
      ),
    db
      .collection("doodlebook.files")
      .createIndex({ filename: 1 }, { name: "doodlebook_files_filename" }),
  ]);
};

export type { Document };
