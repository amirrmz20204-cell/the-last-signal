import type { Progress, Settings } from '../game/types';

export interface SaveData {
  version: number;
  progress: Progress;
  settings: Settings;
  savedAt: number;
}

const DB_NAME = 'last-signal-save';
const STORE_NAME = 'save';
const KEY = 'slot-1';

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is not available'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Cannot open IndexedDB'));
  });
}

export async function loadSave(): Promise<Partial<SaveData> | null> {
  try {
    const db = await openDB();
    const data = await new Promise<Partial<SaveData> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(KEY);
      req.onsuccess = () => resolve((req.result as Partial<SaveData>) ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return data;
  } catch {
    try {
      const raw = localStorage.getItem(DB_NAME);
      return raw ? (JSON.parse(raw) as Partial<SaveData>) : null;
    } catch {
      return null;
    }
  }
}

export async function writeSave(data: SaveData): Promise<boolean> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(data, KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
    db.close();
    // Mirror a compact copy for extra resilience on private browsing modes.
    try {
      localStorage.setItem(DB_NAME + ':meta', JSON.stringify({ savedAt: data.savedAt, unlocked: data.progress.unlockedLevel }));
    } catch {
      /* ignore */
    }
    return true;
  } catch {
    try {
      localStorage.setItem(DB_NAME, JSON.stringify(data));
      return true;
    } catch {
      return false;
    }
  }
}

export async function clearSave(): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    /* ignore */
  }
  try {
    localStorage.removeItem(DB_NAME);
    localStorage.removeItem(DB_NAME + ':meta');
  } catch {
    /* ignore */
  }
}
