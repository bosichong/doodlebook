import type {
  AdminStats,
  AdminWork,
  AuditLogEntry,
  SystemSettings,
  WorkStatus,
} from "@doodlebook/data-model";
import { decodeImageBlob } from "./image";
import {
  ApiError,
  deleteAdminWork,
  fetchAdminLogs,
  fetchAdminSettings,
  fetchAdminStats,
  fetchAdminWorks,
  patchAdminWorkContent,
  patchAdminWorkStatus,
  retryAdminCleanup,
  updateAdminSettings,
} from "./api";
import { formatDateTime } from "./format";
import { normalizeWorkFields, validateWorkFields } from "@doodlebook/shared";
import { t, translateOptional } from "./i18n";

const required = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
};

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

const localizeFieldErrors = (
  errors: ReturnType<typeof validateWorkFields>,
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
      return t("validation.descriptionLength");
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
  const settingsMessage = required<HTMLElement>(
    root,
    "[data-admin-settings-message]",
  );
  const logsList = required<HTMLElement>(root, "[data-admin-logs-list]");
  const logsMore = required<HTMLButtonElement>(root, "[data-admin-logs-more]");
  const cleanupButton = required<HTMLButtonElement>(
    root,
    "[data-admin-cleanup-retry]",
  );
  const cleanupMessage = required<HTMLElement>(
    root,
    "[data-admin-cleanup-message]",
  );
  const editDialog = root.querySelector<HTMLDialogElement>(
    "[data-admin-edit-dialog]",
  );
  const editForm = root.querySelector<HTMLFormElement>("#admin-edit-form");
  const editMessage = root.querySelector<HTMLElement>(
    "[data-admin-edit-message]",
  );

  let workCursor: string | null = null;
  let logCursor: number | null = null;
  let editingWork: AdminWork | null = null;
  let settingsLoaded = false;
  let logsLoaded = false;

  const showGlobalError = (error: unknown): string => {
    if (error instanceof ApiError && error.status === 401) {
      return t("admin.message.unauthorized");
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
  ): Promise<void> => {
    try {
      worksMessage.textContent = t("admin.works.updating");
      await patchAdminWorkStatus(work.id, status);
      await Promise.all([loadWorks(true), refreshStats()]);
      worksMessage.textContent = t("admin.works.updated");
    } catch (error) {
      worksMessage.textContent = showGlobalError(error);
    }
  };

  const openEdit = async (work: AdminWork): Promise<void> => {
    if (!editDialog || !editForm) {
      return;
    }
    editingWork = work;
    const titleInput = editForm.elements.namedItem("title") as HTMLInputElement;
    const nicknameInput = editForm.elements.namedItem(
      "nickname",
    ) as HTMLInputElement;
    const descriptionInput = editForm.elements.namedItem(
      "description",
    ) as HTMLTextAreaElement;
    const websiteInput = editForm.elements.namedItem(
      "website",
    ) as HTMLInputElement;
    titleInput.value = work.title;
    nicknameInput.value = work.nickname;
    descriptionInput.value = work.description;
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

    const main = document.createElement("div");
    main.className = "admin-work-main";
    const heading = document.createElement("h3");
    heading.textContent = work.title || work.nickname;
    const meta = document.createElement("p");
    meta.className = "admin-work-meta";
    meta.textContent = `${work.nickname} · ${formatDateTime(work.createdAt)}`;
    const copy = document.createElement("p");
    copy.className = "admin-work-copy";
    copy.textContent =
      work.description || work.website || t("admin.works.noDescription");
    main.append(heading, meta, copy);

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
    } else {
      actions.append(
        button(t("admin.works.restore"), "small-button", () => {
          void performStatusChange(work, "published");
        }),
      );
    }

    if (work.status !== "deleted") {
      actions.append(
        button(t("admin.works.edit"), "small-button", () => {
          void openEdit(work);
        }),
      );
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
    if (reset) {
      workCursor = null;
      worksList.replaceChildren();
    }
    worksMore.disabled = true;
    worksMessage.textContent = t("admin.works.loading");

    try {
      const payload = await fetchAdminWorks({
        cursor: workCursor,
        limit: 20,
        status: statusFilter.value as WorkStatus | "all",
        query: queryInput.value,
      });
      for (const work of payload.items) {
        worksList.append(createWorkRow(work));
      }
      workCursor = payload.nextCursor;
      worksMore.hidden = !workCursor;
      worksMessage.textContent =
        payload.items.length === 0 && reset ? t("admin.works.empty") : "";
    } catch (error) {
      worksMessage.textContent = showGlobalError(error);
    } finally {
      worksMore.disabled = false;
    }
  };

  const fillSettings = (settings: SystemSettings): void => {
    const setValue = (name: string, value: string | boolean | number): void => {
      const field = settingsForm.elements.namedItem(
        name,
      ) as HTMLInputElement | null;
      if (!field) {
        return;
      }
      if (field.type === "checkbox") {
        field.checked = Boolean(value);
      } else {
        field.value = String(value);
      }
    };

    setValue("submissionEnabled", settings.submissionEnabled);
    setValue("turnstileEnabled", settings.turnstileEnabled);
    setValue("submissionCooldownSeconds", settings.submissionCooldownMs / 1000);
    setValue("maxRecordingBytes", settings.maxRecordingBytes);
    setValue("maxImageBytes", settings.maxImageBytes);
    setValue("galleryPageSize", settings.galleryPageSize);
    setValue("pageTitle", settings.pageTitle);
    setValue("projectId", settings.projectId);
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
    return row;
  };

  const loadLogs = async (reset: boolean): Promise<void> => {
    if (reset) {
      logCursor = null;
      logsList.replaceChildren();
    }
    logsMore.disabled = true;

    try {
      const payload = await fetchAdminLogs(logCursor);
      for (const log of payload.items) {
        logsList.append(createLogRow(log));
      }
      logCursor = payload.nextBefore;
      logsMore.hidden = !logCursor;
      logsLoaded = true;
    } catch (error) {
      const empty = document.createElement("p");
      empty.textContent = showGlobalError(error);
      logsList.replaceChildren(empty);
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
    }
  };

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activateTab(tab.dataset.adminTab ?? "works");
    });
  });

  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    void loadWorks(true);
  });
  worksMore.addEventListener("click", () => {
    void loadWorks(false);
  });
  logsMore.addEventListener("click", () => {
    void loadLogs(false);
  });

  settingsForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const data = new FormData(settingsForm);
    settingsMessage.textContent = t("admin.settings.saving");
    try {
      const saved = await updateAdminSettings({
        submissionEnabled: data.get("submissionEnabled") === "on",
        turnstileEnabled: data.get("turnstileEnabled") === "on",
        submissionCooldownMs:
          Number(data.get("submissionCooldownSeconds")) * 1000,
        maxRecordingBytes: Number(data.get("maxRecordingBytes")),
        maxImageBytes: Number(data.get("maxImageBytes")),
        galleryPageSize: Number(data.get("galleryPageSize")),
        pageTitle: String(data.get("pageTitle") ?? ""),
        projectId: String(data.get("projectId") ?? ""),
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

  editForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!editingWork || !editDialog) {
      return;
    }
    const data = new FormData(editForm);
    const fields = normalizeWorkFields({
      title: data.get("title"),
      nickname: data.get("nickname"),
      description: data.get("description"),
      website: data.get("website"),
      email: "",
    });
    const errors = validateWorkFields(fields, { emailRequired: false });
    if (Object.keys(errors).length > 0) {
      if (editMessage) {
        editMessage.textContent = localizeFieldErrors(errors).join(" ");
      }
      return;
    }

    if (editMessage) {
      editMessage.textContent = t("admin.edit.regenerating");
    }

    try {
      const response = await fetch(editingWork.imageUrl);
      if (!response.ok) {
        throw new Error(t("admin.edit.originalFailed"));
      }
      const decoded = await decodeImageBlob(await response.blob());
      const { createShareCardBlob } = await import("@doodlebook/share-card");
      let shareCard: Blob;
      try {
        shareCard = await createShareCardBlob({
          image: decoded.source,
          title: fields.title || fields.nickname,
          description:
            [fields.description, fields.website].filter(Boolean).join("\n") ||
            "",
          nickname: fields.nickname,
          projectUrl: location.origin,
          tagline: t("tagline"),
          byLabel: t("detail.by"),
          untitledLabel: t("common.untitled"),
        });
      } finally {
        decoded.release();
      }

      const patch = new FormData();
      patch.set("title", fields.title);
      patch.set("nickname", fields.nickname);
      patch.set("description", fields.description);
      patch.set("website", fields.website);
      patch.set("shareCard", shareCard, "share-card.png");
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

  void Promise.all([refreshStats(), loadWorks(true)]).catch(
    (error: unknown) => {
      worksMessage.textContent = showGlobalError(error);
    },
  );
};
