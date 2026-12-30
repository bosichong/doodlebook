import {
  DEFAULT_LOCALES,
  type AdminStats,
  type AdminWork,
  type AdminWorkEmail,
  type AdminWorkListPayload,
  type AuditLogEntry,
  type BackupImportResult,
  type DefaultLocale,
  type SystemSettings,
  type WorkStatus,
} from "@doodlebook/data-model";
import {
  PAGE_COPY_FIELDS,
  normalizeWorkFields,
  validateWorkFields,
  type PageCopyKey,
} from "@doodlebook/shared";
import { decodeWorkCursor } from "../http/cursor.ts";
import { readRequestBodyBytes } from "../http/body.ts";
import { normalizeEmbedAllowedOrigins } from "../http/security.ts";
import {
  failure,
  methodNotAllowed,
  parseJsonBody,
  success,
} from "../http/response.ts";
import type { AdminIdentity, Env } from "../types.ts";
import { decryptEmail } from "../security/crypto.ts";
import {
  findPendingCleanupLogs,
  getLatestWorkAudit,
  listAuditLogs,
  listAuditLogsForExport,
  normalizeAuditLogLimit,
  updateAuditResult,
  writeAudit,
  type AuditLogFilter,
} from "../services/audit.ts";
import { auditLogsToCsv } from "../services/audit-export.ts";
import { getSettings, updateSettings } from "../services/settings.ts";
import {
  BackupValidationError,
  MAX_BACKUP_BYTES,
  exportBackup,
  importBackup,
} from "../services/backup.ts";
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

const STATUS_VALUES = new Set<WorkStatus>([
  "published",
  "pending",
  "rejected",
  "hidden",
  "deleted",
]);
const MAX_ADMIN_WORK_FORM_BYTES = 64 * 1024;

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
  request: Request,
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
    request,
    details: {
      reason: "admin-delete",
      keys,
    },
  });
  const cleanup = await deleteObjectKeys(env, keys);
  const result = cleanup.failed.length === 0 ? "success" : "failed";
  await updateAuditResult(
    env,
    auditId,
    result,
    {
      keys,
      deleted: cleanup.deleted,
      failed: cleanup.failed,
    },
    request,
  );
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

  if ("standaloneSiteEnabled" in input) {
    if (typeof input.standaloneSiteEnabled !== "boolean") {
      return "standaloneSiteEnabled must be a boolean.";
    }
    next.standaloneSiteEnabled = input.standaloneSiteEnabled;
  }

  if ("hostEmbedUrl" in input) {
    if (typeof input.hostEmbedUrl !== "string") {
      return "hostEmbedUrl must be a string.";
    }
    const value = input.hostEmbedUrl.trim();
    if (Array.from(value).length > 500) {
      return "hostEmbedUrl must contain at most 500 characters.";
    }
    if (value.length > 0 && !/^https?:\/\//i.test(value)) {
      return "hostEmbedUrl must be empty or an http/https URL.";
    }
    next.hostEmbedUrl = value;
  }

  if ("defaultLocale" in input) {
    if (
      typeof input.defaultLocale !== "string" ||
      !DEFAULT_LOCALES.includes(input.defaultLocale as DefaultLocale)
    ) {
      return "defaultLocale must be one of auto, zh-CN, zh-TW, en.";
    }
    next.defaultLocale = input.defaultLocale as DefaultLocale;
  }

  const numericFields: Array<{
    key:
      | "submissionCooldownMs"
      | "maxRecordingBytes"
      | "maxImageBytes"
      | "maxDescriptionLength"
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
      key: "maxDescriptionLength",
      min: 10,
      max: 2000,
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

  if ("embedAllowedOrigins" in input) {
    if (typeof input.embedAllowedOrigins !== "string") {
      return "embedAllowedOrigins must be a string.";
    }
    if (Array.from(input.embedAllowedOrigins).length > 2048) {
      return "embedAllowedOrigins must contain at most 2048 characters.";
    }
    const normalized = normalizeEmbedAllowedOrigins(input.embedAllowedOrigins);
    if (normalized === null) {
      return "embedAllowedOrigins must contain http/https origins, wildcard subdomains, or exactly *.";
    }
    next.embedAllowedOrigins = normalized;
  }

  if ("embedTheme" in input) {
    if (input.embedTheme !== "light" && input.embedTheme !== "dark") {
      return "embedTheme must be light or dark.";
    }
    next.embedTheme = input.embedTheme;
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

const parseLogFilter = (url: URL): AuditLogFilter | Response => {
  const operation = (url.searchParams.get("operation") ?? "").trim();
  if (operation.length > 64) {
    return failure(
      400,
      "INVALID_OPERATION",
      "operation must be at most 64 characters.",
    );
  }
  const query = (url.searchParams.get("q") ?? "").trim();
  if (query.length > 200) {
    return failure(
      400,
      "QUERY_TOO_LONG",
      "Search query must be at most 200 characters.",
    );
  }
  const parseTime = (name: "from" | "to"): number | null | "invalid" => {
    const raw = url.searchParams.get(name);
    if (raw === null || raw.trim() === "") {
      return null;
    }
    const value = Number(raw);
    if (!Number.isFinite(value) || value < 0) {
      return "invalid";
    }
    return Math.floor(value);
  };
  const from = parseTime("from");
  const to = parseTime("to");
  if (from === "invalid" || to === "invalid") {
    return failure(
      400,
      "INVALID_TIME_RANGE",
      "from and to must be millisecond timestamps.",
    );
  }
  return {
    operation: operation || undefined,
    query: query || undefined,
    from,
    to,
  };
};

const diffSettings = (
  current: SystemSettings,
  saved: SystemSettings,
): Record<string, { from: unknown; to: unknown }> => {
  const changes: Record<string, { from: unknown; to: unknown }> = {};
  for (const key of Object.keys(saved) as Array<keyof SystemSettings>) {
    if (key === "pageCopy") {
      continue;
    }
    if (JSON.stringify(current[key]) !== JSON.stringify(saved[key])) {
      changes[key] = { from: current[key], to: saved[key] };
    }
  }
  const copyKeys = new Set([
    ...Object.keys(current.pageCopy ?? {}),
    ...Object.keys(saved.pageCopy ?? {}),
  ]);
  for (const key of copyKeys) {
    const from = current.pageCopy?.[key];
    const to = saved.pageCopy?.[key];
    if (from !== to) {
      changes[`pageCopy.${key}`] = { from: from ?? null, to: to ?? null };
    }
  }
  return changes;
};

const updateWorkMultipart = async (
  request: Request,
  env: Env,
  admin: AdminIdentity,
  work: WorkRow,
): Promise<Response> => {
  const settings = await getSettings(env);
  const body = await readRequestBodyBytes(request, MAX_ADMIN_WORK_FORM_BYTES);
  if (body === "too-large") {
    return failure(
      413,
      "PAYLOAD_TOO_LARGE",
      "The work update form is too large.",
    );
  }
  let formData: FormData;
  try {
    const contentType = request.headers.get("content-type");
    formData = await new Response(body, {
      headers: contentType ? { "content-type": contentType } : {},
    }).formData();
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
  const fieldErrors = validateWorkFields(fields, {
    emailRequired: false,
    descriptionMaxLength: settings.maxDescriptionLength,
  });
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
  const changes: Record<string, { from: string; to: string }> = {};
  for (const key of ["title", "description", "nickname", "website"] as const) {
    if (fields[key] !== work[key]) {
      changes[key] = { from: work[key], to: fields[key] };
    }
  }
  await writeAudit(env, {
    operation: "update_work",
    workId: work.id,
    actor: admin.email,
    result: "success",
    request,
    details: {
      changes,
    },
  });
  const updated = await getWorkById(env, work.id);
  return success<AdminWork>(
    await workRowToAdmin(updated ?? work, env, request),
  );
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
    const result = await deleteWorkAndObjects(env, work, admin.email, request);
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
      "status must be published, pending, rejected, hidden, or deleted.",
    );
  }

  if (status === "deleted") {
    return success(await deleteWorkAndObjects(env, work, admin.email, request));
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
    request,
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
  return success<AdminWork>(
    await workRowToAdmin(updated ?? work, env, request),
  );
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
    await updateAuditResult(
      env,
      log.id,
      result,
      {
        keys,
        failed: cleanup.failed,
        retriedBy: admin.email,
      },
      request,
    );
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

  const emailMatch = /^\/api\/admin\/works\/([^/]+)\/email$/u.exec(path);
  if (emailMatch) {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const id = emailMatch[1] ?? "";
    if (!isUuid(id)) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    const work = await getWorkById(env, id);
    if (!work) {
      return failure(404, "WORK_NOT_FOUND", "Work not found.");
    }
    if (!work.email_encrypted) {
      await writeAudit(env, {
        operation: "view_email",
        workId: work.id,
        actor: admin.email,
        result: "empty",
        request,
      });
      return success<AdminWorkEmail>(
        { email: null },
        {
          headers: { "cache-control": "no-store" },
        },
      );
    }
    if (!env.EMAIL_ENCRYPTION_KEY) {
      return failure(
        500,
        "EMAIL_ENCRYPTION_UNCONFIGURED",
        "Email encryption is not configured.",
      );
    }
    let email: string | null = null;
    try {
      email = await decryptEmail(
        work.email_encrypted,
        env.EMAIL_ENCRYPTION_KEY,
      );
    } catch {
      return failure(
        500,
        "EMAIL_DECRYPT_FAILED",
        "The stored email address could not be decrypted.",
      );
    }
    await writeAudit(env, {
      operation: "view_email",
      workId: work.id,
      actor: admin.email,
      result: "success",
      request,
    });
    return success<AdminWorkEmail>(
      { email },
      { headers: { "cache-control": "no-store" } },
    );
  }

  const workMatch = /^\/api\/admin\/works\/([^/]+)$/u.exec(path);
  if (workMatch) {
    return handleWorkAction(request, env, admin, workMatch[1] ?? "");
  }

  if (path === "/api/admin/backup/export") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const result = await exportBackup(env);
    if ("tooLarge" in result) {
      return failure(
        413,
        "BACKUP_TOO_LARGE",
        "The backup exceeds the 64 MB import/export limit.",
        result.tooLarge,
      );
    }
    if ("missingObjects" in result) {
      return failure(
        409,
        "BACKUP_MISSING_OBJECTS",
        "The backup cannot be completed because required media is missing.",
        { missingObjects: result.missingObjects },
      );
    }
    const stamp = new Date()
      .toISOString()
      .replaceAll("-", "")
      .replaceAll(":", "")
      .slice(0, 15);
    await writeAudit(env, {
      operation: "backup_export",
      actor: admin.email,
      result: "success",
      request,
      details: {
        works: result.works,
        objects: result.objects,
        bytes: result.bytes,
      },
    });
    return new Response(result.serialized, {
      status: 200,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "content-disposition": `attachment; filename="doodlebook-backup-${stamp}.json"`,
        "cache-control": "no-store",
      },
    });
  }

  if (path === "/api/admin/backup/import") {
    if (request.method !== "POST") {
      return methodNotAllowed(["POST"]);
    }
    const contentType = request.headers.get("content-type") ?? "";
    if (!contentType.toLowerCase().includes("application/json")) {
      return failure(
        415,
        "UNSUPPORTED_MEDIA_TYPE",
        "Backup import expects an application/json body.",
      );
    }
    let bytes = await readRequestBodyBytes(request, MAX_BACKUP_BYTES);
    if (typeof bytes === "string") {
      return failure(
        413,
        "PAYLOAD_TOO_LARGE",
        "The backup file exceeds the 64 MB import limit.",
      );
    }
    let payload: unknown;
    try {
      payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown;
    } catch {
      return failure(400, "INVALID_BACKUP", "Backup file must be valid JSON.");
    }
    bytes = new Uint8Array();
    try {
      const result = await importBackup(env, payload);
      await writeAudit(env, {
        operation: "backup_import",
        actor: admin.email,
        result: "success",
        request,
        details: {
          works: result.works,
          created: result.created,
          updated: result.updated,
          objects: result.objects,
        },
      });
      return success<BackupImportResult>(result, {
        headers: { "cache-control": "no-store" },
      });
    } catch (error) {
      if (error instanceof BackupValidationError) {
        await writeAudit(env, {
          operation: "backup_import",
          actor: admin.email,
          result: "failed",
          request,
          details: { code: error.code, message: error.message },
        });
        return failure(400, error.code, error.message);
      }
      throw error;
    }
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
    const changes = diffSettings(current, saved);
    await writeAudit(env, {
      operation: "update_settings",
      actor: admin.email,
      result: "success",
      request,
      details: { changes },
    });
    return success(saved);
  }

  if (path === "/api/admin/view") {
    if (request.method !== "POST") {
      return methodNotAllowed(["POST"]);
    }
    const body = await parseJsonBody(request);
    if (body instanceof Response) {
      return body;
    }
    if (!isRecord(body)) {
      return failure(400, "INVALID_BODY", "View body must be a JSON object.");
    }
    const page =
      typeof body.page === "string" ? body.page.trim().slice(0, 120) : "";
    if (!page) {
      return failure(400, "INVALID_BODY", "page is required.");
    }
    const tab =
      typeof body.tab === "string" ? body.tab.trim().slice(0, 60) : "";
    await writeAudit(env, {
      operation: "admin_view",
      actor: admin.email,
      result: "success",
      request,
      details: { page, tab: tab || null },
    });
    return success(
      { logged: true },
      { headers: { "cache-control": "no-store" } },
    );
  }

  if (path === "/api/admin/logs/export") {
    if (request.method !== "GET") {
      return methodNotAllowed(["GET"]);
    }
    const url = new URL(request.url);
    const filter = parseLogFilter(url);
    if (filter instanceof Response) {
      return filter;
    }
    const { items, truncated } = await listAuditLogsForExport(env, filter);
    const csv = auditLogsToCsv(items);
    await writeAudit(env, {
      operation: "logs_export",
      actor: admin.email,
      result: "success",
      request,
      details: {
        operation: filter.operation ?? null,
        query: filter.query ?? null,
        from: filter.from ?? null,
        to: filter.to ?? null,
        count: items.length,
        truncated,
      },
    });
    const stamp = new Date()
      .toISOString()
      .replaceAll("-", "")
      .replaceAll(":", "")
      .slice(0, 15);
    return new Response(csv, {
      status: 200,
      headers: {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="doodlebook-logs-${stamp}.csv"`,
        "cache-control": "no-store",
        "x-log-count": String(items.length),
        "x-log-truncated": String(truncated),
      },
    });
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
    const filter = parseLogFilter(url);
    if (filter instanceof Response) {
      return filter;
    }
    const logs: AuditLogEntry[] = await listAuditLogs(
      env,
      limit + 1,
      before,
      filter,
    );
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
