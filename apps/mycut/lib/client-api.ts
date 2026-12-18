"use client";
import type { Angle, Client, HaircutSpec, HairProfile } from "./types";

export const blobToBase64 = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result).split(",")[1]);
    r.onerror = () => rej(r.error);
    r.readAsDataURL(b);
  });

export type GenerateResult = { ok: true; blob: Blob } | { ok: false; manual: boolean; error: string };

/** Ask the server to edit ONE original photo. Returns manual=true when no image API key is configured. */
export async function generate(photo: Blob, refs: Blob[], spec: HaircutSpec, angle: Angle, profile?: HairProfile, style?: Blob, view?: string): Promise<GenerateResult> {
  const { blobToCanvas, canvasToBlob } = await import("./faceLock");
  const canvas = await blobToCanvas(photo, 1024);
  const small = await canvasToBlob(canvas);
  const res = await fetch("/api/generate", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      angle,
      view,
      spec,
      profile,
      width: canvas.width,
      height: canvas.height,
      image: await blobToBase64(small),
      style: style ? await blobToBase64(await canvasToBlob(await blobToCanvas(style, 768))) : undefined,
      refs: await Promise.all(refs.slice(0, 2).map(async (r) => blobToBase64(await canvasToBlob(await blobToCanvas(r, 768))))),
    }),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 501) return { ok: false, manual: true, error: json.error ?? "" };
  if (!res.ok || !json.image) return { ok: false, manual: false, error: json.error ?? `שגיאה ${res.status}` };
  const bin = Uint8Array.from(atob(json.image), (c) => c.charCodeAt(0));
  return { ok: true, blob: new Blob([bin], { type: json.mime ?? "image/png" }) };
}

export async function parseRequest(text: string, current: HaircutSpec): Promise<{ spec: HaircutSpec; source: "ai" | "basic" }> {
  const res = await fetch("/api/parse", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text, current }),
  });
  return res.json();
}

export async function serverStatus(): Promise<{ imageApi: boolean; textApi: boolean; provider?: string | null }> {
  try {
    return await (await fetch("/api/generate")).json();
  } catch {
    return { imageApi: false, textApi: false };
  }
}

/** Send the original photos (resized) for a free-tier AI hair analysis. */
export async function analyze(client: Client): Promise<{ profile?: HairProfile; error?: string }> {
  const { blobToCanvas, canvasToBlob } = await import("./faceLock");
  const photos: Partial<Record<Angle, string>> = {};
  for (const [a, b] of Object.entries(client.photos) as [Angle, Blob][]) {
    photos[a] = await blobToBase64(await canvasToBlob(await blobToCanvas(b, 896)));
  }
  const res = await fetch("/api/analyze", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ photos }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) return { error: res.status === 501 ? "no-key" : json.error ?? `שגיאה ${res.status}` };
  return { profile: json.profile };
}

/** Read a haircut card off an inspiration photo (needs the free text model key). */
export async function specFromPhoto(photo: Blob, current: HaircutSpec): Promise<{ spec?: HaircutSpec; error?: string }> {
  const { blobToCanvas, canvasToBlob } = await import("./faceLock");
  const image = await blobToBase64(await canvasToBlob(await blobToCanvas(photo, 896)));
  const res = await fetch("/api/parse", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ current, image }) });
  const json = await res.json().catch(() => ({}));
  return res.ok ? { spec: json.spec } : { error: json.error ?? `שגיאה ${res.status}` };
}

export type Sorted = Angle | "extra";
/** Ask the server which angle each photo shows. Returns null when sorting is not available. */
export async function sortPhotos(photos: Blob[]): Promise<Sorted[] | null> {
  try {
    const { blobToCanvas, canvasToBlob } = await import("./faceLock");
    const images = await Promise.all(photos.map(async (p) => blobToBase64(await canvasToBlob(await blobToCanvas(p, 512)))));
    const res = await fetch("/api/sort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ images }) });
    if (!res.ok) return null;
    return (await res.json()).angles ?? null;
  } catch {
    return null;
  }
}
