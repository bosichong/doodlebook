import type { AuditLogEntry } from "@doodlebook/data-model";
import type { Env } from "../types.ts";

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
}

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
      input.details ? JSON.stringify(input.details) : null,
    )
    .run();
  return Number(result.meta.last_row_id ?? 0);
};

export const updateAuditResult = async (
  env: Env,
  id: number,
  result: string,
  details?: Record<string, unknown>,
): Promise<void> => {
  await env.DB.prepare(
    `UPDATE audit_logs
     SET result = ?, details = COALESCE(?, details)
     WHERE id = ?`,
  )
    .bind(result, details ? JSON.stringify(details) : null, id)
    .run();
};

export const listAuditLogs = async (
  env: Env,
  limit: number,
  beforeId: number | null,
): Promise<AuditLogEntry[]> => {
  const safeLimit = Math.min(
    MAX_AUDIT_LOG_PAGE_SIZE + 1,
    Math.max(1, Math.floor(limit)),
  );
  const statement = beforeId
    ? env.DB.prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
         FROM audit_logs
         WHERE id < ?
         ORDER BY id DESC
         LIMIT ?`,
      ).bind(beforeId, safeLimit)
    : env.DB.prepare(
        `SELECT id, operation, work_id, actor, created_at, result, details
         FROM audit_logs
         ORDER BY id DESC
         LIMIT ?`,
      ).bind(safeLimit);
  const result = await statement.all<AuditLogRow>();
  return result.results.map(rowToAudit);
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
