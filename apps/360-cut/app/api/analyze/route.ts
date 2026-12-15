import { NextResponse } from "next/server";
import { gemini, hasKey, TEXT_MODEL } from "@/lib/gemini";
import type { Angle, HairProfile } from "@/lib/types";

// Looks at the client's ORIGINAL photos and returns a hair profile.
// Uses the free-tier text model (images in, text out). No image is generated here.
export const maxDuration = 60;

const VIEW: Record<Angle, string> = { front: "front", left: "left side", right: "right side", back: "back" };

export async function POST(req: Request) {
  if (!hasKey()) return NextResponse.json({ error: "no-text-api" }, { status: 501 });
  const { photos } = (await req.json()) as { photos: Partial<Record<Angle, string>> };
  const entries = Object.entries(photos ?? {}) as [Angle, string][];
  if (!entries.length) return NextResponse.json({ error: "bad request" }, { status: 400 });

  const parts = [
    {
      text: `You are a master men's barber. These are photos of ONE client from several angles, taken before a haircut.
Analyze the hair and head. Return JSON only, with exactly these keys:
hairColor, texture, density, currentLength, hairline, faceShape, beard: short Hebrew phrases (a few words each);
recommendations: array of 3 short Hebrew haircut requests that suit this client, each written as the client would ask a barber (for example "פייד נמוך, למעלה 4 ס״מ עם טקסטורה");
photoIssues: array of {angle, issue} where angle is one of ${entries.map(([a]) => `"${a}"`).join(", ")} and issue is a short Hebrew note about a problem that would hurt a haircut preview (hair cut off by the frame, blur, hat, strong shadow, wrong angle). Empty array if the photos are fine;
promptNotes: one English sentence describing the real hair color, texture, density and hairline precisely, for an image editor.`,
    },
    ...entries.flatMap(([angle, data]) => [
      { text: `Photo: ${VIEW[angle]} view (angle id "${angle}")` },
      { inline_data: { mime_type: "image/jpeg", data } },
    ]),
  ];
  try {
    const out = await gemini(TEXT_MODEL, parts, { responseMimeType: "application/json" });
    const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
    const j = JSON.parse(raw);
    const str = (v: unknown) => (typeof v === "string" ? v : "");
    const profile: HairProfile = {
      hairColor: str(j.hairColor),
      texture: str(j.texture),
      density: str(j.density),
      currentLength: str(j.currentLength),
      hairline: str(j.hairline),
      faceShape: str(j.faceShape),
      beard: str(j.beard),
      recommendations: Array.isArray(j.recommendations) ? j.recommendations.filter((x: unknown) => typeof x === "string").slice(0, 4) : [],
      photoIssues: Array.isArray(j.photoIssues) ? j.photoIssues.filter((x: { angle?: string; issue?: string }) => x?.angle && x?.issue) : [],
      promptNotes: str(j.promptNotes),
      analyzedAt: Date.now(),
    };
    return NextResponse.json({ profile });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 502 });
  }
}
