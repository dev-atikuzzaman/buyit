export const IDB_N = 'fieldq', IDB_S = 'photos';
export function idbOpen() {
  return new Promise((res, rej) => {
    const r = indexedDB.open(IDB_N, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(IDB_S);
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  });
}
export async function idbPut(key, val) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction(IDB_S, 'readwrite'); tx.objectStore(IDB_S).put(val, key); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); }); }
export async function idbGet(key) { const db = await idbOpen(); return new Promise((res, rej) => { const tx = db.transaction(IDB_S, 'readonly'); const rq = tx.objectStore(IDB_S).get(key); rq.onsuccess = () => res(rq.result); rq.onerror = () => rej(rq.error); }); }
export async function idbDel(key) { try { const db = await idbOpen(); return new Promise((res) => { const tx = db.transaction(IDB_S, 'readwrite'); tx.objectStore(IDB_S).delete(key); tx.oncomplete = () => res(); tx.onerror = () => res(); }); } catch { return null; } }
