import type { Rules } from './rules';

export interface Definition {
  text: string;
  savedAt: string;
}

interface Records {
  definition: Definition;
  rules: Rules;
}

const DB_NAME = 'just-in-case';
const STORE = 'records';

let connection: Promise<IDBDatabase> | undefined;

function open(): Promise<IDBDatabase> {
  connection ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => {
      const db = request.result;
      // Browsers can close the connection while the app is in the background.
      db.onclose = () => (connection = undefined);
      db.onversionchange = () => {
        db.close();
        connection = undefined;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function load<K extends keyof Records>(key: K): Promise<Records[K] | undefined> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const request = db.transaction(STORE).objectStore(STORE).get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function save<K extends keyof Records>(key: K, value: Records[K]): Promise<void> {
  const db = await open();
  await new Promise<void>((resolve, reject) => {
    const transaction = db.transaction(STORE, 'readwrite');
    transaction.objectStore(STORE).put(value, key);
    // Wait for the whole transaction: a single write can succeed and still be rolled back.
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error);
  });
  // Asks the browser not to clear these answers when the device runs low on space.
  void navigator.storage?.persist?.().catch(() => {});
}
