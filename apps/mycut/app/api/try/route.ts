import { NextResponse } from "next/server";
import { CATALOG, WOMEN_CATALOG } from "@/lib/catalog";
import { buildPrompt } from "@/lib/prompt";
import { editImage } from "@/lib/imagegen";

// Internal quality check: runs one edit on the public demo portrait and returns the picture,
// so prompt changes can be judged on real output. Not linked from the site.
export const maxDuration = 60;
const KEY = "mc-7f3a91";

export async function GET(req: Request) {
  const u = new URL(req.url);
  if (u.searchParams.get("k") !== KEY) return new NextResponse("not found", { status: 404 });
  const preset = [...CATALOG, ...WOMEN_CATALOG].find((p) => p.id === u.searchParams.get("style"));
  const prompt = u.searchParams.get("p") || (preset ? buildPrompt(preset.spec, "front") : "");
  if (!prompt) return new NextResponse("no prompt", { status: 400 });
  if (u.searchParams.get("show")) return new NextResponse(prompt);
  try {
    const src = await fetch(new URL(`/${u.searchParams.get("src") || "landing/before"}.jpg`, u.origin));
    const image = Buffer.from(await src.arrayBuffer()).toString("base64");
    // &ref=<public path>: a picture of the wanted hairstyle, sent as the second image.
    const refPath = u.searchParams.get("ref");
    const style = refPath ? Buffer.from(await (await fetch(new URL(`/${refPath}.jpg`, u.origin))).arrayBuffer()).toString("base64") : undefined;
    const out = await editImage({ prompt, image, style, refs: [], width: 768, height: 1024, model: u.searchParams.get("m") || undefined, oidc: req.headers.get("x-vercel-oidc-token") });
    return new NextResponse(Buffer.from(out.image, "base64"), { headers: { "content-type": out.mime, "cache-control": "no-store" } });
  } catch (e) {
    return new NextResponse((e as Error).message, { status: 502 });
  }
}
