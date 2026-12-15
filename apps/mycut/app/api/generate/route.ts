import { NextResponse } from "next/server";
import { buildPrompt } from "@/lib/prompt";
import { gemini, hasKey, TEXT_MODEL } from "@/lib/gemini";
import { editImage, imageProvider } from "@/lib/imagegen";
import type { Angle, HaircutSpec, HairProfile } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: Request) {
  const provider = imageProvider(req.headers.get("x-vercel-oidc-token"));
  const status: Record<string, unknown> = { imageApi: provider !== null, provider, textApi: hasKey() };
  // ?check=1 makes one tiny call to confirm the key and the text model really work.
  if (hasKey() && new URL(req.url).searchParams.get("check")) {
    try {
      await gemini(TEXT_MODEL, [{ text: "Reply with the word ok." }], {});
      status.check = "ok";
    } catch (e) {
      status.check = (e as Error).message;
    }
  }
  return NextResponse.json(status);
}

export async function POST(req: Request) {
  const oidc = req.headers.get("x-vercel-oidc-token");
  if (!imageProvider(oidc)) return NextResponse.json({ error: "no-image-api" }, { status: 501 });
  const { angle, spec, image, refs, profile, width, height } = (await req.json()) as {
    angle: Angle;
    spec: HaircutSpec;
    profile?: HairProfile;
    image: string;
    refs?: string[];
    width?: number;
    height?: number;
  };
  if (!image || !spec || !angle) return NextResponse.json({ error: "bad request" }, { status: 400 });
  try {
    const out = await editImage({
      prompt: buildPrompt(spec, angle, profile),
      image,
      refs: refs ?? [],
      width: width ?? 768,
      height: height ?? 1024,
      oidc,
    });
    return NextResponse.json(out);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
