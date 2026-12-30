import type {
  AdminStats,
  AdminWork,
  AuditLogEntry,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import {
  type AdminLogFilter,
  ApiError,
  deleteAdminWork,
  exportAdminLogs,
  fetchAdminLogs,
  fetchAdminSettings,
  fetchAdminStats,
  fetchAdminWorkEmail,
  fetchAdminWorks,
  importAdminBackup,
  logAdminView,
  logoutAdmin,
  patchAdminWorkContent,
  patchAdminWorkStatus,
  retryAdminCleanup,
  updateAdminSettings,
} from "./api";
import { formatDateTime } from "./format";
import { withImageRetry } from "./image";
import {
  PAGE_COPY_FIELDS,
  normalizeWorkFields,
  validateWorkFields,
  type PageCopyKey,
} from "@doodlebook/shared";
import { t, translateOptional, type MessageKey } from "./i18n";
import { mountEmbedBuilder } from "./embed-builder";

const required = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
};

const pageCopyKeys = Object.keys(PAGE_COPY_FIELDS) as PageCopyKey[];

const button = (
  label: string,
  className: string,
  onClick: () => void,
): HTMLButtonElement => {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.textContent = label;
  element.addEventListener("click", onClick);
  return element;
};

const statusLabel = (status: WorkStatus): string =>
  t(`admin.status.${status}` as "admin.status.published");

const formatLogValue = (value: unknown): string => {
  if (value === undefined || value === null || value === "") {
    return "—";
  }
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > 200 ? `${text.slice(0, 200)}…` : text;
};

const localizeFieldErrors = (
  errors: ReturnType<typeof validateWorkFields>,
  descriptionMaxLength = 500,
): string[] =>
  Object.keys(errors).map((field) => {
    if (field === "nickname") {
      return t("validation.nicknameRequired");
    }
    if (field === "email") {
      return t("validation.emailInvalid");
    }
    if (field === "website") {
      return t("validation.websiteInvalid");
    }
    if (field === "title") {
      return t("validation.titleLength");
    }
    if (field === "description") {
      return t("validation.descriptionLength", { max: descriptionMaxLength });
    }
    return t("validation.controlCharacters");
  });

export const mountAdmin = (root: HTMLElement | null): void => {
  if (!root) {
    return;
  }

  const statsRoot = required<HTMLElement>(root, "[data-admin-stats]");
  const tabs = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-admin-tab]"),
  );
  const panels = Array.from(
    root.querySelectorAll<HTMLElement>("[data-admin-panel]"),
  );
  const filters = required<HTMLFormElement>(root, "#admin-work-filters");
  const statusFilter = required<HTMLSelectElement>(filters, '[name="status"]');
  const queryInput = required<HTMLInputElement>(filters, '[name="q"]');
  const worksList = required<HTMLElement>(root, "[data-admin-works-list]");
  const worksMore = required<HTMLButtonElement>(
    root,
    "[data-admin-works-more]",
  );
  const worksMessage = required<HTMLElement>(
    root,
    "[data-admin-works-message]",
  );
  const settingsForm = required<HTMLFormElement>(root, "#admin-settings-form");
  let loadedSettings: SystemSettings | null = null;
  const settingsMessage = required<HTMLElement>(
    root,
    "[data-admin-settings-message]",
  );
  const logsList = required<HTMLElement>(root, "[data-admin-logs-list]");
  const logsMore = required<HTMLButtonElement>(root, "[data-admin-logs-more]");
  const logFilters = required<HTMLFormElement>(root, "#admin-log-filters");
  const logOperation = required<HTMLSelectElement>(
    logFilters,
    '[name="operation"]',
  );
  const logQuery = required<HTMLInputElement>(logFilters, '[name="q"]');
  const logRange = required<HTMLSelectElement>(logFilters, '[name="range"]');
  const logsMessage = required<HTMLElement>(root, "[data-admin-logs-message]");
  const logsExport = required<HTMLButtonElement>(
    root,
    "[data-admin-logs-export]",
  );
  const cleanupButton = required<HTMLButtonElement>(
    root,
    "[data-admin-cleanup-retry]",
  );
  const cleanupMessage = required<HTMLElement>(
    root,
    "[data-admin-cleanup-message]",
  );
  const logoutButton = root.querySelector<HTMLButtonElement>(
    "[data-admin-logout]",
  );
  const editDialog = root.querySelector<HTMLDialogElement>(
    "[data-admin-edit-dialog]",
  );
  const editForm = root.querySelector<HTMLFormElement>("#admin-edit-form");
  const editMessage = root.querySelector<HTMLElement>(
    "[data-admin-edit-message]",
  );

  let workCursor: string | null = null;
  let workRequestId = 0;
  let workFilterTimer: ReturnType<typeof setTimeout> | null = null;
  let logCursor: number | null = null;
  let activeLogFilter: AdminLogFilter = {};
  let editingWork: AdminWork | null = null;
  let settingsLoaded = false;
  let logsLoaded = false;
  let embedMounted = false;

  const showGlobalError = (error: unknown): string => {
    if (error instanceof ApiError && error.status === 401) {
      if (location.pathname !== "/admin/login") {
        location.assign("/admin/login");
      }
      return t("admin.message.unauthorized");
    }
    if (
      error instanceof ApiError &&
      error.code === "WORK_PARTIALLY_PURGED" &&
      typeof error.details === "object" &&
      error.details !== null &&
      typeof (error.details as { missingObjectCount?: unknown })
        .missingObjectCount === "number"
    ) {
      const count = (error.details as { missingObjectCount: number })
        .missingObjectCount;
      return `${t("apiError.WORK_PARTIALLY_PURGED")}（${count} 个文件）`;
    }
    return error instanceof Error ? error.message : t("admin.message.failed");
  };

  const renderStats = (stats: AdminStats): void => {
    for (const [key, value] of Object.entries(stats)) {
      const target = statsRoot.querySelector<HTMLElement>(
        `[data-admin-stat="${key}"]`,
      );
      if (target) {
        target.textContent = String(value);
      }
    }
  };

  const refreshStats = async (): Promise<void> => {
    renderStats(await fetchAdminStats());
  };

  const performStatusChange = async (
    work: AdminWork,
    status: WorkStatus,
    labels: { updating?: MessageKey; restored?: MessageKey } = {},
  ): Promise<void> => {
    try {
      worksMessage.textContent = labels.updating
        ? t(labels.updating)
        : t("admin.works.updating");
      await patchAdminWorkStatus(work.id, status);
      await Promise.all([loadWorks(true), refreshStats()]);
      worksMessage.textContent = labels.restored
        ? t(labels.restored)
        : t("admin.works.updated");
    } catch (error) {
      worksMessage.textContent = showGlobalError(error);
    }
  };

  const openEdit = async (work: AdminWork): Promise<void> => {
    if (!editDialog || !editForm) {
      return;
    }
    editingWork = work;
    const nicknameInput = editForm.elements.namedItem(
      "nickname",
    ) as HTMLInputElement;
    const descriptionInput = editForm.elements.namedItem(
      "description",
    ) as HTMLTextAreaElement;
    const websiteInput = editForm.elements.namedItem(
      "website",
    ) as HTMLInputElement;
    nicknameInput.value = work.nickname;
    descriptionInput.value = work.description;
    descriptionInput.maxLength = loadedSettings?.maxDescriptionLength ?? 500;
    websiteInput.value = work.website;
    if (editMessage) {
      editMessage.textContent = "";
    }
    editDialog.showModal();
  };

  const createWorkRow = (work: AdminWork): HTMLElement => {
    const article = document.createElement("article");
    article.className = "admin-work-row";

    const thumbnail = document.createElement("img");
    thumbnail.className = "admin-work-thumb";
    thumbnail.src = work.thumbnailUrl;
    thumbnail.alt = "";
    thumbnail.loading = "lazy";
    thumbnail.width = 120;
    thumbnail.height = 90;
    withImageRetry(thumbnail);

    const main = document.createElement("div");
    main.className = "admin-work-main";
    const heading = document.createElement("h3");
    heading.textContent = work.nickname;
    const meta = document.createElement("p");
    meta.className = "admin-work-meta";
    meta.textContent = `${work.nickname} · ${formatDateTime(work.createdAt)}`;
    const copy = document.createElement("p");
    copy.className = "admin-work-copy";
    copy.textContent =
      work.description || work.website || t("admin.works.noDescription");
    // 回放记录文件大小
    const sizeLine = document.createElement("p");
    sizeLine.className = "admin-work-meta";
    const sizeKB = (work.recordingSize / 1024).toFixed(1);
    const sizeMB = (work.recordingSize / 1048576).toFixed(2);
    sizeLine.textContent =
      work.recordingSize >= 1048576
        ? `${t("admin.works.recordingSize")}: ${sizeMB} MB`
        : `${t("admin.works.recordingSize")}: ${sizeKB} KB`;
    const emailLine = document.createElement("p");
    emailLine.className = "admin-work-meta";
    emailLine.hidden = true;
    main.append(heading, meta, copy, sizeLine, emailLine);

    const side = document.createElement("div");
    side.className = "admin-work-side";
    const pill = document.createElement("span");
    pill.className = `status-pill status-${work.status}`;
    pill.textContent = statusLabel(work.status);

    const actions = document.createElement("div");
    actions.className = "admin-work-actions";
    const viewLink = document.createElement("a");
    viewLink.href = new URL(
      `/works/${encodeURIComponent(work.id)}`,
      work.imageUrl,
    ).href;
    viewLink.target = "_blank";
    viewLink.rel = "noopener";
    viewLink.textContent = t("admin.works.view");
    actions.append(viewLink);

    if (work.status === "published") {
      actions.append(
        button(t("admin.works.hide"), "small-button", () => {
          void performStatusChange(work, "hidden");
        }),
      );
    } else if (work.status === "hidden") {
      actions.append(
        button(t("admin.works.publish"), "small-button", () => {
          void performStatusChange(work, "published");
        }),
      );
    } else if (work.status === "pending") {
      actions.append(
        button(t("admin.works.approve"), "small-button", () => {
          void performStatusChange(work, "published");
        }),
      );
      actions.append(
        button(t("admin.works.reject"), "small-button danger-button", () => {
          void performStatusChange(work, "rejected");
        }),
      );
    } else if (work.status === "rejected") {
      actions.append(
        button(t("admin.works.unreject"), "small-button", () => {
          void performStatusChange(work, "pending");
        }),
      );
    } else {
      actions.append(
        button(
          t("admin.works.restore"),
          "small-button",
          () =>
            void performStatusChange(work, "published", {
              updating: "admin.works.restoring",
              restored: "admin.works.restored",
            }),
        ),
      );
    }

    if (work.status !== "deleted") {
      actions.append(
        button(t("admin.works.edit"), "small-button", () => {
          void openEdit(work);
        }),
      );
    }

    if (work.hasEmail) {
      const emailButton = button(t("admin.works.email"), "small-button", () => {
        emailButton.disabled = true;
        emailButton.textContent = t("admin.works.emailLoading");
        void fetchAdminWorkEmail(work.id)
          .then((result) => {
            emailLine.hidden = false;
            emailLine.textContent = result.email ?? "—";
            emailButton.hidden = true;
          })
          .catch((error: unknown) => {
            emailButton.disabled = false;
            emailButton.textContent = t("admin.works.emailFailed");
            emailLine.hidden = false;
            emailLine.textContent = showGlobalError(error);
          });
      });
      actions.append(emailButton);
    }

    if (work.status !== "deleted") {
      actions.append(
        button(t("admin.works.delete"), "small-button danger-button", () => {
          if (window.confirm(t("admin.works.deleteConfirm"))) {
            worksMessage.textContent = t("admin.works.deleting");
            void deleteAdminWork(work.id)
              .then(async (result) => {
                await Promise.all([loadWorks(true), refreshStats()]);
                worksMessage.textContent =
                  result.cleanup === "success"
                    ? t("admin.works.deleteSuccess")
                    : t("admin.works.deletePartial");
              })
              .catch((error: unknown) => {
                worksMessage.textContent = showGlobalError(error);
              });
          }
        }),
      );
    }

    side.append(pill, actions);
    article.append(thumbnail, main, side);
    return article;
  };

  const loadWorks = async (reset: boolean): Promise<void> => {
    const currentRequest = ++workRequestId;
    const requestedCursor = reset ? null : workCursor;
    if (reset) {
      workCursor = null;
      worksList.replaceChildren();
    }
    worksMore.disabled = true;
    worksMessage.textContent = t("admin.works.loading");

    try {
      const payload = await fetchAdminWorks({
        cursor: requestedCursor,
        limit: 20,
        status: statusFilter.value as WorkStatus | "all",
        query: queryInput.value,
      });
      if (currentRequest !== workRequestId) {
        return;
      }
      for (const work of payload.items) {
        worksList.append(createWorkRow(work));
      }
      workCursor = payload.nextCursor;
      worksMore.hidden = !workCursor;
      worksMessage.textContent =
        payload.items.length === 0 && reset ? t("admin.works.empty") : "";
    } catch (error) {
      if (currentRequest !== workRequestId) {
        return;
      }
      worksMessage.textContent = showGlobalError(error);
    } finally {
      if (currentRequest === workRequestId) {
        worksMore.disabled = false;
      }
    }
  };

  const fillSettings = (settings: SystemSettings): void => {
    loadedSettings = settings;
    const setValue = (name: string, value: unknown): void => {
      const field = settingsForm.elements.namedItem(
        name,
      ) as HTMLInputElement | null;
      if (!field) {
        return;
      }
      if (field.type === "checkbox") {
        field.checked = Boolean(value);
      } else {
        field.value =
          value === null || value === undefined ? "" : String(value);
      }
    };

    setValue("submissionEnabled", settings.submissionEnabled);
    setValue("turnstileEnabled", settings.turnstileEnabled);
    setValue("moderationEnabled", settings.moderationEnabled);
    setValue("standaloneSiteEnabled", settings.standaloneSiteEnabled);
    setValue("hostEmbedUrl", settings.hostEmbedUrl);
    setValue("submissionCooldownSeconds", settings.submissionCooldownMs / 1000);
    setValue("maxRecordingBytes", settings.maxRecordingBytes);
    setValue("maxImageBytes", settings.maxImageBytes);
    setValue("maxDescriptionLength", settings.maxDescriptionLength);
    setValue("galleryPageSize", settings.galleryPageSize);
    setValue("canvasWidth", settings.canvasWidth);
    setValue("canvasHeight", settings.canvasHeight);
    setValue("pageTitle", settings.pageTitle);
    setValue("pageWidth", settings.pageWidth);
    setValue("defaultLocale", settings.defaultLocale);
    setValue("embedAllowedOrigins", settings.embedAllowedOrigins);
    setValue("embedTheme", settings.embedTheme);
    setValue("accentColor", settings.accentColor);
    setValue("borderColor", settings.borderColor);
    setValue("homeEyebrow", settings.homeEyebrow || t("home.eyebrow"));
    setValue("homeTitle", settings.homeTitle || t("home.title"));
    setValue("homeLead", settings.homeLead || t("home.lead"));
    setValue("galleryEyebrow", settings.galleryEyebrow || t("gallery.eyebrow"));
    setValue("galleryHeading", settings.galleryHeading || t("gallery.heading"));
    setValue("galleryLead", settings.galleryLead || t("gallery.lead"));
    setValue("galleryTitle", settings.galleryTitle || t("gallery.title"));
    setValue(
      "galleryDescription",
      settings.galleryDescription || t("gallery.description"),
    );
    for (const key of pageCopyKeys) {
      setValue(
        `pageCopy.${key}`,
        settings.pageCopy?.[key] || t(key as MessageKey),
      );
    }
  };

  const loadSettings = async (): Promise<void> => {
    if (settingsLoaded) {
      return;
    }
    settingsMessage.textContent = t("admin.settings.loading");
    try {
      fillSettings(await fetchAdminSettings());
      settingsLoaded = true;
      settingsMessage.textContent = "";
    } catch (error) {
      settingsMessage.textContent = showGlobalError(error);
    }
  };

  const createLogRow = (log: AuditLogEntry): HTMLElement => {
    const row = document.createElement("article");
    row.className = "admin-log-row";
    const heading = document.createElement("p");
    heading.className = "admin-log-heading";
    const operation = translateOptional(
      `admin.operation.${log.operation}`,
      log.operation,
    );
    const result = translateOptional(`admin.result.${log.result}`, log.result);
    heading.textContent = `${operation} · ${result}`;
    const meta = document.createElement("p");
    meta.className = "admin-log-meta";
    meta.textContent = `${log.actor} · ${formatDateTime(log.createdAt)}${log.workId ? ` · ${log.workId}` : ""}`;
    row.append(heading, meta);

    const details = log.details ?? {};
    const ip = typeof details.ip === "string" ? details.ip : "";
    const userAgent =
      typeof details.userAgent === "string" ? details.userAgent : "";
    if (ip || userAgent) {
      const visitor = document.createElement("p");
      visitor.className = "admin-log-meta";
      visitor.textContent = [
        ip ? `${t("admin.log.ip")}: ${ip}` : "",
        userAgent ? `${t("admin.log.browser")}: ${userAgent}` : "",
      ]
        .filter(Boolean)
        .join(" · ");
      row.append(visitor);
    }

    const changes =
      typeof details.changes === "object" &&
      details.changes !== null &&
      !Array.isArray(details.changes)
        ? (details.changes as Record<string, unknown>)
        : null;
    if (changes) {
      const list = document.createElement("ul");
      list.className = "admin-log-changes";
      for (const [key, value] of Object.entries(changes)) {
        const pair =
          typeof value === "object" && value !== null && !Array.isArray(value)
            ? (value as Record<string, unknown>)
            : { from: undefined, to: value };
        const item = document.createElement("li");
        item.textContent = `${key}: ${formatLogValue(pair.from)} → ${formatLogValue(pair.to)}`;
        list.append(item);
      }
      if (list.childElementCount > 0) {
        row.append(list);
      }
    }

    const rest = Object.entries(details).filter(
      ([key]) =>
        key !== "ip" &&
        key !== "userAgent" &&
        key !== "changes" &&
        details[key] !== undefined,
    );
    if (rest.length > 0) {
      const extra = document.createElement("p");
      extra.className = "admin-log-meta";
      extra.textContent = rest
        .map(([key, value]) => `${key}: ${formatLogValue(value)}`)
        .join(" · ");
      row.append(extra);
    }
    return row;
  };

  const logRangeMs: Record<string, number> = {
    "24h": 24 * 60 * 60 * 1000,
    "3d": 3 * 24 * 60 * 60 * 1000,
    "7d": 7 * 24 * 60 * 60 * 1000,
    "30d": 30 * 24 * 60 * 60 * 1000,
  };

  const readLogFilter = (): AdminLogFilter => {
    const rangeMs = logRangeMs[logRange.value];
    return {
      operation: logOperation.value || "all",
      query: logQuery.value.trim() || undefined,
      from: rangeMs ? Date.now() - rangeMs : null,
      to: null,
    };
  };

  const loadLogs = async (reset: boolean): Promise<void> => {
    if (reset) {
      logCursor = null;
      logsList.replaceChildren();
      logsMessage.textContent = "";
    }
    logsMore.disabled = true;

    try {
      const payload = await fetchAdminLogs(logCursor, activeLogFilter);
      for (const log of payload.items) {
        logsList.append(createLogRow(log));
      }
      logCursor = payload.nextBefore;
      logsMore.hidden = !logCursor;
      logsLoaded = true;
    } catch (error) {
      const message = showGlobalError(error);
      const empty = document.createElement("p");
      empty.textContent = message;
      logsList.replaceChildren(empty);
      logsMessage.textContent = message;
    } finally {
      logsMore.disabled = false;
    }
  };

  const activateTab = (name: string): void => {
    for (const tab of tabs) {
      tab.setAttribute("aria-selected", String(tab.dataset.adminTab === name));
    }
    for (const panel of panels) {
      panel.hidden = panel.dataset.adminPanel !== name;
    }
    if (name === "settings") {
      void loadSettings();
    } else if (name === "logs" && !logsLoaded) {
      void loadLogs(true);
    } else if (name === "embed" && !embedMounted) {
      embedMounted = true;
      const embedPanel = root.querySelector<HTMLElement>(
        '[data-admin-panel="embed"]',
      );
      if (embedPanel) {
        mountEmbedBuilder(embedPanel);
      }
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const name = tab.dataset.adminTab ?? "works";
      activateTab(name);
      void logAdminView(location.pathname, name).catch(() => undefined);
    });
  });

  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    if (workFilterTimer !== null) {
      clearTimeout(workFilterTimer);
      workFilterTimer = null;
    }
    void loadWorks(true);
  });
  queryInput.addEventListener("input", () => {
    workRequestId += 1;
    worksMore.hidden = true;
    if (workFilterTimer !== null) {
      clearTimeout(workFilterTimer);
    }
    workFilterTimer = setTimeout(() => {
      workFilterTimer = null;
      void loadWorks(true);
    }, 300);
  });
  statusFilter.addEventListener("change", () => {
    if (workFilterTimer !== null) {
      clearTimeout(workFilterTimer);
      workFilterTimer = null;
    }
    worksMore.hidden = true;
    void loadWorks(true);
  });
  worksMore.addEventListener("click", () => {
    void loadWorks(false);
  });
  logsMore.addEventListener("click", () => {
    void loadLogs(false);
  });
  logFilters.addEventListener("submit", (event) => {
    event.preventDefault();
    activeLogFilter = readLogFilter();
    void loadLogs(true);
  });
  logsExport.addEventListener("click", async () => {
    logsExport.disabled = true;
    logsMessage.textContent = t("admin.log.exporting");
    try {
      const result = await exportAdminLogs(readLogFilter());
      const url = URL.createObjectURL(result.blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = result.filename;
      document.body.append(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      logsMessage.textContent = result.truncated
        ? t("admin.log.exportedTruncated", { count: result.count })
        : t("admin.log.exported", { count: result.count });
    } catch (error) {
      logsMessage.textContent = showGlobalError(error);
    } finally {
      logsExport.disabled = false;
    }
  });

  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(settingsForm);
    const pageCopy = Object.fromEntries(
      pageCopyKeys.map((key) => [
        key,
        String(data.get(`pageCopy.${key}`) ?? ""),
      ]),
    );
    settingsMessage.textContent = t("admin.settings.saving");
    try {
      const saved = await updateAdminSettings({
        submissionEnabled: data.get("submissionEnabled") === "on",
        turnstileEnabled: data.get("turnstileEnabled") === "on",
        moderationEnabled: data.get("moderationEnabled") === "on",
        standaloneSiteEnabled: data.get("standaloneSiteEnabled") === "on",
        hostEmbedUrl: String(data.get("hostEmbedUrl") ?? "").trim(),
        submissionCooldownMs:
          Number(data.get("submissionCooldownSeconds")) * 1000,
        maxRecordingBytes: Number(data.get("maxRecordingBytes")),
        maxImageBytes: Number(data.get("maxImageBytes")),
        maxDescriptionLength: Number(data.get("maxDescriptionLength")),
        galleryPageSize: Number(data.get("galleryPageSize")),
        canvasWidth: Number(data.get("canvasWidth")),
        canvasHeight: Number(data.get("canvasHeight")),
        pageTitle: String(data.get("pageTitle") ?? ""),
        pageWidth: Number(data.get("pageWidth")),
        defaultLocale: String(
          data.get("defaultLocale") ?? "auto",
        ) as SystemSettings["defaultLocale"],
        embedAllowedOrigins: String(data.get("embedAllowedOrigins") ?? ""),
        embedTheme: String(
          data.get("embedTheme") ?? "light",
        ) as SystemSettings["embedTheme"],
        accentColor: String(data.get("accentColor") ?? ""),
        borderColor: String(data.get("borderColor") ?? ""),
        homeEyebrow: String(data.get("homeEyebrow") ?? ""),
        homeTitle: String(data.get("homeTitle") ?? ""),
        homeLead: String(data.get("homeLead") ?? ""),
        galleryEyebrow: String(data.get("galleryEyebrow") ?? ""),
        galleryHeading: String(data.get("galleryHeading") ?? ""),
        galleryLead: String(data.get("galleryLead") ?? ""),
        galleryTitle: String(data.get("galleryTitle") ?? ""),
        galleryDescription: String(data.get("galleryDescription") ?? ""),
        pageCopy,
      });
      fillSettings(saved);
      settingsMessage.textContent = t("admin.settings.saved");
    } catch (error) {
      settingsMessage.textContent = showGlobalError(error);
    }
  });

  cleanupButton.addEventListener("click", async () => {
    cleanupButton.disabled = true;
    cleanupMessage.textContent = t("admin.cleanup.running");
    try {
      const result = await retryAdminCleanup();
      cleanupMessage.textContent =
        result.retried === 0
          ? t("admin.cleanup.none")
          : t("admin.cleanup.retried", { count: result.retried });
      if (logsLoaded) {
        void loadLogs(true);
      }
    } catch (error) {
      cleanupMessage.textContent = showGlobalError(error);
    } finally {
      cleanupButton.disabled = false;
    }
  });

  logoutButton?.addEventListener("click", async () => {
    logoutButton.disabled = true;
    try {
      await logoutAdmin();
      location.assign("/admin/login");
    } catch (error) {
      worksMessage.textContent = showGlobalError(error);
      logoutButton.disabled = false;
    }
  });

  const backupFile = root.querySelector<HTMLInputElement>(
    "[data-admin-backup-file]",
  );
  const backupButton = root.querySelector<HTMLButtonElement>(
    "[data-admin-backup-import]",
  );
  const backupMessage = root.querySelector<HTMLElement>(
    "[data-admin-backup-message]",
  );
  if (backupFile && backupButton && backupMessage) {
    backupButton.addEventListener("click", () => {
      const file = backupFile.files?.[0];
      if (!file) {
        backupMessage.textContent = t("admin.backup.noFile");
        return;
      }
      backupButton.disabled = true;
      backupMessage.textContent = t("admin.backup.importing");
      void file
        .text()
        .then((text) => importAdminBackup(text))
        .then(async (result) => {
          backupMessage.textContent = t("admin.backup.imported", {
            works: result.works,
            created: result.created,
            updated: result.updated,
          });
          backupFile.value = "";
          await Promise.all([loadWorks(true), refreshStats()]);
        })
        .catch((error: unknown) => {
          backupMessage.textContent = showGlobalError(error);
        })
        .finally(() => {
          backupButton.disabled = false;
        });
    });
  }

  editForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!editingWork || !editDialog) {
      return;
    }
    const data = new FormData(editForm);
    const fields = normalizeWorkFields({
      title: editingWork.title,
      nickname: data.get("nickname"),
      description: data.get("description"),
      website: data.get("website"),
      email: "",
    });
    const descriptionMaxLength = loadedSettings?.maxDescriptionLength ?? 500;
    const errors = validateWorkFields(fields, {
      emailRequired: false,
      descriptionMaxLength,
    });
    if (Object.keys(errors).length > 0) {
      if (editMessage) {
        editMessage.textContent = localizeFieldErrors(
          errors,
          descriptionMaxLength,
        ).join(" ");
      }
      return;
    }

    if (editMessage) {
      editMessage.textContent = t("admin.edit.saving");
    }

    try {
      const patch = new FormData();
      patch.set("nickname", fields.nickname);
      patch.set("description", fields.description);
      patch.set("website", fields.website);
      await patchAdminWorkContent(editingWork.id, patch);
      editDialog.close();
      await loadWorks(true);
      worksMessage.textContent = t("admin.edit.updated");
    } catch (error) {
      if (editMessage) {
        editMessage.textContent = showGlobalError(error);
      }
    }
  });

  editDialog
    ?.querySelector<HTMLButtonElement>("[data-admin-edit-cancel]")
    ?.addEventListener("click", () => editDialog.close());

  const initialHash = location.hash.replace(/^#/u, "");
  const hashTargetsAbout =
    initialHash === "about" || initialHash === "changelog";
  if (hashTargetsAbout) {
    activateTab("about");
    if (initialHash === "changelog") {
      requestAnimationFrame(() => {
        document.getElementById("changelog")?.scrollIntoView();
      });
    }
  }

  void logAdminView(
    location.pathname,
    hashTargetsAbout ? "about" : "works",
  ).catch(() => undefined);
  void Promise.all([refreshStats(), loadWorks(true)]).catch(
    (error: unknown) => {
      worksMessage.textContent = showGlobalError(error);
    },
  );
};
