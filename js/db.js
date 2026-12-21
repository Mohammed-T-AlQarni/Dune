// Tiny IndexedDB wrapper. Everything stays in this browser on this device.
const DB_NAME = 'arrakis-reader';
const STORES = ['kv', 'files'];
let dbp = null;

function open() {
  if (dbp) return dbp;
  dbp = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => { for (const s of STORES) if (!req.result.objectStoreNames.contains(s)) req.result.createObjectStore(s); };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r instanceof IDBRequest ? r.result : undefined);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const db = {
  get: (store, key) => tx(store, 'readonly', s => s.get(key)),
  set: (store, key, val) => tx(store, 'readwrite', s => { s.put(val, key); }),
  del: (store, key) => tx(store, 'readwrite', s => { s.delete(key); }),
  keys: (store) => tx(store, 'readonly', s => s.getAllKeys()),
  clear: (store) => tx(store, 'readwrite', s => { s.clear(); }),
};

// Small reactive key-value state with debounced persistence.
const cache = new Map();
const dirty = new Set();
let timer = null;

export const store = {
  async load(keys) {
    await Promise.all(keys.map(async k => cache.set(k, await db.get('kv', k))));
  },
  get(k, fallback) { const v = cache.get(k); return v === undefined ? fallback : v; },
  set(k, v) {
    cache.set(k, v); dirty.add(k);
    clearTimeout(timer); timer = setTimeout(store.flush, 400);
  },
  async flush() {
    const ks = [...dirty]; dirty.clear();
    for (const k of ks) await db.set('kv', k, cache.get(k));
  },
  all() { return Object.fromEntries(cache); },
};

addEventListener('pagehide', () => store.flush());
document.addEventListener('visibilitychange', () => { if (document.hidden) store.flush(); });
