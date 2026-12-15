import { NextResponse } from "next/server";
import { buildPrompt } from "@/lib/prompt";
import { gemini, hasImageApi, hasKey, IMAGE_MODEL, TEXT_MODEL } from "@/lib/gemini";
import type { Angle, HaircutSpec, HairProfile } from "@/lib/types";

export const maxDuration = 60;

export async function GET(req: Request) {
  const status: Record<string, unknown> = { imageApi: hasImageApi(), textApi: hasKey() };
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
  if (!hasImageApi()) {
    return NextResponse.json({ error: "no-image-api" }, { status: 501 });
  }
  const { angle, spec, image, refs, profile } = (await req.json()) as {
    angle: Angle;
    spec: HaircutSpec;
    profile?: HairProfile;
    image: string;
    refs?: string[];
  };
  if (!image || !spec || !angle) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const parts = [
    { text: buildPrompt(spec, angle, profile) },
    { inline_data: { mime_type: "image/jpeg", data: image } },
    ...(refs ?? []).flatMap((r) => [
      { text: "Extra reference photo of the same person, for identity only. Do not copy its hairstyle:" },
      { inline_data: { mime_type: "image/jpeg", data: r } },
    ]),
  ];
  try {
    const out = await gemini(IMAGE_MODEL, parts, { responseModalities: ["IMAGE"] });
    const img = out.candidates?.[0]?.content?.parts?.find((p) => p.inlineData)?.inlineData;
    if (!img) return NextResponse.json({ error: "המודל לא החזיר תמונה" }, { status: 502 });
    return NextResponse.json({ image: img.data, mime: img.mimeType });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
