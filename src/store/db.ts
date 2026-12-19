import { storage, type Match } from './storage';

/**
 * Finished matches live in IndexedDB: a database on the phone that may use a large part of the free space,
 * where localStorage stops at about 5 MB (some 1000 matches). One record per match, so saving a new match
 * writes only that match.
 */

const DB_NAME = 'oche';
const STORE = 'matches';
const LEGACY_KEY = 'oche.history.v1';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(STORE)) req.result.createObjectStore(STORE, { keyPath: 'id' });
    };
    req.onsuccess = () => {
      const db = req.result;
      // A newer version of the app (in another tab, say) wants the database: step aside, and open again next time.
      db.onversionchange = () => {
        db.close();
        opening = null;
      };
      resolve(db);
    };
    req.onerror = () => reject(req.error);
    req.onblocked = () => reject(new Error('blocked'));
  });
  return opening;
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('aborted'));
  });
}

const when = (m: Match) => m.finishedAt ?? m.startedAt;

function readLegacy(): Match[] {
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    return raw ? (JSON.parse(raw) as Match[]) : [];
  } catch {
    return [];
  }
}

/** Whether matches are in IndexedDB, or still in localStorage because this browser has no working IndexedDB. */
export let usingDb = false;

/**
 * All finished matches, newest first. The first time, matches saved by an older version in localStorage
 * move over; they are taken out of localStorage only once the database holds them.
 */
export async function loadHistory(): Promise<Match[]> {
  let db: IDBDatabase;
  try {
    db = await open();
  } catch {
    usingDb = false;
    return readLegacy();
  }
  usingDb = true;
  const legacy = readLegacy();
  if (legacy.length) {
    const tx = db.transaction(STORE, 'readwrite');
    const store = tx.objectStore(STORE);
    // A match already in the database is the newer copy: keep it. The refused add must not fail the move.
    for (const m of legacy) {
      store.add(m).onerror = (e) => {
        e.preventDefault();
        e.stopPropagation();
      };
    }
    await done(tx);
    localStorage.removeItem(LEGACY_KEY);
  }
  const all = await new Promise<Match[]>((resolve, reject) => {
    const req = db.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result as Match[]);
    req.onerror = () => reject(req.error);
  });
  return all.sort((a, b) => when(b) - when(a));
}

/**
 * Save the step from one history to the next: matches that are new or changed (a new object) are written,
 * matches that went are deleted, in one transaction. Without IndexedDB the whole list goes to localStorage.
 */
export async function saveHistory(prev: Match[], next: Match[]): Promise<void> {
  if (!usingDb) {
    storage.saveHistory(next);
    return;
  }
  const before = new Map(prev.map((m) => [m.id, m]));
  const ids = new Set(next.map((m) => m.id));
  const put = next.filter((m) => before.get(m.id) !== m);
  const remove = prev.filter((m) => !ids.has(m.id)).map((m) => m.id);
  if (!put.length && !remove.length) return;
  const db = await open();
  const tx = db.transaction(STORE, 'readwrite');
  const store = tx.objectStore(STORE);
  for (const m of put) store.put(m);
  for (const id of remove) store.delete(id);
  await done(tx);
}

/**
 * Ask the browser to keep our data when the phone runs low on space. Chrome decides by itself (an installed
 * app is granted); Safari keeps data of a Home Screen app.
 */
export async function askPersistent(): Promise<boolean> {
  try {
    if (!navigator.storage?.persist) return false;
    if (await navigator.storage.persisted()) return true;
    return await navigator.storage.persist();
  } catch {
    return false;
  }
}

/** How much this app stores, in bytes, where the browser tells. */
export async function usage(): Promise<number | null> {
  try {
    const e = await navigator.storage?.estimate?.();
    return e?.usage ?? null;
  } catch {
    return null;
  }
}
