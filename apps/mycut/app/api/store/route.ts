import { createHash } from "crypto";
import { del, get, list, put } from "@vercel/blob";
import { NextResponse } from "next/server";

// Server copy of the barber's clients, in a PRIVATE file store. Nothing here has a public link:
// every read and write goes through this route and needs the barber's personal code.
export const maxDuration = 60;

const codes = () => (process.env.BARBER_CODES ?? "").split(",").map((c) => c.trim()).filter((c) => c.length >= 6);
const ready = () => Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) && codes().length > 0;
/** The store is reached with the deployment's own short-lived identity (no stored key), or a token when one is set. */
const auth = (req: Request) => ({ oidcToken: req.headers.get("x-vercel-oidc-token") ?? undefined });
const FILE = /^[a-z0-9-]{8,64}\/(meta\.json|[a-z0-9-]{1,80}\.jpg)$/i;

/** The folder of this barber, or null when the code is not one of the allowed ones. */
function space(req: Request): string | null {
  const code = req.headers.get("x-code")?.trim() ?? "";
  if (!codes().includes(code)) return null;
  return createHash("sha256").update(`mycut:${code}`).digest("hex").slice(0, 24);
}

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (u.searchParams.has("status")) return NextResponse.json({ ready: ready() });
  if (!ready()) return NextResponse.json({ error: "off" }, { status: 501 });
  const ns = space(req);
  if (!ns) return NextResponse.json({ error: "code" }, { status: 401 });
  const path = u.searchParams.get("path");
  try {
    if (!path) {
      const files: { path: string; at: number }[] = [];
      let cursor: string | undefined;
      do {
        const page = await list({ prefix: `${ns}/`, cursor, limit: 1000, ...auth(req) });
        for (const b of page.blobs) files.push({ path: b.pathname.slice(ns.length + 1), at: new Date(b.uploadedAt).getTime() });
        cursor = page.hasMore ? page.cursor : undefined;
      } while (cursor);
      return NextResponse.json({ files });
    }
    if (!FILE.test(path)) return NextResponse.json({ error: "bad path" }, { status: 400 });
    const blob = await get(`${ns}/${path}`, { access: "private", useCache: false, ...auth(req) });
    if (!blob || blob.statusCode !== 200) return NextResponse.json({ error: "missing" }, { status: 404 });
    return new NextResponse(blob.stream, { headers: { "content-type": path.endsWith(".json") ? "application/json" : "image/jpeg", "cache-control": "private, no-store" } });
  } catch (e) {
    console.error("store", (e as Error).message);
    return NextResponse.json({ error: "store" }, { status: 502 });
  }
}

export async function PUT(req: Request) {
  if (!ready()) return NextResponse.json({ error: "off" }, { status: 501 });
  const ns = space(req);
  if (!ns) return NextResponse.json({ error: "code" }, { status: 401 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!FILE.test(path)) return NextResponse.json({ error: "bad path" }, { status: 400 });
  const body = Buffer.from(await req.arrayBuffer());
  if (!body.length || body.length > 4_000_000) return NextResponse.json({ error: "size" }, { status: 413 });
  try {
    await put(`${ns}/${path}`, body, { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: path.endsWith(".json") ? "application/json" : "image/jpeg", ...auth(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("store", (e as Error).message);
    return NextResponse.json({ error: "store" }, { status: 502 });
  }
}

/** The barber removed a client on purpose (the client's right): erase that client's pictures, keep only a "removed" note. */
export async function DELETE(req: Request) {
  if (!ready()) return NextResponse.json({ error: "off" }, { status: 501 });
  const ns = space(req);
  if (!ns) return NextResponse.json({ error: "code" }, { status: 401 });
  const id = new URL(req.url).searchParams.get("id") ?? "";
  if (!/^[a-z0-9-]{8,64}$/i.test(id)) return NextResponse.json({ error: "bad id" }, { status: 400 });
  try {
    const page = await list({ prefix: `${ns}/${id}/`, limit: 1000, ...auth(req) });
    const urls = page.blobs.map((b) => b.url);
    if (urls.length) await del(urls, auth(req));
    await put(`${ns}/${id}/meta.json`, JSON.stringify({ id, deleted: true, savedAt: Date.now() }), { access: "private", addRandomSuffix: false, allowOverwrite: true, contentType: "application/json", ...auth(req) });
    return NextResponse.json({ ok: true });
  } catch (e) {
    console.error("store", (e as Error).message);
    return NextResponse.json({ error: "store" }, { status: 502 });
  }
}
