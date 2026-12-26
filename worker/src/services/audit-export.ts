import type { AuditLogEntry } from "@doodlebook/data-model";

const csvCell = (value: string): string =>
  /[",\r\n]/u.test(value) ? `"${value.replaceAll('"', '""')}"` : value;

const CSV_HEADER = [
  "id",
  "created_at_ms",
  "time_iso",
  "operation",
  "result",
  "actor",
  "work_id",
  "ip",
  "user_agent",
  "details",
] as const;

export const auditLogsToCsv = (entries: AuditLogEntry[]): string => {
  const rows = entries.map((entry) => {
    const details = entry.details ?? {};
    const ip = typeof details.ip === "string" ? details.ip : "";
    const userAgent =
      typeof details.userAgent === "string" ? details.userAgent : "";
    return [
      String(entry.id),
      String(entry.createdAt),
      new Date(entry.createdAt).toISOString(),
      entry.operation,
      entry.result,
      entry.actor,
      entry.workId ?? "",
      ip,
      userAgent,
      entry.details ? JSON.stringify(entry.details) : "",
    ]
      .map(csvCell)
      .join(",");
  });
  return `\uFEFF${[CSV_HEADER.join(","), ...rows].join("\r\n")}\r\n`;
};
