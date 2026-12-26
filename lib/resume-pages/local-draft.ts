"use client";

import type { ResumePageDraft } from "@/lib/resume-pages/types";

const DB_NAME = "ai-job-assistant-resume-pages";
const STORE_NAME = "drafts";
const DB_VERSION = 1;
const FALLBACK_PREFIX = "ai-job-assistant:resume-draft:";

export interface LocalDraftRecord {
  pageId: string;
  draft: ResumePageDraft;
  baseRevision: number;
  updatedAt: number;
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "pageId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function fallbackKey(pageId: string) {
  return `${FALLBACK_PREFIX}${pageId}`;
}

export async function saveLocalDraft(record: LocalDraftRecord): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put(record);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  } catch {
    window.localStorage.setItem(fallbackKey(record.pageId), JSON.stringify(record));
  }
}

export async function loadLocalDraft(
  pageId: string,
): Promise<LocalDraftRecord | null> {
  if (typeof window === "undefined") return null;
  try {
    const database = await openDatabase();
    const record = await new Promise<LocalDraftRecord | null>(
      (resolve, reject) => {
        const request = database
          .transaction(STORE_NAME, "readonly")
          .objectStore(STORE_NAME)
          .get(pageId);
        request.onsuccess = () =>
          resolve((request.result as LocalDraftRecord | undefined) ?? null);
        request.onerror = () => reject(request.error);
      },
    );
    database.close();
    return record;
  } catch {
    const raw = window.localStorage.getItem(fallbackKey(pageId));
    if (!raw) return null;
    try {
      return JSON.parse(raw) as LocalDraftRecord;
    } catch {
      return null;
    }
  }
}

export async function clearLocalDraft(pageId: string): Promise<void> {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(fallbackKey(pageId));
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).delete(pageId);
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  } catch {
    // localStorage fallback has already been cleared.
  }
}

export async function clearAllLocalDrafts(): Promise<void> {
  if (typeof window === "undefined") return;
  const keys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (key?.startsWith(FALLBACK_PREFIX)) keys.push(key);
  }
  keys.forEach((key) => window.localStorage.removeItem(key));
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).clear();
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    });
    database.close();
  } catch {
    // Nothing else to clear if IndexedDB is unavailable.
  }
}
