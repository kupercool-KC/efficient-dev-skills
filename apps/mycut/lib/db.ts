"use client";
import type { Client } from "./types";

// All client data lives on the barber's own device (IndexedDB). No server database.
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

export const listClients = async () =>
  ((await tx("readonly", (s) => s.getAll())) as Client[]).sort((a, b) => b.createdAt - a.createdAt);
export const getClient = (id: string) => tx("readonly", (s) => s.get(id)) as Promise<Client | undefined>;
export const saveClient = (c: Client) => tx("readwrite", (s) => s.put(c));
export const deleteClient = (id: string) => tx("readwrite", (s) => s.delete(id));
export const newId = () => crypto.randomUUID();
