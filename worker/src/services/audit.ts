import type { AuditLogEntry } from "@doodlebook/data-model";
import type { Env } from "../types.ts";
import { getClientIp, getUserAgent } from "../security/crypto.ts";

interface AuditLogRow {
  id: number;
  operation: string;
  work_id: string | null;
  actor: string;
  created_at: number;
  result: string;
  details: string | null;
}

export const MAX_AUDIT_LOG_PAGE_SIZE = 100;
export const MAX_AUDIT_EXPORT_ROWS = 10000;

export interface AuditLogFilter {
  query?: string | undefined;
  operation?: string | undefined;
  from?: number | null | undefined;
  to?: number | null | undefined;
}

const escapeLike = (value: string): string => value.replace(/[\\%_]/gu, "\\$&");

const auditFilterSql = (
  filter: AuditLogFilter,
): { where: string; values: Array<string | number> } => {
  const clauses: string[] = [];
  const values: Array<string | number> = [];
  const operation = filter.operation?.trim();
  if (operation && operation !== "all") {
    clauses.push("operation = ?");
    values.push(operation);
  }
  const query = filter.query?.trim().slice(0, 200);
  if (query) {
    const pattern = `%${escapeLike(query)}%`;
    clauses.push(
      "(operation LIKE ? ESCAPE '\\' OR actor LIKE ? ESCAPE '\\' OR IFNULL(work_id, '') LIKE ? ESCAPE '\\' OR IFNULL(details, '') LIKE ? ESCAPE '\\')",
    );
    values.push(pattern, pattern, pattern, pattern);
  }
  if (typeof filter.from === "number") {
    clauses.push("created_at >= ?");
    values.push(filter.from);
  }
  if (typeof filter.to === "number") {
    clauses.push("created_at <= ?");
    values.push(filter.to);
  }
  return {
    where: clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "",
    values,
  };
};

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
  const result = await env.DB.prepare(
    `INSERT INTO audit_logs (
      operation,
      work_id,
      actor,
      created_at,
      result,
      details
    ) VALUES (?, ?, ?, ?, ?, ?)`,
  )
    .bind(
      input.operation,
      input.workId ?? null,
      input.actor,
      Date.now(),
      input.result,
      details ? JSON.stringify(details) : null,
    )
    .run();
  return Number(result.meta.last_row_id ?? 0);
};

export const updateAuditResult = async (
  env: Env,
  id: number,
  result: string,
  details?: Record<string, unknown>,
  request?: Request,
): Promise<void> => {
  const merged = withRequestMeta(details, request);
  await env.DB.prepare(
    `UPDATE audit_logs
     SET result = ?, details = COALESCE(?, details)
     WHERE id = ?`,
  )
    .bind(result, merged ? JSON.stringify(merged) : null, id)
    .run();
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
  const { where, values } = auditFilterSql(filter);
  const clauses = where ? [where.replace(/^WHERE /u, "")] : [];
  if (beforeId) {
    clauses.push("id < ?");
    values.push(beforeId);
  }
  const fullWhere = clauses.length > 0 ? `WHERE ${clauses.join(" AND ")}` : "";
  const statement = env.DB.prepare(
    `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     ${fullWhere}
     ORDER BY id DESC
     LIMIT ?`,
  ).bind(...values, safeLimit);
  const result = await statement.all<AuditLogRow>();
  return result.results.map(rowToAudit);
};

export const listAuditLogsForExport = async (
  env: Env,
  filter: AuditLogFilter = {},
  limit = MAX_AUDIT_EXPORT_ROWS,
): Promise<{ items: AuditLogEntry[]; truncated: boolean }> => {
  const safeLimit = Math.max(1, Math.floor(limit));
  const { where, values } = auditFilterSql(filter);
  const result = await env.DB.prepare(
    `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     ${where}
     ORDER BY id ASC
     LIMIT ?`,
  )
    .bind(...values, safeLimit + 1)
    .all<AuditLogRow>();
  const items = result.results.map(rowToAudit);
  return {
    items: items.slice(0, safeLimit),
    truncated: items.length > safeLimit,
  };
};

export const findPendingCleanupLogs = async (
  env: Env,
  limit = 20,
): Promise<AuditLogEntry[]> => {
  const result = await env.DB.prepare(
    `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     WHERE operation = 'cleanup_pending' AND result IN ('pending', 'failed')
     ORDER BY id ASC
     LIMIT ?`,
  )
    .bind(Math.min(100, Math.max(1, limit)))
    .all<AuditLogRow>();
  return result.results.map(rowToAudit);
};

export const getLatestWorkAudit = async (
  env: Env,
  workId: string,
  operation: string,
): Promise<AuditLogEntry | null> => {
  const row = await env.DB.prepare(
    `SELECT id, operation, work_id, actor, created_at, result, details
     FROM audit_logs
     WHERE work_id = ? AND operation = ?
     ORDER BY id DESC
     LIMIT 1`,
  )
    .bind(workId, operation)
    .first<AuditLogRow>();
  return row ? rowToAudit(row) : null;
};
