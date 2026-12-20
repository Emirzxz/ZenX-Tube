// lib/indexedDB.ts
// Robust, lightweight IndexedDB wrapper for ZenX Tube offline data storage

const DB_NAME = 'ZenXDB';
const DB_VERSION = 1;

export interface AppStateData {
  subscribedChannelIds: string[];
  likedVideoIds: string[];
  dislikedVideoIds: string[];
  watchLaterIds: string[];
  historyVideoIds: string[];
  isDarkMode?: boolean;
}

let dbInstance: IDBDatabase | null = null;
let dbPromise: Promise<IDBDatabase> | null = null;

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB is only available in browser'));
    }

    if (dbInstance) {
      return resolve(dbInstance);
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      // Object store for key-value application state
      if (!db.objectStoreNames.contains('userState')) {
        db.createObjectStore('userState', { keyPath: 'key' });
      }
    };

    request.onsuccess = (event) => {
      dbInstance = (event.target as IDBOpenDBRequest).result;
      // Another tab may request a version upgrade: release our connection
      // instead of blocking that tab forever.
      dbInstance.onversionchange = () => {
        dbInstance?.close();
        dbInstance = null;
        dbPromise = null;
      };
      resolve(dbInstance);
    };

    request.onerror = (event) => {
      console.warn('IndexedDB open error:', (event.target as IDBOpenDBRequest).error);
      reject((event.target as IDBOpenDBRequest).error);
    };

    // Fires when another tab holds an older version open. We reject instead
    // of hanging forever; callers fall back to localStorage.
    request.onblocked = () => {
      console.warn('IndexedDB open blocked by another tab holding an old version.');
      reject(new Error('IndexedDB open blocked'));
    };
  });
}

function getDB(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = openDB().catch((err) => {
      // Do not cache a failed open: allow a later retry (e.g. after the
      // blocking tab is closed).
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

export async function getStoredItem<T>(key: string, defaultValue: T): Promise<T> {
  try {
    const db = await getDB();
    return await new Promise<T>((resolve) => {
      const tx = db.transaction('userState', 'readonly');
      const store = tx.objectStore('userState');
      const req = store.get(key);

      req.onsuccess = () => {
        if (req.result && req.result.value !== undefined) {
          resolve(req.result.value as T);
        } else {
          resolve(defaultValue);
        }
      };

      req.onerror = () => {
        resolve(defaultValue);
      };
    });
  } catch (err) {
    console.warn(`IndexedDB read fallback for "${key}":`, err);
    // Fallback to localStorage if IndexedDB is blocked
    try {
      if (typeof window !== 'undefined') {
        const local = localStorage.getItem(`zenx_${key}`);
        if (local) return JSON.parse(local) as T;
      }
    } catch {}
    return defaultValue;
  }
}

export async function setStoredItem<T>(key: string, value: T): Promise<void> {
  try {
    const db = await getDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction('userState', 'readwrite');
      const store = tx.objectStore('userState');
      const req = store.put({ key, value });

      req.onsuccess = () => {
        // Mirror to localStorage as a backup for environments where
        // IndexedDB is later evicted.
        try {
          if (typeof window !== 'undefined') {
            localStorage.setItem(`zenx_${key}`, JSON.stringify(value));
          }
        } catch {}
        resolve();
      };

      req.onerror = () => {
        reject(req.error);
      };

      // Resolve after the transaction actually commits, so a failing disk
      // write is not reported as success.
      tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
  } catch (err) {
    console.warn(`IndexedDB write fallback for "${key}":`, err);
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem(`zenx_${key}`, JSON.stringify(value));
      }
    } catch {}
  }
}
