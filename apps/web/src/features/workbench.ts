import type {
  DrawingTool,
  PublicConfig,
  PublicWork,
} from "@doodlebook/data-model";
import {
  COLOR_PALETTE_COLORS,
  CanvasPointerController,
  DEFAULT_ERASER_SIZE,
  DEFAULT_PEN_COLOR,
  DEFAULT_PEN_SIZE,
  DrawingEngine,
  MAX_ERASER_SIZE,
  MAX_PEN_SIZE,
  MIN_ERASER_SIZE,
  MIN_PEN_SIZE,
  PENCIL_COLORS,
  canvasToBlob,
  createDebouncedDraftSaver,
  createThumbnailBlob,
  loadDraft,
  saveDraft,
  type DebouncedDraftSaver,
} from "@doodlebook/drawing-engine";
import {
  normalizeWorkFields,
  validateWorkFields,
  type WorkFieldErrors,
} from "@doodlebook/shared";
import { ApiError, fetchPublicConfig, publishWork } from "./api";
import { onBeforeLocaleReload, t } from "./i18n";
import { mountTurnstile, type TurnstileWidget } from "./turnstile";

const required = <T extends Element>(root: ParentNode, selector: string): T => {
  const element = root.querySelector<T>(selector);
  if (!element) {
    throw new Error(`Missing required element: ${selector}`);
  }
  return element;
};

// 上传前 gzip 压缩绘画记录：此类高度重复的 JSON 通常可压缩 70% 以上，
// 大小限制按压缩后的字节数判定
const gzipJson = async (json: string): Promise<ArrayBuffer> => {
  const stream = new Blob([json])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return await new Response(stream).arrayBuffer();
};

const formatErrorDetails = (
  error: ApiError,
  descriptionMaxLength: number,
): string => {
  const details = error.details as
    | {
        fields?: WorkFieldErrors;
        errors?: string[];
        retryAfterMs?: number;
      }
    | undefined;

  if (details?.fields) {
    const fieldMessages = Object.entries(details.fields)
      .filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      )
      .map(([field, message]) => {
        if (field === "nickname") {
          return message.toLowerCase().includes("required")
            ? t("validation.nicknameRequired")
            : t("validation.nicknameLength");
        }
        if (field === "email") {
          return message.toLowerCase().includes("required")
            ? t("validation.emailRequired")
            : t("validation.emailInvalid");
        }
        if (field === "website") {
          return t("validation.websiteInvalid");
        }
        if (field === "title") {
          return t("validation.titleLength");
        }
        if (field === "description") {
          return t("validation.descriptionLength", {
            max: descriptionMaxLength,
          });
        }
        return message;
      });
    if (fieldMessages.length > 0) {
      return fieldMessages.join(" ");
    }
  }

  if (details?.errors?.length) {
    return details.errors.join(" ");
  }

  if (details?.retryAfterMs) {
    return t("workbench.cooldown", {
      seconds: Math.ceil(details.retryAfterMs / 1000),
    });
  }

  return error.message;
};

export const mountWorkbench = async (
  root: HTMLElement | null,
): Promise<void> => {
  if (!root) {
    return;
  }

  const canvas = required<HTMLCanvasElement>(root, "#drawing-canvas");
  const form = required<HTMLFormElement>(root, "#publish-form");
  const descriptionInput = required<HTMLTextAreaElement>(
    form,
    '[name="description"]',
  );
  const nicknameInput = required<HTMLInputElement>(form, '[name="nickname"]');
  const emailInput = required<HTMLInputElement>(form, '[name="email"]');
  const websiteInput = required<HTMLInputElement>(form, '[name="website"]');
  const publishButton = required<HTMLButtonElement>(
    form,
    'button[type="submit"]',
  );
  const status = required<HTMLElement>(root, "[data-workbench-status]");
  const draftStatus = required<HTMLElement>(root, "[data-draft-status]");
  const undoButton = required<HTMLButtonElement>(root, '[data-action="undo"]');
  const redoButton = required<HTMLButtonElement>(root, '[data-action="redo"]');
  const clearButton = required<HTMLButtonElement>(
    root,
    '[data-action="clear"]',
  );
  const sizeInput = required<HTMLInputElement>(root, "#brush-size");
  const sizeOutput = required<HTMLOutputElement>(root, "#brush-size-output");
  const clearDialog = root.querySelector<HTMLDialogElement>(
    "[data-clear-dialog]",
  );
  const turnstileContainer =
    root.querySelector<HTMLElement>("[data-turnstile]");
  const toolButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-tool]"),
  );
  const colorButtons = Array.from(
    root.querySelectorAll<HTMLButtonElement>("[data-color]"),
  );
  const colorPicker = required<HTMLElement>(root, "[data-color-picker]");
  const colorPickerTrigger = required<HTMLButtonElement>(
    colorPicker,
    "[data-color-picker-trigger]",
  );
  const colorPalette = required<HTMLElement>(
    colorPicker,
    "[data-color-palette]",
  );

  let tool: DrawingTool = "pen";
  let penColor = DEFAULT_PEN_COLOR;
  let penSize = DEFAULT_PEN_SIZE;
  let eraserSize = DEFAULT_ERASER_SIZE;
  let restoringDraft = false;
  let publishing = false;
  let configPromise: Promise<PublicConfig> | null = null;
  let turnstile: TurnstileWidget | null = null;

  const getDraftFields = () => ({
    description: descriptionInput.value,
    nickname: nicknameInput.value,
    email: emailInput.value,
    website: websiteInput.value,
  });

  const setStatus = (message: string, isError = false): void => {
    status.textContent = message;
    status.classList.toggle("is-error", isError);
  };

  configPromise = fetchPublicConfig();
  let initialConfig: PublicConfig | null = null;
  try {
    initialConfig = await configPromise;
  } catch {
    // The publish flow reports the configuration error.
  }
  const canvasWidth = initialConfig?.canvasWidth ?? canvas.width;
  const canvasHeight = initialConfig?.canvasHeight ?? canvas.height;
  canvas.style.aspectRatio = `${canvasWidth} / ${canvasHeight}`;
  canvas.setAttribute(
    "aria-label",
    t("workbench.canvasAria", {
      width: canvasWidth,
      height: canvasHeight,
    }),
  );

  const draftSaver: DebouncedDraftSaver = createDebouncedDraftSaver(
    async (draft) => {
      await saveDraft(draft);
      draftStatus.textContent = t("workbench.draftSaved");
    },
    650,
  );
  onBeforeLocaleReload(() => draftSaver.flush());

  const saveCurrentDraft = (): void => {
    if (restoringDraft) {
      return;
    }
    draftSaver.schedule({
      recording: engine.getRecording({ finalizeLive: false }),
      form: getDraftFields(),
    });
    draftStatus.textContent = t("workbench.draftSaving");
  };

  const engine = new DrawingEngine({
    canvas,
    width: canvasWidth,
    height: canvasHeight,
    onChange: () => {
      undoButton.disabled = !engine.canUndo;
      redoButton.disabled = !engine.canRedo;
      saveCurrentDraft();
    },
  });

  engine.renderState(engine.getReplayState());
  new CanvasPointerController({
    canvas,
    engine,
    getTool: () => ({
      tool,
      color: penColor,
      size: tool === "pen" ? penSize : eraserSize,
    }),
  });

  const syncToolUi = (): void => {
    for (const button of toolButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.tool === tool));
    }
    for (const button of colorButtons) {
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.color?.toLowerCase() === penColor.toLowerCase()),
      );
    }
    colorPickerTrigger.dataset.active = String(
      COLOR_PALETTE_COLORS.some(
        (color) => color.toLowerCase() === penColor.toLowerCase(),
      ),
    );
    sizeInput.min = String(tool === "pen" ? MIN_PEN_SIZE : MIN_ERASER_SIZE);
    sizeInput.max = String(tool === "pen" ? MAX_PEN_SIZE : MAX_ERASER_SIZE);
    sizeInput.value = String(tool === "pen" ? penSize : eraserSize);
    sizeOutput.value = `${sizeInput.value}px`;
    sizeOutput.textContent = `${sizeInput.value}px`;
  };

  for (const button of toolButtons) {
    button.addEventListener("click", () => {
      const previousSize = Number(sizeInput.value);
      if (tool === "pen") {
        penSize = Math.min(MAX_PEN_SIZE, Math.max(MIN_PEN_SIZE, previousSize));
      } else {
        eraserSize = Math.min(
          MAX_ERASER_SIZE,
          Math.max(MIN_ERASER_SIZE, previousSize),
        );
      }
      const nextTool = button.dataset.tool;
      if (nextTool === "pen" || nextTool === "eraser") {
        tool = nextTool;
      }
      syncToolUi();
    });
  }

  for (const button of colorButtons) {
    button.addEventListener("click", () => {
      const color = button.dataset.color;
      if (
        color &&
        PENCIL_COLORS.includes(color as (typeof PENCIL_COLORS)[number])
      ) {
        penColor = color;
      }
      syncToolUi();
      if (colorPalette.contains(button)) {
        colorPalette.hidden = true;
        colorPickerTrigger.setAttribute("aria-expanded", "false");
        colorPickerTrigger.focus();
      }
    });
  }

  const openColorPicker = (): void => {
    colorPalette.hidden = false;
    colorPickerTrigger.setAttribute("aria-expanded", "true");
    const selectedButton =
      colorPalette.querySelector<HTMLButtonElement>(
        '[data-color][aria-pressed="true"]',
      ) ?? colorPalette.querySelector<HTMLButtonElement>("[data-color]");
    selectedButton?.focus();
  };

  const closeColorPicker = (restoreFocus = false): void => {
    colorPalette.hidden = true;
    colorPickerTrigger.setAttribute("aria-expanded", "false");
    if (restoreFocus) {
      colorPickerTrigger.focus();
    }
  };

  colorPickerTrigger.addEventListener("click", () => {
    if (colorPalette.hidden) {
      openColorPicker();
    } else {
      closeColorPicker();
    }
  });

  colorPalette.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeColorPicker(true);
    }
  });

  document.addEventListener("click", (event) => {
    if (
      !colorPalette.hidden &&
      event.target instanceof Node &&
      !colorPicker.contains(event.target)
    ) {
      closeColorPicker();
    }
  });

  sizeInput.addEventListener("input", () => {
    const nextSize = Number(sizeInput.value);
    if (tool === "pen") {
      penSize = Math.min(MAX_PEN_SIZE, Math.max(MIN_PEN_SIZE, nextSize));
    } else {
      eraserSize = Math.min(
        MAX_ERASER_SIZE,
        Math.max(MIN_ERASER_SIZE, nextSize),
      );
    }
    syncToolUi();
  });

  undoButton.addEventListener("click", () => {
    engine.undo();
  });
  redoButton.addEventListener("click", () => {
    engine.redo();
  });
  clearButton.addEventListener("click", () => {
    if (clearDialog?.showModal) {
      clearDialog.showModal();
      return;
    }
    if (window.confirm(t("clear.nativeConfirm"))) {
      engine.clear();
    }
  });

  clearDialog
    ?.querySelector<HTMLButtonElement>('[data-clear-confirm="true"]')
    ?.addEventListener("click", () => {
      engine.clear();
      clearDialog.close();
    });
  clearDialog
    ?.querySelector<HTMLButtonElement>("[data-clear-cancel]")
    ?.addEventListener("click", () => clearDialog.close());

  const handleShortcut = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target?.matches("input, textarea, select, [contenteditable='true']")) {
      return;
    }

    if (!(event.ctrlKey || event.metaKey)) {
      return;
    }

    const key = event.key.toLowerCase();
    if (key === "z" && event.shiftKey) {
      event.preventDefault();
      engine.redo();
    } else if (key === "z") {
      event.preventDefault();
      engine.undo();
    } else if (key === "y") {
      event.preventDefault();
      engine.redo();
    }
  };
  window.addEventListener("keydown", handleShortcut);

  form.addEventListener("input", () => {
    saveCurrentDraft();
  });
  window.addEventListener("pagehide", () => {
    void draftSaver.flush();
  });

  const initializeDraft = async (): Promise<void> => {
    const draft = await loadDraft();
    if (!draft) {
      return;
    }

    restoringDraft = true;
    engine.restore(draft.recording);
    descriptionInput.value = draft.form.description ?? "";
    nicknameInput.value = draft.form.nickname;
    emailInput.value = draft.form.email ?? "";
    websiteInput.value = draft.form.website ?? "";
    restoringDraft = false;
    undoButton.disabled = !engine.canUndo;
    redoButton.disabled = !engine.canRedo;
    draftStatus.textContent = t("workbench.draftRestored");
  };

  const initializeConfig = async (): Promise<PublicConfig> => {
    configPromise ??= fetchPublicConfig();
    const config = await configPromise;
    descriptionInput.maxLength = config.maxDescriptionLength;

    if (!config.submissionEnabled) {
      publishButton.disabled = true;
      publishButton.textContent = t("workbench.submissionsClosed");
    }

    if (
      config.turnstileEnabled &&
      config.turnstileSiteKey &&
      turnstileContainer &&
      !turnstile
    ) {
      turnstileContainer.hidden = false;
      try {
        turnstile = await mountTurnstile(
          turnstileContainer,
          config.turnstileSiteKey,
        );
      } catch (error) {
        setStatus(
          error instanceof Error
            ? error.message
            : t("workbench.turnstileFailed"),
          true,
        );
      }
    }

    return config;
  };

  void initializeDraft();
  void initializeConfig().catch((error: unknown) => {
    setStatus(
      error instanceof Error ? error.message : t("workbench.configFailed"),
      true,
    );
  });

  const submitWork = async (): Promise<void> => {
    if (publishing) {
      return;
    }

    publishing = true;
    publishButton.disabled = true;
    publishButton.classList.add("is-busy");
    const originalLabel = publishButton.textContent ?? t("form.publish");
    publishButton.textContent = t("workbench.publishing");
    setStatus("");

    try {
      const fields = normalizeWorkFields({
        description: descriptionInput.value,
        nickname: nicknameInput.value,
        email: emailInput.value,
        website: websiteInput.value,
      });
      const fieldErrors = validateWorkFields(fields, {
        descriptionMaxLength: descriptionInput.maxLength,
      });
      if (Object.keys(fieldErrors).length > 0) {
        throw new ApiError(
          400,
          "VALIDATION_ERROR",
          Object.values(fieldErrors).join(" "),
          { fields: fieldErrors },
        );
      }

      const recording = engine.getRecording();
      if (engine.getReplayState().cursor === 0) {
        throw new ApiError(400, "EMPTY_CANVAS", t("workbench.emptyCanvas"));
      }

      const config = await initializeConfig();
      if (!config.submissionEnabled) {
        throw new ApiError(
          403,
          "SUBMISSIONS_DISABLED",
          t("workbench.submissionsDisabled"),
        );
      }

      const original = await canvasToBlob(
        canvas as unknown as {
          toBlob(callback: BlobCallback, type?: string, quality?: number): void;
        },
        "image/png",
      );
      const thumbnail = await createThumbnailBlob(
        canvas,
        canvas.width,
        canvas.height,
        480,
      );
      const recordingJson = JSON.stringify(recording);
      const compressedRecording = await gzipJson(recordingJson);

      if (compressedRecording.byteLength > config.maxRecordingBytes) {
        throw new ApiError(
          413,
          "RECORDING_TOO_LARGE",
          t("workbench.recordingTooLarge"),
        );
      }

      const formData = new FormData();
      for (const [key, value] of Object.entries(fields)) {
        formData.set(key, value);
      }
      formData.set("original", original, "original.png");
      formData.set("thumbnail", thumbnail, "thumbnail.webp");
      formData.set(
        "recording",
        new Blob([compressedRecording], { type: "application/gzip" }),
        "recording.json.gz",
      );
      if (config.turnstileEnabled) {
        const token = turnstile?.getToken() ?? "";
        if (!token) {
          throw new ApiError(
            400,
            "TURNSTILE_REQUIRED",
            t("workbench.turnstileRequired"),
          );
        }
        formData.set("turnstileToken", token);
      }

      const { work, moderation } = await publishWork(formData);
      draftSaver.cancel();
      restoringDraft = true;
      engine.reset();
      restoringDraft = false;
      form.reset();
      nicknameInput.value = fields.nickname;
      emailInput.value = fields.email;
      websiteInput.value = fields.website;
      try {
        await saveDraft({
          recording: engine.getRecording({ finalizeLive: false }),
          form: getDraftFields(),
        });
        draftStatus.textContent = t("workbench.draftSaved");
      } catch {
        draftStatus.textContent = t("workbench.draftCleanupFailed");
      }

      if (moderation) {
        // 审核模式：作品待站长审核，不跳转详情页（详情页对未公开作品返回 404）
        turnstile?.reset();
        status.replaceChildren(
          (() => {
            const ok = document.createElement("p");
            ok.className = "form-status form-status-ok";
            ok.textContent = t("workbench.moderationPending");
            return ok;
          })(),
        );
        root.dispatchEvent(
          new CustomEvent<PublicWork>("doodlebook:published", {
            bubbles: true,
            detail: work,
          }),
        );
        return;
      }

      if (root.dataset.embed === "true") {
        turnstile?.reset();
        const link = document.createElement("a");
        link.href = `/works/${encodeURIComponent(work.id)}`;
        link.target = "_blank";
        link.rel = "noopener";
        link.textContent = t("workbench.publishedLink");
        status.replaceChildren(link);
        root.dispatchEvent(
          new CustomEvent<PublicWork>("doodlebook:published", {
            bubbles: true,
            detail: work,
          }),
        );
      } else {
        location.assign(
          new URL(`/works/${encodeURIComponent(work.id)}`, work.imageUrl).href,
        );
      }
    } catch (error) {
      const message =
        error instanceof ApiError
          ? formatErrorDetails(error, descriptionInput.maxLength || 500)
          : error instanceof Error
            ? error.message
            : t("workbench.publishFailed");
      setStatus(message, true);
      if (error instanceof ApiError && error.code === "TURNSTILE_FAILED") {
        turnstile?.reset();
      }
    } finally {
      publishing = false;
      publishButton.disabled = false;
      publishButton.classList.remove("is-busy");
      publishButton.textContent = originalLabel;
    }
  };

  publishButton.addEventListener("pointerdown", (event) => {
    if (
      publishButton.disabled ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }
    const rect = publishButton.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 2.2;
    const ripple = document.createElement("span");
    ripple.className = "button-ripple";
    ripple.style.width = `${size}px`;
    ripple.style.height = `${size}px`;
    ripple.style.left = `${event.clientX - rect.left - size / 2}px`;
    ripple.style.top = `${event.clientY - rect.top - size / 2}px`;
    ripple.addEventListener("animationend", () => ripple.remove(), {
      once: true,
    });
    publishButton.append(ripple);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    void submitWork();
  });

  syncToolUi();
  undoButton.disabled = true;
  redoButton.disabled = true;
};
