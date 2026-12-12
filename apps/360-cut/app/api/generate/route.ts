import { NextResponse } from "next/server";
import { buildPrompt } from "@/lib/prompt";
import { gemini, hasKey, IMAGE_MODEL } from "@/lib/gemini";
import type { Angle, HaircutSpec } from "@/lib/types";

export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({ imageApi: hasKey(), textApi: hasKey() });
}

export async function POST(req: Request) {
  if (!hasKey()) {
    return NextResponse.json({ error: "no-image-api" }, { status: 501 });
  }
  const { angle, spec, image, refs } = (await req.json()) as {
    angle: Angle;
    spec: HaircutSpec;
    image: string;
    refs?: string[];
  };
  if (!image || !spec || !angle) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const parts = [
    { text: buildPrompt(spec, angle) },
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
