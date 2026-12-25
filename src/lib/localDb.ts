export interface BoundProfileOverride {
  key: string; // steamId64 or lowercase player id
  premierRating: number | null;
  shareCode?: string;
  updatedAt: string;
}

const DB_NAME = 'cs2_pulse_local_db';
const DB_VERSION = 1;
const STORE_NAME = 'profile_bindings';
const LS_FALLBACK_KEY = 'cs2_pulse_bindings_v1';

function openIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveProfileBinding(binding: BoundProfileOverride): Promise<void> {
  const normalized: BoundProfileOverride = {
    ...binding,
    key: binding.key.trim().toLowerCase(),
  };

  // Persist in IndexedDB as primary store
  const db = await openIndexedDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(normalized);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  // Sync mirror in localStorage for instant availability
  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, BoundProfileOverride>) : {};
    map[normalized.key] = normalized;
    window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota errors
  }
}

export async function loadProfileBinding(key: string): Promise<BoundProfileOverride | null> {
  const normKey = key.trim().toLowerCase();
  if (!normKey) return null;

  const db = await openIndexedDb();
  if (db) {
    const fromIdb = await new Promise<BoundProfileOverride | null>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(normKey);
        req.onsuccess = () => {
          db.close();
          resolve((req.result as BoundProfileOverride | undefined) ?? null);
        };
        req.onerror = () => {
          db.close();
          resolve(null);
        };
      } catch {
        db.close();
        resolve(null);
      }
    });
    if (fromIdb) return fromIdb;
  }

  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return null;
    const map = JSON.parse(raw) as Record<string, BoundProfileOverride>;
    return map[normKey] ?? null;
  } catch {
    return null;
  }
}

export async function clearProfileBinding(key: string): Promise<void> {
  const normKey = key.trim().toLowerCase();
  const db = await openIndexedDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(normKey);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  try {
    const raw = window.localStorage.getItem(LS_FALLBACK_KEY);
    if (raw) {
      const map = JSON.parse(raw) as Record<string, BoundProfileOverride>;
      delete map[normKey];
      window.localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(map));
    }
  } catch {
    // Ignore
  }
}

export function isValidCs2ShareCode(code: string): boolean {
  return /^CSGO(-[A-Za-z0-9]{5}){5}$/.test(code.trim());
}
