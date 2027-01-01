import { DB_NAME, DB_VERSION, STORES } from './schema';

let dbPromise: Promise<IDBDatabase> | null = null;

/**
 * Opens the versioned IndexedDB database using additive, data-preserving migrations.
 * Future app versions only add missing stores/indexes and never drop user data.
 */
export function openDatabase(dbName: string = DB_NAME): Promise<IDBDatabase> {
  if (dbName === DB_NAME && dbPromise) {
    return dbPromise;
  }

  const promise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(dbName, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }

      if (!db.objectStoreNames.contains(STORES.MODULE_SETTINGS)) {
        db.createObjectStore(STORES.MODULE_SETTINGS, { keyPath: 'moduleId' });
      }

      if (!db.objectStoreNames.contains(STORES.CARDS)) {
        const cards = db.createObjectStore(STORES.CARDS, { keyPath: 'taskKey' });
        cards.createIndex('byModule', 'moduleId', { unique: false });
        cards.createIndex('byModuleDue', ['moduleId', 'nextDueAt'], { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.SESSIONS)) {
        const sessions = db.createObjectStore(STORES.SESSIONS, { keyPath: 'id' });
        sessions.createIndex('byModule', 'moduleId', { unique: false });
        sessions.createIndex('byStartedAt', 'startedAt', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.ATTEMPTS)) {
        const attempts = db.createObjectStore(STORES.ATTEMPTS, { keyPath: 'id' });
        attempts.createIndex('bySession', 'sessionId', { unique: false });
        attempts.createIndex('byModule', 'moduleId', { unique: false });
        attempts.createIndex('byTimestamp', 'timestamp', { unique: false });
      }

      if (!db.objectStoreNames.contains(STORES.LEARNING_PROGRESS)) {
        const learn = db.createObjectStore(STORES.LEARNING_PROGRESS, { keyPath: 'unitKey' });
        learn.createIndex('byModule', 'moduleId', { unique: false });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        if (dbName === DB_NAME) {
          dbPromise = null;
        }
      };
      resolve(db);
    };

    request.onerror = () => {
      if (dbName === DB_NAME) {
        dbPromise = null;
      }
      reject(request.error ?? new Error('IndexedDB konnte nicht geöffnet werden.'));
    };
  });

  if (dbName === DB_NAME) {
    dbPromise = promise;
  }

  return promise;
}

export function resetDbConnectionCache(): void {
  if (dbPromise) {
    void dbPromise.then((db) => db.close()).catch(() => undefined);
    dbPromise = null;
  }
}

export function reqToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaktion abgebrochen'));
  });
}
