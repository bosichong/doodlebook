import type {
  AdminStats,
  AdminWork,
  AdminWorkEmail,
  AdminWorkListPayload,
  ApiResponse,
  AuditLogEntry,
  BackupImportResult,
  PublicConfig,
  PublicWork,
  PublicWorkView,
  Recording,
  SystemSettings,
  WorkLikeResult,
  WorkListPayload,
  WorkStatus,
} from "@doodlebook/data-model";
import { translateApiError } from "./i18n";

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: unknown;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: unknown,
  ) {
    super(translateApiError(code, message));
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const request = async <T>(
  input: RequestInfo | URL,
  init?: RequestInit,
): Promise<T> => {
  const response = await fetch(input, {
    credentials: "same-origin",
    ...init,
  });
  let payload: ApiResponse<T> | null = null;

  try {
    payload = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiError(
      response.status,
      "INVALID_RESPONSE",
      "The server returned an unreadable response.",
    );
  }

  if (!response.ok || !payload.ok) {
    if (payload.ok) {
      throw new ApiError(
        response.status,
        "UNKNOWN_ERROR",
        "The request failed.",
      );
    }
    throw new ApiError(
      response.status,
      payload.error.code,
      payload.error.message,
      payload.error.details,
    );
  }

  return payload.data;
};

export const fetchPublicConfig = (): Promise<PublicConfig> =>
  request("/api/config");

export const fetchWorks = (
  options: {
    limit?: number;
    cursor?: string | null;
  } = {},
): Promise<WorkListPayload> => {
  const params = new URLSearchParams();
  if (options.limit) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }
  const query = params.toString();
  return request(`/api/works${query ? `?${query}` : ""}`);
};

export const fetchWork = (id: string): Promise<PublicWorkView> =>
  request(`/api/works/${encodeURIComponent(id)}`);

export const fetchRecording = (id: string): Promise<Recording> =>
  request(`/api/works/${encodeURIComponent(id)}/recording`);

export const likeWork = (id: string): Promise<WorkLikeResult> =>
  request(`/api/works/${encodeURIComponent(id)}/likes`, {
    method: "POST",
  });

export const publishWork = (
  formData: FormData,
): Promise<{ work: PublicWork }> =>
  request("/api/works", {
    method: "POST",
    body: formData,
  });

export const fetchAdminStats = (): Promise<AdminStats> =>
  request("/api/admin/stats");

export const loginAdmin = (
  username: string,
  password: string,
): Promise<{ username: string }> =>
  request("/api/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ username, password }),
  });

export const logoutAdmin = (): Promise<{ loggedOut: true }> =>
  request("/api/admin/logout", {
    method: "POST",
  });

export const fetchAdminWorks = (options: {
  limit?: number;
  cursor?: string | null;
  status?: WorkStatus | "all";
  query?: string;
}): Promise<AdminWorkListPayload> => {
  const params = new URLSearchParams();
  if (options.limit) {
    params.set("limit", String(options.limit));
  }
  if (options.cursor) {
    params.set("cursor", options.cursor);
  }
  if (options.status) {
    params.set("status", options.status);
  }
  if (options.query) {
    params.set("q", options.query);
  }
  return request(`/api/admin/works?${params.toString()}`);
};

export const patchAdminWorkStatus = (
  id: string,
  status: WorkStatus,
): Promise<AdminWork> =>
  request(`/api/admin/works/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ status }),
  });

export const patchAdminWorkContent = (
  id: string,
  formData: FormData,
): Promise<AdminWork> =>
  request(`/api/admin/works/${encodeURIComponent(id)}`, {
    method: "PATCH",
    body: formData,
  });

export const fetchAdminWorkEmail = (id: string): Promise<AdminWorkEmail> =>
  request(`/api/admin/works/${encodeURIComponent(id)}/email`);

export const importAdminBackup = (
  payload: string,
): Promise<BackupImportResult> =>
  request("/api/admin/backup/import", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: payload,
  });

export const deleteAdminWork = (
  id: string,
): Promise<{
  status: "deleted";
  cleanup: "success" | "failed";
}> =>
  request(`/api/admin/works/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });

export const fetchAdminSettings = (): Promise<SystemSettings> =>
  request("/api/admin/settings");

export const updateAdminSettings = (
  settings: Partial<SystemSettings>,
): Promise<SystemSettings> =>
  request("/api/admin/settings", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(settings),
  });

export const fetchAdminLogs = (
  before: number | null,
): Promise<{
  items: AuditLogEntry[];
  nextBefore: number | null;
}> => {
  const params = new URLSearchParams({ limit: "50" });
  if (before) {
    params.set("before", String(before));
  }
  return request(`/api/admin/logs?${params.toString()}`);
};

export const retryAdminCleanup = (): Promise<{
  retried: number;
  results: unknown[];
}> =>
  request("/api/admin/cleanup/retry", {
    method: "POST",
  });
