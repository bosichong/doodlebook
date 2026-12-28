import type { Recording } from "@doodlebook/data-model";

const DATABASE_NAME = "doodlebook";
const DATABASE_VERSION = 1;
const DRAFT_STORE = "drafts";
const CURRENT_DRAFT_KEY = "current";

export interface WorkDraftForm {
  nickname: string;
  email?: string;
  website: string;
  title?: string;
  description?: string;
}

export interface WorkDraft {
  version: 1;
  recording: Recording;
  form: WorkDraftForm;
  updatedAt: number;
}

const openDatabase = (): Promise<IDBDatabase> =>
  new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is unavailable."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(DRAFT_STORE)) {
        request.result.createObjectStore(DRAFT_STORE);
      }
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });

const runTransaction = async <T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> => {
  const database = await openDatabase();

  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(DRAFT_STORE, mode);
      const request = operation(transaction.objectStore(DRAFT_STORE));
      request.onerror = () => reject(request.error);
      request.onsuccess = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
    });
  } finally {
    database.close();
  }
};

export const saveDraft = async (
  draft: Omit<WorkDraft, "version" | "updatedAt">,
): Promise<void> => {
  const value: WorkDraft = {
    version: 1,
    ...draft,
    updatedAt: Date.now(),
  };
  await runTransaction("readwrite", (store) =>
    store.put(value, CURRENT_DRAFT_KEY),
  );
};

export const loadDraft = async (): Promise<WorkDraft | null> => {
  try {
    const value = await runTransaction<WorkDraft | undefined>(
      "readonly",
      (store) =>
        store.get(CURRENT_DRAFT_KEY) as IDBRequest<WorkDraft | undefined>,
    );
    return value?.version === 1 ? value : null;
  } catch {
    return null;
  }
};

export const clearDraft = async (): Promise<void> => {
  await runTransaction("readwrite", (store) => store.delete(CURRENT_DRAFT_KEY));
};

export interface DebouncedDraftSaver {
  schedule(draft: Omit<WorkDraft, "version" | "updatedAt">): void;
  flush(): Promise<void>;
  cancel(): void;
}

export const createDebouncedDraftSaver = (
  save: typeof saveDraft = saveDraft,
  delayMs = 500,
): DebouncedDraftSaver => {
  let timeout: ReturnType<typeof setTimeout> | null = null;
  let pending: Omit<WorkDraft, "version" | "updatedAt"> | null = null;
  let lastWrite = Promise.resolve();

  const flush = async (): Promise<void> => {
    if (timeout !== null) {
      clearTimeout(timeout);
      timeout = null;
    }

    if (!pending) {
      await lastWrite;
      return;
    }

    const draft = pending;
    pending = null;
    lastWrite = save(draft);
    await lastWrite;
  };

  return {
    schedule(draft) {
      pending = draft;

      if (timeout !== null) {
        clearTimeout(timeout);
      }

      timeout = setTimeout(() => {
        void flush();
      }, delayMs);
    },
    flush,
    cancel() {
      if (timeout !== null) {
        clearTimeout(timeout);
      }
      timeout = null;
      pending = null;
    },
  };
};
