import type { AuditLogEntry } from "@doodlebook/data-model";
import { getDataStore } from "../platform/index.ts";
import type { AuditLogFilter, AuditLogRow } from "../platform/types.ts";
import type { Env } from "../types.ts";
import { getClientIp, getUserAgent } from "../security/crypto.ts";

export type { AuditLogFilter } from "../platform/types.ts";

export const MAX_AUDIT_LOG_PAGE_SIZE = 100;
export const MAX_AUDIT_EXPORT_ROWS = 10000;

export const normalizeAuditLogLimit = (value: number): number =>
  Number.isFinite(value)
    ? Math.min(MAX_AUDIT_LOG_PAGE_SIZE, Math.max(1, Math.floor(value)))
    : 50;

export interface AuditInput {
  operation: string;
  workId?: string | null;
  actor: string;
  result: string;
  details?: Record<string, unknown> | null;
  request?: Request;
}

const withRequestMeta = (
  details: Record<string, unknown> | null | undefined,
  request: Request | undefined,
): Record<string, unknown> | null => {
  if (!request) {
    return details ?? null;
  }
  return {
    ...(details ?? {}),
    ip: getClientIp(request),
    userAgent: getUserAgent(request),
  };
};

const rowToAudit = (row: AuditLogRow): AuditLogEntry => {
  let details: Record<string, unknown> | null = null;

  if (row.details) {
    try {
      const parsed = JSON.parse(row.details) as unknown;
      if (
        typeof parsed === "object" &&
        parsed !== null &&
        !Array.isArray(parsed)
      ) {
        details = parsed as Record<string, unknown>;
      }
    } catch {
      details = null;
    }
  }

  return {
    id: row.id,
    operation: row.operation,
    workId: row.work_id,
    actor: row.actor,
    createdAt: row.created_at,
    result: row.result,
    details,
  };
};

export const writeAudit = async (
  env: Env,
  input: AuditInput,
): Promise<number> => {
  const details = withRequestMeta(input.details, input.request);
  return getDataStore(env).insertAuditLog({
    operation: input.operation,
    work_id: input.workId ?? null,
    actor: input.actor,
    created_at: Date.now(),
    result: input.result,
    details: details ? JSON.stringify(details) : null,
  });
};

export const updateAuditResult = async (
  env: Env,
  id: number,
  result: string,
  details?: Record<string, unknown>,
  request?: Request,
): Promise<void> => {
  const merged = withRequestMeta(details, request);
  await getDataStore(env).updateAuditLog(
    id,
    result,
    merged ? JSON.stringify(merged) : null,
  );
};

export const listAuditLogs = async (
  env: Env,
  limit: number,
  beforeId: number | null,
  filter: AuditLogFilter = {},
): Promise<AuditLogEntry[]> => {
  const safeLimit = Math.min(
    MAX_AUDIT_LOG_PAGE_SIZE + 1,
    Math.max(1, Math.floor(limit)),
  );
  const rows = await getDataStore(env).listAuditLogs({
    limit: safeLimit,
    beforeId,
    filter,
  });
  return rows.map(rowToAudit);
};

export const listAuditLogsForExport = async (
  env: Env,
  filter: AuditLogFilter = {},
  limit = MAX_AUDIT_EXPORT_ROWS,
): Promise<{ items: AuditLogEntry[]; truncated: boolean }> => {
  const safeLimit = Math.max(1, Math.floor(limit));
  const rows = await getDataStore(env).listAuditLogsAsc({
    limit: safeLimit + 1,
    filter,
  });
  const items = rows.map(rowToAudit);
  return {
    items: items.slice(0, safeLimit),
    truncated: items.length > safeLimit,
  };
};

export const findPendingCleanupLogs = async (
  env: Env,
  limit = 20,
): Promise<AuditLogEntry[]> => {
  const rows = await getDataStore(env).findPendingCleanupLogs(
    Math.min(100, Math.max(1, limit)),
  );
  return rows.map(rowToAudit);
};

export const getLatestWorkAudit = async (
  env: Env,
  workId: string,
  operation: string,
): Promise<AuditLogEntry | null> => {
  const row = await getDataStore(env).getLatestWorkAudit(workId, operation);
  return row ? rowToAudit(row) : null;
};
