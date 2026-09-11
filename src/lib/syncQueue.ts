"use client";

import { doc, setDoc, deleteDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export type SyncCollection =
  | "workout_logs"
  | "exercises"
  | "templates"
  | "body_measurements"
  | "assessments"
  | "pinned_notes"
  | "users";

export type SyncAction = "set" | "delete";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type SyncData = any;

export interface SyncQueueItem {
  id: string;
  collection: SyncCollection;
  docId: string;
  action: SyncAction;
  data?: SyncData;
  timestamp: number;
}

export type SyncStatus = "synced" | "syncing" | "offline" | "pending";

const STORAGE_KEY = "liftlog_sync_queue";

// Read current queue from localStorage
export const getSyncQueue = (): SyncQueueItem[] => {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch (e) {
    console.error("Failed to parse sync queue from localStorage:", e);
    return [];
  }
};

// Write queue to localStorage
const saveSyncQueue = (queue: SyncQueueItem[]): void => {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  } catch (e) {
    console.error("Failed to persist sync queue to localStorage:", e);
  }
};

// Add or update an operation in the queue
export const addToSyncQueue = (
  item: Omit<SyncQueueItem, "id" | "timestamp">
): SyncQueueItem => {
  const queue = getSyncQueue();

  // Deduplicate / compact queue for the same docId + collection
  const existingIdx = queue.findIndex(
    (q) => q.collection === item.collection && q.docId === item.docId
  );

  if (existingIdx !== -1) {
    // If previous was set and new is delete, or both are set, update in place with existing ID
    const updatedItem: SyncQueueItem = {
      ...item,
      id: queue[existingIdx].id,
      timestamp: Date.now(),
    };
    queue[existingIdx] = updatedItem;
    saveSyncQueue(queue);
    return updatedItem;
  }

  const newItem: SyncQueueItem = {
    ...item,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  queue.push(newItem);
  saveSyncQueue(queue);
  return newItem;
};

// Remove completed item from queue
export const removeFromSyncQueue = (id: string): void => {
  const queue = getSyncQueue();
  const filtered = queue.filter((q) => q.id !== id);
  saveSyncQueue(filtered);
};

// Clear entire queue
export const clearSyncQueue = (): void => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(STORAGE_KEY);
};

// Count pending operations
export const getPendingSyncCount = (): number => {
  return getSyncQueue().length;
};

// Process all pending items against Firestore
export const processSyncQueue = async (
  uid: string
): Promise<{ success: number; failed: number }> => {
  if (typeof window === "undefined" || !navigator.onLine) {
    return { success: 0, failed: 0 };
  }

  const queue = getSyncQueue();
  if (queue.length === 0) {
    return { success: 0, failed: 0 };
  }

  let successCount = 0;
  let failedCount = 0;

  for (const item of [...queue]) {
    try {
      if (item.collection === "users") {
        // User profile root document: users/{uid}
        const userRef = doc(db, "users", uid);
        if (item.action === "set") {
          await setDoc(userRef, item.data, { merge: true });
        }
      } else if (item.collection === "pinned_notes") {
        // Pinned notes: users/{uid}/pinned_notes/main
        const noteRef = doc(db, "users", uid, "pinned_notes", "main");
        if (item.action === "set") {
          await setDoc(noteRef, item.data, { merge: true });
        }
      } else {
        // Subcollections: users/{uid}/{collection}/{docId}
        const docRef = doc(db, "users", uid, item.collection, item.docId);
        if (item.action === "set") {
          await setDoc(docRef, item.data);
        } else if (item.action === "delete") {
          await deleteDoc(docRef);
        }
      }

      removeFromSyncQueue(item.id);
      successCount++;
    } catch (error) {
      console.warn(`Sync failed for item ${item.id} (${item.collection}/${item.docId}):`, error);
      failedCount++;
      // Stop sequential processing if network appears offline or disrupted
      break;
    }
  }

  return { success: successCount, failed: failedCount };
};
