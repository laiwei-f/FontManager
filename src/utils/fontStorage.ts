const STORAGE_SAVED_PATHS = 'typefolio_saved_paths_v1';
const LEGACY_BUFFER_DB = 'TypeFolioLocalDB';
const HANDLE_DB_NAME = 'TypeFolioHandleDB';
const HANDLE_DB_VERSION = 1;
const HANDLE_STORE_NAME = 'font_handles';

export interface SavedPathsState {
  savedPaths: string[];
  excludedPaths: string[];
}

export interface StoredBrowserHandle {
  key: string;
  name: string;
  kind: 'file' | 'directory';
  handle: FileSystemHandle;
  addedAt: number;
}

/**
 * Remove the legacy buffer-copying database if it exists from older builds
 * so no duplicated font bytes remain stored on disk.
 */
export function cleanupLegacyBufferDB(): void {
  try {
    if (typeof indexedDB !== 'undefined') {
      indexedDB.deleteDatabase(LEGACY_BUFFER_DB);
    }
  } catch {
    // ignore
  }
}

function normalizePathKey(p: string): string {
  return p.trim().replace(/[\\/]+$/, '').toLowerCase();
}

export function loadSavedNativePaths(): SavedPathsState {
  try {
    const raw = localStorage.getItem(STORAGE_SAVED_PATHS);
    if (!raw) return { savedPaths: [], excludedPaths: [] };
    const parsed = JSON.parse(raw) as Partial<SavedPathsState>;
    return {
      savedPaths: Array.isArray(parsed.savedPaths)
        ? parsed.savedPaths.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : [],
      excludedPaths: Array.isArray(parsed.excludedPaths)
        ? parsed.excludedPaths.filter((x): x is string => typeof x === 'string' && x.length > 0)
        : [],
    };
  } catch {
    return { savedPaths: [], excludedPaths: [] };
  }
}

export function saveNativePaths(state: SavedPathsState): void {
  try {
    localStorage.setItem(STORAGE_SAVED_PATHS, JSON.stringify(state));
  } catch {
    // ignore
  }
}

export function addSavedNativePaths(incomingPaths: string[]): SavedPathsState {
  const current = loadSavedNativePaths();
  const nextSaved = [...current.savedPaths];
  const existingKeys = new Set(nextSaved.map(normalizePathKey));
  const incomingKeys = new Set(incomingPaths.map(normalizePathKey));

  for (const p of incomingPaths) {
    const key = normalizePathKey(p);
    if (key && !existingKeys.has(key)) {
      existingKeys.add(key);
      nextSaved.push(p);
    }
  }

  // If the user explicitly re-imported a path or a parent folder of a previously excluded file, un-exclude it
  const nextExcluded = current.excludedPaths.filter((ex) => {
    const exKey = normalizePathKey(ex);
    if (incomingKeys.has(exKey)) return false;
    for (const incKey of incomingKeys) {
      if (exKey.startsWith(`${incKey}/`) || exKey.startsWith(`${incKey}\\`)) {
        return false;
      }
    }
    return true;
  });

  const nextState = { savedPaths: nextSaved, excludedPaths: nextExcluded };
  saveNativePaths(nextState);
  return nextState;
}

export function excludeNativePaths(pathsToRemove: string[]): SavedPathsState {
  const current = loadSavedNativePaths();
  const removeKeys = new Set(pathsToRemove.map(normalizePathKey));

  const nextSaved = current.savedPaths.filter(
    (p) => !removeKeys.has(normalizePathKey(p))
  );

  const nextExcluded = [...current.excludedPaths];
  const excludedSet = new Set(nextExcluded.map(normalizePathKey));

  for (const p of pathsToRemove) {
    const k = normalizePathKey(p);
    if (!k) continue;
    const wasDirectSaved = current.savedPaths.some(
      (sp) => normalizePathKey(sp) === k
    );
    if (!wasDirectSaved && !excludedSet.has(k)) {
      excludedSet.add(k);
      nextExcluded.push(p);
    }
  }

  const nextState = { savedPaths: nextSaved, excludedPaths: nextExcluded };
  saveNativePaths(nextState);
  return nextState;
}

export function clearSavedNativePaths(): void {
  try {
    localStorage.removeItem(STORAGE_SAVED_PATHS);
  } catch {
    // ignore
  }
}

function openHandleDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(HANDLE_DB_NAME, HANDLE_DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(HANDLE_STORE_NAME)) {
        db.createObjectStore(HANDLE_STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Store ONLY lightweight FileSystemHandle references (never font file bytes).
 */
export async function saveBrowserHandles(
  handles: FileSystemHandle[]
): Promise<void> {
  if (handles.length === 0) return;
  try {
    const db = await openHandleDB();
    const existing = await new Promise<StoredBrowserHandle[]>((resolve) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
      const req = tx.objectStore(HANDLE_STORE_NAME).getAll();
      req.onsuccess = () =>
        resolve((req.result as StoredBrowserHandle[]) || []);
      req.onerror = () => resolve([]);
    });

    const toSave: StoredBrowserHandle[] = [];
    for (const handle of handles) {
      let alreadyExists = false;
      for (const item of existing) {
        try {
          if (await item.handle.isSameEntry(handle)) {
            alreadyExists = true;
            break;
          }
        } catch {
          // ignore
        }
      }
      if (!alreadyExists) {
        toSave.push({
          key: `${handle.kind}::${handle.name}::${Date.now()}_${Math.random()
            .toString(36)
            .slice(2, 7)}`,
          name: handle.name,
          kind: handle.kind,
          handle,
          addedAt: Date.now(),
        });
      }
    }

    if (toSave.length > 0) {
      await new Promise<void>((resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(HANDLE_STORE_NAME);
        for (const rec of toSave) {
          store.put(rec);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    }
    db.close();
  } catch {
    // ignore
  }
}

export async function loadBrowserHandles(): Promise<StoredBrowserHandle[]> {
  try {
    const db = await openHandleDB();
    const records = await new Promise<StoredBrowserHandle[]>(
      (resolve, reject) => {
        const tx = db.transaction(HANDLE_STORE_NAME, 'readonly');
        const req = tx.objectStore(HANDLE_STORE_NAME).getAll();
        req.onsuccess = () =>
          resolve((req.result as StoredBrowserHandle[]) || []);
        req.onerror = () => reject(req.error);
      }
    );
    db.close();
    return records;
  } catch {
    return [];
  }
}

export async function clearBrowserHandles(): Promise<void> {
  try {
    const db = await openHandleDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(HANDLE_STORE_NAME, 'readwrite');
      tx.objectStore(HANDLE_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // ignore
  }
}
