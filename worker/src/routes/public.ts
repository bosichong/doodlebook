import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type PublicConfig,
  type PublicWork,
  type Recording,
  type WorkLikeResult,
} from "@doodlebook/data-model";
import { decodeWorkCursor } from "../http/cursor.ts";
import { failure, methodNotAllowed, success } from "../http/response.ts";
import {
  createCooldownCookie,
  encryptEmail,
  getCooldownStatus,
  hashRequestIp,
} from "../security/crypto.ts";
import { verifyTurnstile } from "../security/turnstile.ts";
import { getSettings } from "../services/settings.ts";
import {
  createWork,
  getAppOrigin,
  getPublishedWorkById,
  listPublishedWorks,
  workRowToPublic,
  type WorkRow,
} from "../services/works.ts";
import {
  createWorkObjectKeys,
  deleteObjectKeys,
  putObject,
  readRecordingWithSnapshots,
  uploadRecording,
} from "../services/storage.ts";
import { writeAudit } from "../services/audit.ts";
import { addWorkLike } from "../services/reactions.ts";
import {
  MAX_REQUEST_BYTES,
  parseWorkSubmission,
  submissionFailure,
} from "../validators/work.ts";
import type { Env } from "../types.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

const getPublicConfig = async (env: Env): Promise<PublicConfig> => {
  const settings = await getSettings(env);
  return {
    projectId: settings.projectId,
    pageTitle: settings.pageTitle,
    submissionEnabled: settings.submissionEnabled,
    turnstileEnabled: settings.turnstileEnabled,
    turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? "",
    cooldownMs: settings.submissionCooldownMs,
    maxRecordingBytes: settings.maxRecordingBytes,
    maxImageBytes: settings.maxImageBytes,
    galleryPageSize: settings.galleryPageSize,
    canvasWidth: CANVAS_WIDTH,
    canvasHeight: CANVAS_HEIGHT,
  };
};

const createPublicWorkRoute = async (
  request: Request,
  env: Env,
): Promise<Response> => {
  if (request.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength > MAX_REQUEST_BYTES) {
    return failure(
      413,
      "PAYLOAD_TOO_LARGE",
      "The multipart submission is too large.",
    );
  }

  const settings = await getSettings(env);
  if (!settings.submissionEnabled) {
    return failure(
      403,
      "SUBMISSIONS_DISABLED",
      "New submissions are temporarily disabled.",
    );
  }

  const cooldown = await getCooldownStatus(
    request,
    env,
    settings.submissionCooldownMs,
  );
  if (!cooldown.allowed) {
    return failure(
      429,
      "SUBMISSION_COOLDOWN",
      "Please wait before publishing another work.",
      { retryAfterMs: cooldown.retryAfterMs },
      {
        headers: {
          "retry-after": String(Math.ceil(cooldown.retryAfterMs / 1000)),
        },
      },
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return failure(
      400,
      "INVALID_FORM_DATA",
      "Request body must be multipart form data.",
    );
  }

  const parsed = await parseWorkSubmission(formData, settings);
  if (!parsed.valid) {
    return submissionFailure(parsed);
  }

  const submission = parsed.value;

  if (settings.turnstileEnabled) {
    if (!submission.turnstileToken) {
      return failure(
        400,
        "TURNSTILE_REQUIRED",
        "Complete the Turnstile challenge before publishing.",
      );
    }

    const turnstile = await verifyTurnstile(
      submission.turnstileToken,
      request,
      env,
    );
    if (!turnstile.valid) {
      return failure(
        403,
        "TURNSTILE_FAILED",
        "The Turnstile challenge could not be verified.",
        { errors: turnstile.errors },
      );
    }
  }

  if (submission.fields.email && !env.EMAIL_ENCRYPTION_KEY) {
    return failure(
      500,
      "EMAIL_ENCRYPTION_UNCONFIGURED",
      "Email encryption is not configured.",
    );
  }

  const id = crypto.randomUUID();
  const createdAt = Date.now();
  const emailEncrypted = submission.fields.email
    ? await encryptEmail(
        submission.fields.email,
        env.EMAIL_ENCRYPTION_KEY ?? "",
      )
    : null;
  const keys = createWorkObjectKeys(id);
  const snapshotKeys = submission.snapshots.map(({ index }) => {
    return `doodlebook/snapshots/${id}/snapshot-${String(index + 1).padStart(3, "0")}.png`;
  });
  const allKeys = [
    keys.image,
    keys.thumbnail,
    keys.share,
    keys.recording,
    ...snapshotKeys,
  ];

  try {
    await Promise.all([
      putObject(
        env,
        keys.image,
        submission.original,
        "image/png",
        "public, max-age=2592000, immutable",
      ),
      putObject(
        env,
        keys.thumbnail,
        submission.thumbnail,
        "image/webp",
        "public, max-age=2592000, immutable",
      ),
      putObject(
        env,
        keys.share,
        submission.shareCard,
        "image/png",
        "public, max-age=2592000, immutable",
      ),
      uploadRecording(env, id, submission.recording, submission.snapshots),
    ]);
  } catch (error) {
    await deleteObjectKeys(env, allKeys);
    return failure(
      500,
      "STORAGE_UPLOAD_FAILED",
      "The artwork files could not be stored.",
      {
        reason:
          error instanceof Error ? error.message : "Unknown storage error",
      },
    );
  }

  try {
    await createWork(env, {
      id,
      title: submission.fields.title,
      description: submission.fields.description,
      nickname: submission.fields.nickname,
      website: submission.fields.website,
      emailEncrypted,
      imageKey: keys.image,
      thumbnailKey: keys.thumbnail,
      shareKey: keys.share,
      recordingKey: keys.recording,
      snapshotKeys,
      canvasWidth: submission.recording.canvas.width,
      canvasHeight: submission.recording.canvas.height,
      duration: submission.recording.duration,
      createdAt,
    });
  } catch (error) {
    const cleanup = await deleteObjectKeys(env, allKeys);
    try {
      await writeAudit(env, {
        operation: "cleanup_pending",
        workId: id,
        actor: "system",
        result: cleanup.failed.length === 0 ? "success" : "failed",
        details: {
          reason: "database-insert-failed",
          keys: allKeys,
          failed: cleanup.failed,
        },
      });
    } catch {
      // The same database outage may also prevent writing a retry record.
    }
    return failure(
      500,
      "DATABASE_WRITE_FAILED",
      "The work metadata could not be saved.",
      {
        reason:
          error instanceof Error ? error.message : "Unknown database error",
      },
    );
  }

  const row: WorkRow = {
    id,
    title: submission.fields.title,
    description: submission.fields.description,
    nickname: submission.fields.nickname,
    website: submission.fields.website,
    email_encrypted: emailEncrypted,
    image_key: keys.image,
    thumbnail_key: keys.thumbnail,
    share_key: keys.share,
    recording_key: keys.recording,
    snapshot_key: snapshotKeys.length > 0 ? JSON.stringify(snapshotKeys) : null,
    like_count: 0,
    canvas_width: submission.recording.canvas.width,
    canvas_height: submission.recording.canvas.height,
    duration: submission.recording.duration,
    status: "published",
    created_at: createdAt,
    updated_at: createdAt,
  };
  const cookie = await createCooldownCookie(request, env);

  return success<{ work: PublicWork }>(
    { work: workRowToPublic(row, env, request) },
    {
      status: 201,
      headers: {
        "set-cookie": cookie,
        "cache-control": "no-store",
      },
    },
  );
};

export const handlePublicApi = async (
  request: Request,
  env: Env,
  path: string,
): Promise<Response | null> => {
  if (path === "/api/health") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    return success(
      {
        service: "Doodlebook",
        status: "ok",
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (path === "/api/config") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    return success(await getPublicConfig(env), {
      headers: {
        "cache-control": "public, max-age=60, stale-while-revalidate=120",
      },
    });
  }

  if (path === "/api/works") {
    if (request.method === "GET") {
      const settings = await getSettings(env);
      const url = new URL(request.url);
      const cursor = decodeWorkCursor(url.searchParams.get("cursor"));
      if (cursor === "invalid") {
        return failure(
          400,
          "INVALID_CURSOR",
          "The pagination cursor is invalid.",
        );
      }
      const limit = Number(
        url.searchParams.get("limit") ?? settings.galleryPageSize,
      );
      const payload = await listPublishedWorks(
        env,
        request,
        cursor,
        Number.isFinite(limit) ? limit : settings.galleryPageSize,
      );
      return success(payload, {
        headers: { "cache-control": "no-store" },
      });
    }

    return createPublicWorkRoute(request, env);
  }

  const recordingMatch = /^\/api\/works\/([^/]+)\/recording$/u.exec(path);
  if (recordingMatch) {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const id = recordingMatch[1] ?? "";
    if (!isUuid(id)) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const work = await getPublishedWorkById(env, id);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const recording = await readRecordingWithSnapshots(env, work);
    if (!recording) {
      return failure(404, "RECORDING_NOT_FOUND", "Recording not found.");
    }
    return success<Recording>(recording, {
      headers: {
        "cache-control": "public, max-age=3600, stale-while-revalidate=3600",
      },
    });
  }

  const likeMatch = /^\/api\/works\/([^/]+)\/likes$/u.exec(path);
  if (likeMatch) {
    if (request.method !== "POST") {
      return methodNotAllowed(["POST"]);
    }
    const id = likeMatch[1] ?? "";
    if (!isUuid(id)) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const work = await getPublishedWorkById(env, id);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const ipHash = await hashRequestIp(request, env);
    return success<WorkLikeResult>(await addWorkLike(env, id, ipHash), {
      headers: { "cache-control": "no-store" },
    });
  }

  const detailMatch = /^\/api\/works\/([^/]+)$/u.exec(path);
  if (detailMatch) {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const id = detailMatch[1] ?? "";
    if (!isUuid(id)) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const work = await getPublishedWorkById(env, id);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    return success<PublicWork>(workRowToPublic(work, env, request), {
      headers: { "cache-control": "no-store" },
    });
  }

  return null;
};

export const getOriginForWorkPage = (env: Env, request: Request): string =>
  getAppOrigin(env, request);
