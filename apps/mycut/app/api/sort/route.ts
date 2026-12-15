import { NextResponse } from "next/server";
import { gemini, hasKey, TEXT_MODEL } from "@/lib/gemini";

// Sorts a batch of head photos into angles, so the barber can upload them all at once.
export const maxDuration = 60;
const KINDS = ["front", "left", "right", "back", "extra"];

export async function POST(req: Request) {
  if (!hasKey()) return NextResponse.json({ error: "no-text-api" }, { status: 501 });
  const { images } = (await req.json()) as { images: string[] };
  if (!Array.isArray(images) || !images.length || images.length > 8) return NextResponse.json({ error: "bad request" }, { status: 400 });
  const parts = [
    {
      text: `These ${images.length} photos show one person's head before a haircut. Classify each photo by camera angle.
Return JSON only: an array of ${images.length} strings, one per photo in order, each one of:
"front": the face looks at the camera (both eyes clearly visible);
"left": side profile where the nose points to the LEFT edge of the image;
"right": side profile where the nose points to the RIGHT edge of the image;
"back": the back of the head, no face visible;
"extra": anything else (three-quarter view, selfie from far, not a head).`,
    },
    ...images.flatMap((data, i) => [{ text: `Photo ${i + 1}:` }, { inline_data: { mime_type: "image/jpeg", data } }]),
  ];
  try {
    const out = await gemini(TEXT_MODEL, parts, { responseMimeType: "application/json" });
    const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const j = JSON.parse(raw);
    const angles = images.map((_, i) => (KINDS.includes(j?.[i]) ? j[i] : "extra"));
    return NextResponse.json({ angles });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
