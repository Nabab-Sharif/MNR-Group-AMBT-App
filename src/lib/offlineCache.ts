interface CacheEntry<T> {
  key: string;
  value: T;
  updatedAt: number;
}

const DATABASE_NAME = "ambt-offline-cache";
const STORE_NAME = "snapshots";
const DATABASE_VERSION = 1;

let databasePromise: Promise<IDBDatabase> | null = null;

const openDatabase = (): Promise<IDBDatabase> => {
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB is not available in this browser"));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "key" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open offline cache"));
  }).catch((error) => {
    databasePromise = null;
    throw error;
  });

  return databasePromise;
};

export async function readOfflineCache<T>(key: string): Promise<T | null> {
  try {
    const database = await openDatabase();
    return await new Promise((resolve, reject) => {
      const request = database
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get(key);
      request.onsuccess = () => {
        const entry = request.result as CacheEntry<T> | undefined;
        resolve(entry?.value ?? null);
      };
      request.onerror = () => reject(request.error || new Error("Could not read offline cache"));
    });
  } catch (error) {
    console.warn(`Offline cache read failed for "${key}"`, error);
    return null;
  }
}

export async function writeOfflineCache<T>(key: string, value: T): Promise<void> {
  try {
    const database = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.objectStore(STORE_NAME).put({ key, value, updatedAt: Date.now() });
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error || new Error("Could not write offline cache"));
      transaction.onabort = () => reject(transaction.error || new Error("Offline cache write was aborted"));
    });
  } catch (error) {
    console.warn(`Offline cache write failed for "${key}"`, error);
  }
}
