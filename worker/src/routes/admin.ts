import type {
  AdminStats,
  AdminWork,
  AdminWorkListPayload,
  AuditLogEntry,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import {
  PAGE_COPY_FIELDS,
  normalizeWorkFields,
  validateWorkFields,
  type PageCopyKey,
} from "@doodlebook/shared";
import { decodeWorkCursor } from "../http/cursor.ts";
import {
  failure,
  methodNotAllowed,
  parseJsonBody,
  success,
} from "../http/response.ts";
import type { AdminIdentity, Env } from "../types.ts";
import {
  findPendingCleanupLogs,
  getLatestWorkAudit,
  listAuditLogs,
  normalizeAuditLogLimit,
  updateAuditResult,
  writeAudit,
} from "../services/audit.ts";
import { getSettings, updateSettings } from "../services/settings.ts";
import {
  deleteObjectKeys,
  findMissingObjectKeys,
  rowObjectKeys,
} from "../services/storage.ts";
import {
  getAdminStats,
  getWorkById,
  listAdminWorks,
  updateWorkContent,
  updateWorkStatus,
  workRowToAdmin,
  type WorkRow,
} from "../services/works.ts";
import { isUuid } from "./public.ts";

const STATUS_VALUES = new Set<WorkStatus>(["published", "hidden", "deleted"]);

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const parseStatus = (value: unknown): WorkStatus | null =>
  typeof value === "string" && STATUS_VALUES.has(value as WorkStatus)
    ? (value as WorkStatus)
    : null;

const cleanupKeysFor = (
  logDetails: Record<string, unknown> | null,
): string[] =>
  Array.isArray(logDetails?.keys)
    ? logDetails.keys.filter((key): key is string => typeof key === "string")
    : [];

const deleteWorkAndObjects = async (
  env: Env,
  work: WorkRow,
  actor: string,
): Promise<{
  status: "deleted";
  cleanup: "success" | "failed";
  failed: Array<{ key: string; message: string }>;
}> => {
  const keys = rowObjectKeys(work);
  await updateWorkStatus(env, work.id, "deleted");
  const auditId = await writeAudit(env, {
    operation: "cleanup_pending",
    workId: work.id,
    actor,
    result: "pending",
    details: {
      reason: "admin-delete",
      keys,
    },
  });
  const cleanup = await deleteObjectKeys(env, keys);
  const result = cleanup.failed.length === 0 ? "success" : "failed";
  await updateAuditResult(env, auditId, result, {
    keys,
    deleted: cleanup.deleted,
    failed: cleanup.failed,
  });
  return {
    status: "deleted",
    cleanup: result,
    failed: cleanup.failed,
  };
};

const parseSettingsUpdate = (
  input: unknown,
  current: SystemSettings,
): SystemSettings | string => {
  if (!isRecord(input)) {
    return "Settings payload must be an object.";
  }

  const next: SystemSettings = { ...current };

  if ("submissionEnabled" in input) {
    if (typeof input.submissionEnabled !== "boolean") {
      return "submissionEnabled must be a boolean.";
    }
    next.submissionEnabled = input.submissionEnabled;
  }

  if ("turnstileEnabled" in input) {
    if (typeof input.turnstileEnabled !== "boolean") {
      return "turnstileEnabled must be a boolean.";
    }
    next.turnstileEnabled = input.turnstileEnabled;
  }

  const numericFields: Array<{
    key:
      | "submissionCooldownMs"
      | "maxRecordingBytes"
      | "maxImageBytes"
      | "galleryPageSize"
      | "canvasWidth"
      | "canvasHeight"
      | "pageWidth";
    min: number;
    max: number;
  }> = [
    {
      key: "submissionCooldownMs",
      min: 0,
      max: 3_600_000,
    },
    {
      key: "maxRecordingBytes",
      min: 10_000,
      max: 4 * 1024 * 1024,
    },
    {
      key: "maxImageBytes",
      min: 100_000,
      max: 5 * 1024 * 1024,
    },
    {
      key: "galleryPageSize",
      min: 4,
      max: 50,
    },
    {
      key: "canvasWidth",
      min: 320,
      max: 1600,
    },
    {
      key: "canvasHeight",
      min: 240,
      max: 1200,
    },
    {
      key: "pageWidth",
      min: 320,
      max: 1920,
    },
  ];

  for (const field of numericFields) {
    if (field.key in input) {
      const value = input[field.key];
      if (
        typeof value !== "number" ||
        !Number.isFinite(value) ||
        value < field.min ||
        value > field.max
      ) {
        return `${field.key} must be between ${field.min} and ${field.max}.`;
      }
      next[field.key] = Math.floor(value);
    }
  }

  if ("pageTitle" in input) {
    if (typeof input.pageTitle !== "string") {
      return "pageTitle must be a string.";
    }
    const value = input.pageTitle.trim();
    if (value.length < 1 || Array.from(value).length > 60) {
      return "pageTitle must contain 1 to 60 characters.";
    }
    next.pageTitle = value;
  }

  if ("projectId" in input) {
    if (
      typeof input.projectId !== "string" ||
      !/^[a-z0-9][a-z0-9-]{1,39}$/u.test(input.projectId)
    ) {
      return "projectId must use lowercase letters, numbers, and hyphens.";
    }
    next.projectId = input.projectId;
  }

  const galleryCopyFields: Array<{
    key:
      | "galleryEyebrow"
      | "galleryHeading"
      | "galleryLead"
      | "galleryTitle"
      | "galleryDescription";
    maxLength: number;
  }> = [
    { key: "galleryEyebrow", maxLength: 30 },
    { key: "galleryHeading", maxLength: 60 },
    { key: "galleryLead", maxLength: 160 },
    { key: "galleryTitle", maxLength: 60 },
    { key: "galleryDescription", maxLength: 160 },
  ];

  for (const field of galleryCopyFields) {
    if (field.key in input) {
      const value = input[field.key];
      if (typeof value !== "string") {
        return `${field.key} must be a string.`;
      }
      const trimmed = value.trim();
      if (!trimmed) {
        return `${field.key} must not be empty.`;
      }
      if (Array.from(trimmed).length > field.maxLength) {
        return `${field.key} must contain at most ${field.maxLength} characters.`;
      }
      next[field.key] = trimmed;
    }
  }

  const homeCopyFields: Array<{
    key: "homeEyebrow" | "homeTitle" | "homeLead";
    maxLength: number;
  }> = [
    { key: "homeEyebrow", maxLength: 60 },
    { key: "homeTitle", maxLength: 60 },
    { key: "homeLead", maxLength: 200 },
  ];

  for (const field of homeCopyFields) {
    if (field.key in input) {
      const value = input[field.key];
      if (typeof value !== "string") {
        return `${field.key} must be a string.`;
      }
      const trimmed = value.trim();
      if (!trimmed) {
        return `${field.key} must not be empty.`;
      }
      if (Array.from(trimmed).length > field.maxLength) {
        return `${field.key} must contain at most ${field.maxLength} characters.`;
      }
      next[field.key] = trimmed;
    }
  }

  if ("pageCopy" in input) {
    if (!isRecord(input.pageCopy)) {
      return "pageCopy must be an object.";
    }

    const nextPageCopy = { ...current.pageCopy };
    for (const [key, value] of Object.entries(input.pageCopy)) {
      const fieldKey = key as PageCopyKey;
      if (!(fieldKey in PAGE_COPY_FIELDS)) {
        return `pageCopy.${key} is not a supported copy field.`;
      }
      if (typeof value !== "string") {
        return `pageCopy.${key} must be a string.`;
      }

      const field = PAGE_COPY_FIELDS[fieldKey];
      const normalized = field.multiline
        ? value.replace(/\r\n?/gu, "\n").trim()
        : value.replace(/\s+/gu, " ").trim();
      if (Array.from(normalized).length > field.maxLength) {
        return `pageCopy.${key} must contain at most ${field.maxLength} characters.`;
      }
      if (!normalized) {
        return `pageCopy.${key} must not be empty.`;
      }
      nextPageCopy[key] = normalized;
    }
    next.pageCopy = nextPageCopy;
  }

  const colorFields: Array<"accentColor" | "borderColor"> = [
    "accentColor",
    "borderColor",
  ];

  for (const key of colorFields) {
    if (key in input) {
      const value = input[key];
      if (typeof value !== "string" || !/^#[0-9a-f]{6}$/iu.test(value)) {
        return `${key} must be a hex colour such as #557694.`;
      }
      next[key] = value.toLowerCase();
    }
  }

  return next;
};

const updateWorkMultipart = async (
  request: Request,
  env: Env,
  admin: AdminIdentity,
  work: WorkRow,
): Promise<Response> => {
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

  const fields = normalizeWorkFields({
    nickname: formData.get("nickname") ?? work.nickname,
    website: formData.get("website") ?? work.website,
    title: formData.get("title") ?? work.title,
    description: formData.get("description") ?? work.description,
    email: "",
  });
  const fieldErrors = validateWorkFields(fields, { emailRequired: false });
  if (Object.keys(fieldErrors).length > 0) {
    return failure(400, "VALIDATION_ERROR", "Work fields are invalid.", {
      fields: fieldErrors,
    });
  }

  const changed =
    fields.title !== work.title ||
    fields.description !== work.description ||
    fields.nickname !== work.nickname ||
    fields.website !== work.website;
  if (!changed) {
    return failure(
      400,
      "NO_CHANGES",
      "Provide at least one changed work field.",
    );
  }

  await updateWorkContent(env, work.id, {
    title: fields.title,
    description: fields.description,
    nickname: fields.nickname,
    website: fields.website,
  });
  await writeAudit(env, {
    operation: "update_work",
    workId: work.id,
    actor: admin.email,
    result: "success",
    details: {
      fields: ["title", "description", "nickname", "website"],
    },
  });
  const updated = await getWorkById(env, work.id);
  return success<AdminWork>(workRowToAdmin(updated ?? work, env, request));
};

const handleWorkAction = async (
  request: Request,
  env: Env,
  admin: AdminIdentity,
  id: string,
): Promise<Response> => {
  if (!isUuid(id)) {
    return failure(404, "WORK_NOT_FOUND", "Work not found.");
  }
  const work = await getWorkById(env, id);
  if (!work) {
    return failure(404, "WORK_NOT_FOUND", "Work not found.");
  }

  if (request.method === "DELETE") {
    const result = await deleteWorkAndObjects(env, work, admin.email);
    return success(result);
  }

  if (request.method !== "PATCH") {
    return methodNotAllowed(["PATCH", "DELETE"]);
  }

  const contentType = request.headers.get("content-type") ?? "";
  if (contentType.includes("multipart/form-data")) {
    return updateWorkMultipart(request, env, admin, work);
  }

  const body = await parseJsonBody(request);
  if (body instanceof Response) {
    return body;
  }
  if (!isRecord(body)) {
    return failure(400, "INVALID_BODY", "PATCH body must be a JSON object.");
  }

  const status = parseStatus(body.status);
  if (!status) {
    return failure(
      400,
      "INVALID_STATUS",
      "status must be published, hidden, or deleted.",
    );
  }

  if (status === "deleted") {
    return success(await deleteWorkAndObjects(env, work, admin.email));
  }

  if (work.status === "deleted") {
    const cleanup = await getLatestWorkAudit(env, work.id, "cleanup_pending");
    if (!cleanup || cleanup.result === "success") {
      return failure(
        409,
        "WORK_PURGED",
        "The object files were already removed and this work cannot be restored.",
      );
    }

    const missingKeys = await findMissingObjectKeys(env, rowObjectKeys(work));
    if (missingKeys.length > 0) {
      return failure(
        409,
        "WORK_PARTIALLY_PURGED",
        "Some artwork files were already removed and this work cannot be restored.",
        { missingObjectCount: missingKeys.length },
      );
    }
  }

  await updateWorkStatus(env, work.id, status);
  await writeAudit(env, {
    operation: work.status === "deleted" ? "restore_work" : "change_status",
    workId: work.id,
    actor: admin.email,
    result: "success",
    details: {
      from: work.status,
      to: status,
    },
  });
  if (work.status === "deleted") {
    const cleanup = await getLatestWorkAudit(env, work.id, "cleanup_pending");
    if (cleanup) {
      await updateAuditResult(env, cleanup.id, "cancelled", {
        restoredTo: status,
      });
    }
  }
  const updated = await getWorkById(env, work.id);
  return success<AdminWork>(workRowToAdmin(updated ?? work, env, request));
};

const retryPendingCleanup = async (
  request: Request,
  env: Env,
  admin: AdminIdentity,
): Promise<Response> => {
  if (request.method !== "POST") {
    return methodNotAllowed(["POST"]);
  }
  const pending = await findPendingCleanupLogs(env);
  const results: Array<{
    logId: number;
    workId: string | null;
    result: string;
    failed: Array<{ key: string; message: string }>;
  }> = [];

  for (const log of pending) {
    let keys = cleanupKeysFor(log.details);
    if (log.workId) {
      const work = await getWorkById(env, log.workId);
      if (work) {
        keys = rowObjectKeys(work);
      }
    }
    const cleanup = await deleteObjectKeys(env, keys);
    const result = cleanup.failed.length === 0 ? "success" : "failed";
    await updateAuditResult(env, log.id, result, {
      keys,
      failed: cleanup.failed,
      retriedBy: admin.email,
    });
    results.push({
      logId: log.id,
      workId: log.workId,
      result,
      failed: cleanup.failed,
    });
  }

  return success({
    retried: results.length,
    results,
  });
};

export const handleAdminApi = async (
  request: Request,
  env: Env,
  admin: AdminIdentity,
  path: string,
): Promise<Response | null> => {
  if (path === "/api/admin/stats") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    return success<AdminStats>(await getAdminStats(env), {
      headers: { "cache-control": "no-store" },
    });
  }

  if (path === "/api/admin/works") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const url = new URL(request.url);
    const cursor = decodeWorkCursor(url.searchParams.get("cursor"));
    if (cursor === "invalid") {
      return failure(
        400,
        "INVALID_CURSOR",
        "The pagination cursor is invalid.",
      );
    }
    const statusValue = url.searchParams.get("status");
    const status =
      statusValue === "all" || statusValue === null
        ? "all"
        : parseStatus(statusValue);
    if (!status) {
      return failure(400, "INVALID_STATUS", "The status filter is invalid.");
    }
    const payload = await listAdminWorks(env, request, {
      cursor,
      limit: Number(url.searchParams.get("limit") ?? 20),
      status,
      query: url.searchParams.get("q") ?? "",
    });
    return success<AdminWorkListPayload>(payload, {
      headers: { "cache-control": "no-store" },
    });
  }

  const workMatch = /^\/api\/admin\/works\/([^/]+)$/u.exec(path);
  if (workMatch) {
    return handleWorkAction(request, env, admin, workMatch[1] ?? "");
  }

  if (path === "/api/admin/settings") {
    if (request.method === "GET") {
      return success<SystemSettings>(await getSettings(env), {
        headers: { "cache-control": "no-store" },
      });
    }
    if (request.method !== "PATCH") {
      return methodNotAllowed(["GET", "PATCH"]);
    }
    const body = await parseJsonBody(request);
    if (body instanceof Response) {
      return body;
    }
    const current = await getSettings(env);
    const next = parseSettingsUpdate(body, current);
    if (typeof next === "string") {
      return failure(400, "VALIDATION_ERROR", next);
    }
    if (
      next.turnstileEnabled &&
      (!env.TURNSTILE_SITE_KEY || !env.TURNSTILE_SECRET_KEY)
    ) {
      return failure(
        400,
        "TURNSTILE_UNCONFIGURED",
        "Configure the Turnstile site key and secret before enabling it.",
      );
    }
    const saved = await updateSettings(env, next);
    await writeAudit(env, {
      operation: "update_settings",
      actor: admin.email,
      result: "success",
      details: { ...saved },
    });
    return success(saved);
  }

  if (path === "/api/admin/logs") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const url = new URL(request.url);
    const rawLimit = Number(url.searchParams.get("limit") ?? 50);
    const limit = normalizeAuditLogLimit(rawLimit);
    const beforeValue = url.searchParams.get("before");
    const before = beforeValue === null ? null : Number(beforeValue);
    if (before !== null && (!Number.isInteger(before) || before < 1)) {
      return failure(400, "INVALID_CURSOR", "The log cursor is invalid.");
    }
    const logs: AuditLogEntry[] = await listAuditLogs(env, limit + 1, before);
    const hasMore = logs.length > limit;
    const items = logs.slice(0, limit);
    const nextBefore = hasMore ? (items.at(-1)?.id ?? null) : null;
    return success(
      {
        items,
        nextBefore,
      },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (path === "/api/admin/cleanup/retry") {
    return retryPendingCleanup(request, env, admin);
  }

  return null;
};
