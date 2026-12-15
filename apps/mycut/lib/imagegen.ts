// Server-only: picks the image-editing provider from the environment.
//  1. Cloudflare Workers AI (FLUX.2 klein). Has a free daily allowance.
//  2. Gemini image models. Paid only, so they need GEMINI_IMAGE_API=on.
//  3. None: the app falls back to manual mode.
import { gemini, hasKey, IMAGE_MODEL } from "./gemini";

const CF_MODEL = process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";

export type Provider = "cloudflare" | "gemini" | null;
export function imageProvider(): Provider {
  if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN) return "cloudflare";
  if (hasKey() && process.env.GEMINI_IMAGE_API === "on") return "gemini";
  return null;
}

type Input = { prompt: string; image: string; refs: string[]; width: number; height: number };
type Output = { image: string; mime: string };

const toBlob = (b64: string) => new Blob([Buffer.from(b64, "base64")], { type: "image/jpeg" });
const fit16 = (n: number) => Math.max(256, Math.round(n / 16) * 16);

async function cloudflare({ prompt, image, width, height }: Input): Promise<Output> {
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("input_image_0", toBlob(image), "photo.jpg");
  form.append("width", String(fit16(width)));
  form.append("height", String(fit16(height)));
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${CF_MODEL}`,
    { method: "POST", headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` }, body: form },
  );
  const json = await res.json().catch(() => null);
  const img = json?.result?.image ?? json?.image;
  if (!res.ok || !img) throw new Error(json?.errors?.[0]?.message || `Cloudflare ${res.status}`);
  return { image: img, mime: "image/jpeg" };
}

async function geminiImage({ prompt, image, refs }: Input): Promise<Output> {
  const parts = [
    { text: prompt },
    { inline_data: { mime_type: "image/jpeg", data: image } },
    ...refs.flatMap((r) => [
      { text: "Extra reference photo of the same person, for identity only. Do not copy its hairstyle:" },
      { inline_data: { mime_type: "image/jpeg", data: r } },
    ]),
  ];
  const out = await gemini(IMAGE_MODEL, parts, { responseModalities: ["IMAGE"] });
  const img = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
  if (!img) throw new Error("המודל לא החזיר תמונה");
  return { image: img.data, mime: img.mimeType };
}

export function editImage(input: Input): Promise<Output> {
  const p = imageProvider();
  if (p === "cloudflare") return cloudflare(input);
  if (p === "gemini") return geminiImage(input);
  throw new Error("no-image-api");
}
