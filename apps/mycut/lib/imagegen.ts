// Server-only: picks the image-editing provider from the environment.
//  1. Cloudflare Workers AI (FLUX.2 klein). Has a free daily allowance.
//  2. Vercel AI Gateway (uses the team's free monthly credit). Needs AI_GATEWAY_IMAGES=on. Checked 2026-12-15: the free tier refuses the Gemini image models, so it only works with bought credit.
//  3. Gemini image models directly. Paid only, so they need GEMINI_IMAGE_API=on.
//  4. None: the app falls back to manual mode.
import { gemini, hasKey, IMAGE_MODEL } from "./gemini";

const CF_MODEL = process.env.CLOUDFLARE_IMAGE_MODEL || "@cf/black-forest-labs/flux-2-klein-4b";

const GW_MODEL = process.env.AI_GATEWAY_IMAGE_MODEL || "google/gemini-3.1-flash-lite-image";
const gatewayToken = (oidc?: string | null) => process.env.AI_GATEWAY_API_KEY || oidc || process.env.VERCEL_OIDC_TOKEN || "";

export type Provider = "cloudflare" | "gateway" | "gemini" | null;
export function imageProvider(oidc?: string | null): Provider {
  if (process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN) return "cloudflare";
  if (process.env.AI_GATEWAY_IMAGES === "on" && gatewayToken(oidc)) return "gateway";
  if (hasKey() && process.env.GEMINI_IMAGE_API === "on") return "gemini";
  return null;
}

type Input = { prompt: string; image: string; refs: string[]; style?: string; model?: string; width: number; height: number; oidc?: string | null };
type Output = { image: string; mime: string };

const toBlob = (b64: string) => new Blob([Buffer.from(b64, "base64")], { type: "image/jpeg" });
const fit16 = (n: number) => Math.max(256, Math.round(n / 16) * 16);

async function cloudflare({ prompt, image, style, model, width, height }: Input): Promise<Output> {
  const form = new FormData();
  form.append("prompt", prompt);
  form.append("input_image_0", toBlob(image), "photo.jpg");
  // The same haircut already made on another angle, so every angle shows one consistent cut.
  if (style) form.append("input_image_1", toBlob(style), "haircut.jpg");
  form.append("width", String(fit16(width)));
  form.append("height", String(fit16(height)));
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/ai/run/${model || CF_MODEL}`,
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

async function gateway({ prompt, image, oidc }: Input): Promise<Output> {
  const res = await fetch("https://ai-gateway.vercel.sh/v1/chat/completions", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${gatewayToken(oidc)}` },
    body: JSON.stringify({
      model: GW_MODEL,
      modalities: ["text", "image"],
      messages: [{ role: "user", content: [
        { type: "text", text: prompt },
        { type: "image_url", image_url: { url: `data:image/jpeg;base64,${image}` } },
      ] }],
    }),
  });
  const json = await res.json().catch(() => null);
  const url: string | undefined = json?.choices?.[0]?.message?.images?.[0]?.image_url?.url;
  const m = url?.match(/^data:(image\/\w+);base64,(.+)$/);
  if (!res.ok || !m) throw new Error(json?.error?.message || `AI Gateway ${res.status}: no image returned`);
  return { image: m[2], mime: m[1] };
}

export function editImage(input: Input): Promise<Output> {
  const p = imageProvider(input.oidc);
  if (p === "gateway") return gateway(input);
  if (p === "cloudflare") return cloudflare(input);
  if (p === "gemini") return geminiImage(input);
  throw new Error("no-image-api");
}
