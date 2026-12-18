"use client";
import type { Angle, Client, Session } from "./types";

// Keeps a server copy of every client, so nothing is lost when the browser is cleared or the phone changes.
// The device stays the working copy; the server only ever gains files (nothing is erased there from here).
const KEY = "mycut-code";
export const getCode = () => (typeof localStorage === "undefined" ? "" : localStorage.getItem(KEY) ?? "");
export const setCode = (c: string) => localStorage.setItem(KEY, c.trim());

type Meta = Omit<Client, "photos" | "extras" | "sessions" | "scan"> & {
  scan?: string[];
  photos: Partial<Record<Angle, string>>;
  extras: string[];
  sessions: (Omit<Session, "results" | "spin"> & { results: Partial<Record<Angle, string>>; spin?: Record<number, string> })[];
  deleted?: boolean;
  savedAt: number;
};

const call = (path: string | null, init?: RequestInit) =>
  fetch(`/api/store${path ? `?path=${encodeURIComponent(path)}` : ""}`, { ...init, headers: { "x-code": getCode(), ...(init?.headers ?? {}) } });

export async function storeStatus(): Promise<"off" | "no-code" | "bad-code" | "on"> {
  try {
    const s = await (await fetch("/api/store?status=1")).json();
    if (!s.ready) return "off";
    if (!getCode()) return "no-code";
    const r = await call(null);
    return r.status === 401 ? "bad-code" : r.ok ? "on" : "off";
  } catch {
    return "off";
  }
}

async function remoteFiles(): Promise<Map<string, number> | null> {
  const r = await call(null);
  if (!r.ok) return null;
  const { files } = (await r.json()) as { files: { path: string; at: number }[] };
  return new Map(files.map((f) => [f.path, f.at]));
}

/** A photo small enough to upload in one request. */
async function shrink(b: Blob): Promise<Blob> {
  if (b.size < 1_500_000 && b.type === "image/jpeg") return b;
  const { blobToCanvas, canvasToBlob } = await import("./faceLock");
  return canvasToBlob(await blobToCanvas(b, 2048));
}

function describe(c: Client): { meta: Meta; files: [string, Blob][] } {
  const files: [string, Blob][] = [];
  const name = (prefix: string, b: Blob) => { const n = `${prefix}.jpg`; files.push([n, b]); return n; };
  const photos: Meta["photos"] = {};
  for (const [a, b] of Object.entries(c.photos) as [Angle, Blob][]) photos[a] = name(`p-${a}`, b);
  const extras = c.extras.map((b, i) => name(`x-${i}`, b));
  const sessions = c.sessions.map((s) => {
    const results: Partial<Record<Angle, string>> = {};
    for (const [a, b] of Object.entries(s.results) as [Angle, Blob][]) results[a] = name(`r-${s.id}-${a}`, b);
    const spin: Record<number, string> = {};
    for (const [k, b] of Object.entries(s.spin ?? {})) spin[Number(k)] = name(`q-${s.id}-${k}`, b);
    return { ...s, results, spin };
  });
  // The scan gets a stamp in its file names, so a new scan of the same client does not reuse the old files.
  const stamp = c.scan?.length ? `${c.scan.length}-${c.scan[0].size}` : "";
  const scan = c.scan?.map((b, i) => name(`s-${stamp}-${i}`, b));
  return { meta: { ...c, photos, extras, sessions, scan, savedAt: Date.now() }, files };
}

const queue = new Map<string, ReturnType<typeof setTimeout>>();
/** Called after every local save. Waits a moment so a burst of saves becomes one upload. */
export function schedulePush(c: Client) {
  if (!getCode()) return;
  clearTimeout(queue.get(c.id));
  queue.set(c.id, setTimeout(() => { queue.delete(c.id); pushClient(c).catch(() => {}); }, 1500));
}

export async function pushClient(c: Client, known?: Map<string, number> | null): Promise<boolean> {
  const remote = known ?? (await remoteFiles());
  if (!remote) return false;
  const { meta, files } = describe(c);
  for (const [n, b] of files) {
    const path = `${c.id}/${n}`;
    if (remote.has(path)) continue;
    const r = await call(path, { method: "PUT", body: await shrink(b), headers: { "content-type": "image/jpeg" } });
    if (!r.ok) return false;
  }
  return (await call(`${c.id}/meta.json`, { method: "PUT", body: JSON.stringify(meta), headers: { "content-type": "application/json" } })).ok;
}

/** The barber deleted a client on purpose: erase the server copy too, and leave a note so it does not come back. */
export async function markDeleted(id: string) {
  if (!getCode()) return;
  clearTimeout(queue.get(id));
  queue.delete(id);
  await fetch(`/api/store?id=${encodeURIComponent(id)}`, { method: "DELETE", headers: { "x-code": getCode() } }).catch(() => {});
}

const file = async (path: string) => { const r = await call(path); return r.ok ? r.blob() : undefined; };

/**
 * Two-way sync: uploads what the server is missing and downloads clients (or pictures) this device is missing.
 * Returns how many clients changed on this device.
 */
export async function syncAll(): Promise<{ ok: boolean; pulled: number; pushed: number }> {
  const { listClients, putLocal, removeLocal } = await import("./db");
  const remote = await remoteFiles();
  if (!remote) return { ok: false, pulled: 0, pushed: 0 };
  const local = new Map((await listClients()).map((c) => [c.id, c]));
  let pulled = 0, pushed = 0;
  const ids = new Set([...remote.keys()].filter((p) => p.endsWith("/meta.json")).map((p) => p.split("/")[0]));
  for (const id of ids) {
    const r = await call(`${id}/meta.json`);
    if (!r.ok) continue;
    const meta = (await r.json()) as Meta;
    const mine = local.get(id);
    if (meta.deleted) { if (mine) { await removeLocal(id); local.delete(id); pulled++; } continue; }
    let changed = false;
    const { savedAt: _at, deleted: _del, photos: _p, extras: _x, sessions: _s, scan: _sc, ...rest } = meta;
    const c: Client = mine ?? { ...rest, photos: {}, extras: [], sessions: [] };
    if (!mine) {
      for (const [a, n] of Object.entries(meta.photos) as [Angle, string][]) { const b = await file(`${id}/${n}`); if (b) c.photos[a] = b; }
      for (const n of meta.extras) { const b = await file(`${id}/${n}`); if (b) c.extras.push(b); }
      changed = true;
    }
    for (const s of meta.sessions) {
      let have = c.sessions.find((x) => x.id === s.id);
      if (!have) { have = { ...s, results: {}, spin: {} }; c.sessions.push(have); changed = true; }
      for (const [k, n] of Object.entries(s.spin ?? {})) {
        if (have.spin?.[Number(k)]) continue;
        const b = await file(`${id}/${n}`);
        if (b) { (have.spin ??= {})[Number(k)] = b; changed = true; }
      }
      for (const [a, n] of Object.entries(s.results) as [Angle, string][]) {
        if (have.results[a]) continue;
        const b = await file(`${id}/${n}`);
        if (b) { have.results[a] = b; changed = true; }
      }
    }
    if (!c.scan?.length && meta.scan?.length) {
      const fs = await Promise.all(meta.scan.map((n) => file(`${id}/${n}`)));
      if (fs.every(Boolean)) { c.scan = fs as Blob[]; changed = true; }
    }
    if (changed) { c.sessions.sort((x, y) => x.createdAt - y.createdAt); await putLocal(c); local.set(id, c); pulled++; }
  }
  for (const c of local.values()) {
    const { files } = describe(c);
    const missing = !remote.has(`${c.id}/meta.json`) || files.some(([n]) => !remote.has(`${c.id}/${n}`));
    if (missing && (await pushClient(c, remote))) pushed++;
  }
  return { ok: true, pulled, pushed };
}
