"use client";
import type { Client } from "./types";

// The working copy of all client data lives on the barber's own device (IndexedDB).
// When the barber has entered a personal code, every save is also copied to the private server store (lib/sync.ts).
const DB = "360cut"; // kept from the first product name so saved clients are not lost
const STORE = "clients";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "id" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const req = fn(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// Pictures are stored as raw bytes, not as Blob objects: on iPhone a Blob read back from the device store can come
// back empty, which showed as a broken picture. Older records that still hold Blobs are read as they are.
type Packed = { __bytes: ArrayBuffer; type: string };
const isPacked = (v: unknown): v is Packed => Boolean(v) && typeof v === "object" && (v as Packed).__bytes instanceof ArrayBuffer;

async function pack(v: unknown): Promise<unknown> {
  if (v instanceof Blob) return { __bytes: await v.arrayBuffer(), type: v.type || "image/jpeg" } satisfies Packed;
  if (Array.isArray(v)) return Promise.all(v.map(pack));
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[k] = await pack(x);
    return o;
  }
  return v;
}

// The same stored picture gives the same Blob object every time it is read, so pictures on screen do not reload.
const seen = new Map<string, Blob>();
function unpack(v: unknown, path: string): unknown {
  if (isPacked(v)) {
    const key = `${path}|${v.__bytes.byteLength}`;
    let b = seen.get(key);
    if (!b) { b = new Blob([v.__bytes], { type: v.type }); seen.set(key, b); }
    return b;
  }
  if (v instanceof Blob) return v;
  if (Array.isArray(v)) return v.map((x, i) => unpack(x, `${path}/${i}`));
  if (v && typeof v === "object") {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[k] = unpack(x, `${path}/${k}`);
    return o;
  }
  return v;
}
const read = (c: unknown) => (c ? (unpack(c, (c as Client).id) as Client) : undefined);

export const listClients = async () =>
  ((await tx("readonly", (s) => s.getAll())) as unknown[]).map((c) => read(c)!).sort((a, b) => b.createdAt - a.createdAt);
export const getClient = async (id: string) => read(await tx("readonly", (s) => s.get(id)));
/** Local write only (used by the sync itself). */
export const putLocal = async (c: Client) => {
  const packed = await pack(c);
  return tx("readwrite", (s) => s.put(packed));
};
export const removeLocal = (id: string) => tx("readwrite", (s) => s.delete(id));
export const saveClient = async (c: Client) => {
  const r = await putLocal(c);
  import("./sync").then((m) => m.schedulePush(c));
  return r;
};
export const deleteClient = async (id: string) => {
  await removeLocal(id);
  await import("./sync").then((m) => m.markDeleted(id));
};
export const newId = () => crypto.randomUUID();
