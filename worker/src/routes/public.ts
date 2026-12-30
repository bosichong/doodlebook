import {
  type PublicConfig,
  type PublicWork,
  type PublicWorkView,
  type Recording,
  type WorkLikeResult,
} from "@doodlebook/data-model";
import { decodeWorkCursor } from "../http/cursor.ts";
import { getDataStore, getObjectStore } from "../platform/index.ts";
import { readRequestBodyBytes } from "../http/body.ts";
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
  workRowToPublicView,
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
  configuredRateLimit,
  consumeFixedWindowRateLimit,
  DEFAULT_PUBLIC_LIKE_LIMIT,
  DEFAULT_PUBLIC_SUBMISSION_LIMIT,
  PUBLIC_LIKE_RATE_WINDOW_MS,
  PUBLIC_SUBMISSION_RATE_WINDOW_MS,
  type RateLimitDecision,
} from "../services/request-rate-limit.ts";
import { adminPasswordConfigured } from "../security/access.ts";
import {
  MAX_REQUEST_BYTES,
  parseWorkSubmission,
  submissionFailure,
} from "../validators/work.ts";
import type { Env } from "../types.ts";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;

export const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

const publicRateLimited = (
  decision: Extract<RateLimitDecision, { allowed: false }>,
  scope: string,
): Response =>
  failure(
    429,
    "RATE_LIMITED",
    "Too many requests. Please wait before trying again.",
    {
      scope,
      retryAfterMs: decision.retryAfterMs,
    },
    {
      headers: {
        "retry-after": String(
          Math.max(1, Math.ceil(decision.retryAfterMs / 1000)),
        ),
        "cache-control": "no-store",
      },
    },
  );

const productionConfigurationHealthy = async (env: Env): Promise<boolean> => {
  if (env.ENVIRONMENT !== "production") {
    return true;
  }

  const adminPassword = env.ADMIN_PASSWORD?.trim() ?? "";
  const emailKey = env.EMAIL_ENCRYPTION_KEY?.trim() ?? "";
  if (
    !adminPasswordConfigured(env) ||
    adminPassword === "admin" ||
    adminPassword === "replace-with-a-strong-password" ||
    !emailKey ||
    emailKey === "replace-with-a-32-byte-random-key"
  ) {
    return false;
  }

  try {
    const publicUrl = new URL(env.PUBLIC_APP_URL ?? "");
    if (publicUrl.protocol !== "https:") {
      return false;
    }
  } catch {
    return false;
  }

  const settings = await getSettings(env);
  return (
    !settings.turnstileEnabled ||
    Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY)
  );
};

const getPublicConfig = async (env: Env): Promise<PublicConfig> => {
  const settings = await getSettings(env);
  const pageCopy: Record<string, string> = { ...settings.pageCopy };
  const legacyCopy = {
    "home.eyebrow": settings.homeEyebrow,
    "home.title": settings.homeTitle,
    "home.lead": settings.homeLead,
    "gallery.eyebrow": settings.galleryEyebrow,
    "gallery.heading": settings.galleryHeading,
    "gallery.lead": settings.galleryLead,
    "gallery.title": settings.galleryTitle,
    "gallery.description": settings.galleryDescription,
  };
  for (const [key, value] of Object.entries(legacyCopy)) {
    if (value) {
      pageCopy[key] = value;
    }
  }

  return {
    pageTitle: settings.pageTitle,
    pageWidth: settings.pageWidth,
    defaultLocale: settings.defaultLocale,
    submissionEnabled: settings.submissionEnabled,
    turnstileEnabled: settings.turnstileEnabled,
    turnstileSiteKey: env.TURNSTILE_SITE_KEY ?? "",
    hostEmbedUrl: settings.hostEmbedUrl,
    cooldownMs: settings.submissionCooldownMs,
    maxRecordingBytes: settings.maxRecordingBytes,
    maxImageBytes: settings.maxImageBytes,
    maxDescriptionLength: settings.maxDescriptionLength,
    galleryPageSize: settings.galleryPageSize,
    canvasWidth: settings.canvasWidth,
    canvasHeight: settings.canvasHeight,
    accentColor: settings.accentColor,
    borderColor: settings.borderColor,
    embedTheme: settings.embedTheme,
    homeEyebrow: settings.homeEyebrow,
    homeTitle: settings.homeTitle,
    homeLead: settings.homeLead,
    galleryEyebrow: settings.galleryEyebrow,
    galleryHeading: settings.galleryHeading,
    galleryLead: settings.galleryLead,
    galleryTitle: settings.galleryTitle,
    galleryDescription: settings.galleryDescription,
    pageCopy,
  };
};

const createPublicWorkRoute = async (
  request: Request,
  env: Env,
): Promise<Response> => {
  if (request.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }

  const settings = await getSettings(env);
  if (!settings.submissionEnabled) {
    return failure(
      403,
      "SUBMISSIONS_DISABLED",
      "New submissions are temporarily disabled.",
    );
  }

  const submissionRateLimit = await consumeFixedWindowRateLimit(
    env,
    "public-submission",
    await hashRequestIp(request, env),
    configuredRateLimit(
      env.PUBLIC_SUBMISSION_RATE_LIMIT,
      DEFAULT_PUBLIC_SUBMISSION_LIMIT,
    ),
    PUBLIC_SUBMISSION_RATE_WINDOW_MS,
  );
  if (!submissionRateLimit.allowed) {
    return publicRateLimited(submissionRateLimit, "submission");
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

  let requestBytes: Uint8Array<ArrayBuffer> | "too-large";
  try {
    requestBytes = await readRequestBodyBytes(request, MAX_REQUEST_BYTES);
  } catch {
    return failure(
      400,
      "INVALID_FORM_DATA",
      "Request body must be multipart form data.",
    );
  }
  if (requestBytes === "too-large") {
    return failure(
      413,
      "PAYLOAD_TOO_LARGE",
      "The multipart submission is too large.",
    );
  }

  let formData: FormData;
  try {
    const contentType = request.headers.get("content-type");
    formData = await new Response(requestBytes, {
      headers: contentType ? { "content-type": contentType } : {},
    }).formData();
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
  const allKeys = [keys.image, keys.thumbnail, keys.recording];

  const uploadResults = await Promise.allSettled([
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
      submission.thumbnailContentType,
      "public, max-age=2592000, immutable",
    ),
    uploadRecording(env, id, submission.recording),
  ]);
  const failedUpload = uploadResults.find(
    (result): result is PromiseRejectedResult => result.status === "rejected",
  );

  if (failedUpload) {
    const cleanup = await deleteObjectKeys(env, allKeys);
    if (cleanup.failed.length > 0) {
      try {
        await writeAudit(env, {
          operation: "cleanup_pending",
          workId: id,
          actor: "system",
          result: "failed",
          request,
          details: {
            reason: "storage-upload-failed",
            keys: allKeys,
            failed: cleanup.failed,
          },
        });
      } catch {
        // The same database outage may also prevent writing a retry record.
      }
    }
    return failure(
      500,
      "STORAGE_UPLOAD_FAILED",
      "The artwork files could not be stored.",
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
      recordingKey: keys.recording,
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
        request,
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
    );
  }

  try {
    await writeAudit(env, {
      operation: "submit_work",
      workId: id,
      actor: submission.fields.nickname,
      result: "success",
      request,
      details: {
        title: submission.fields.title,
        website: submission.fields.website,
        hasEmail: Boolean(submission.fields.email),
        duration: submission.recording.duration,
        canvasWidth: submission.recording.canvas.width,
        canvasHeight: submission.recording.canvas.height,
        events: submission.recording.events.length,
      },
    });
  } catch {
    // Logging must not break an accepted submission.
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
    share_key: "",
    recording_key: keys.recording,
    snapshot_key: null,
    like_count: 0,
    canvas_width: submission.recording.canvas.width,
    canvas_height: submission.recording.canvas.height,
    duration: submission.recording.duration,
    status: settings.moderationEnabled ? "pending" : "published",
    created_at: createdAt,
    updated_at: createdAt,
  };
  const cookie = await createCooldownCookie(request, env);

  return success<{ work: PublicWork; moderation: boolean }>(
    {
      work: await workRowToPublic(row, env, request),
      moderation: settings.moderationEnabled,
    },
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

    const checks = await Promise.allSettled([
      getDataStore(env).ping(),
      getObjectStore(env).head("doodlebook/.healthcheck"),
      productionConfigurationHealthy(env),
    ]);
    const checkStatus = {
      database: checks[0]?.status === "fulfilled" ? "ok" : "unavailable",
      storage: checks[1]?.status === "fulfilled" ? "ok" : "unavailable",
      configuration:
        checks[2]?.status === "fulfilled" && checks[2].value
          ? "ok"
          : "misconfigured",
    };
    const healthy = Object.values(checkStatus).every((value) => value === "ok");
    if (!healthy) {
      return failure(
        503,
        "SERVICE_UNAVAILABLE",
        "The service dependencies are temporarily unavailable.",
        { checks: checkStatus },
        { headers: { "cache-control": "no-store" } },
      );
    }

    return success(
      {
        service: "Doodlebook",
        status: "ok",
        checks: {
          database: "ok",
          storage: "ok",
          configuration: "ok",
        },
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
      const ipHash = await hashRequestIp(request, env);
      const payload = await listPublishedWorks(
        env,
        request,
        cursor,
        Number.isFinite(limit) ? limit : settings.galleryPageSize,
        ipHash,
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
    const ipHash = await hashRequestIp(request, env);
    const likeRateLimit = await consumeFixedWindowRateLimit(
      env,
      "public-like",
      ipHash,
      configuredRateLimit(
        env.PUBLIC_LIKE_RATE_LIMIT,
        DEFAULT_PUBLIC_LIKE_LIMIT,
      ),
      PUBLIC_LIKE_RATE_WINDOW_MS,
    );
    if (!likeRateLimit.allowed) {
      return publicRateLimited(likeRateLimit, "like");
    }
    const work = await getPublishedWorkById(env, id);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const { added, ...likeResult } = await addWorkLike(env, id, ipHash);
    try {
      await writeAudit(env, {
        operation: "like_work",
        workId: id,
        actor: "visitor",
        result: "success",
        request,
        details: {
          added,
          likeCount: likeResult.likeCount,
        },
      });
    } catch {
      // Logging must not break a like.
    }
    return success<WorkLikeResult>(likeResult, {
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
    const ipHash = await hashRequestIp(request, env);
    const work = await getPublishedWorkById(env, id, ipHash);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    return success<PublicWorkView>(
      await workRowToPublicView(work, env, request),
      {
        headers: { "cache-control": "no-store" },
      },
    );
  }

  return null;
};

export const getOriginForWorkPage = (env: Env, request: Request): string =>
  getAppOrigin(env, request);
