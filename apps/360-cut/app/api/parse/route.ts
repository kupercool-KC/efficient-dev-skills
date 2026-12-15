import { NextResponse } from "next/server";
import { gemini, hasKey, TEXT_MODEL } from "@/lib/gemini";
import type { HaircutSpec } from "@/lib/types";

// Turns a Hebrew request ("קצת יותר קצר בצדדים", "מוהיקן עם בלורית") into an updated haircut spec.
// With a Gemini key it uses the free-tier text model; without one it uses simple keyword rules.

const SCHEMA_HINT = `Return JSON only, with exactly these keys:
name (string, English),
sides: one of "same-as-top","taper","low-fade","mid-fade","high-fade","skin-zero-hard",
sidesGuardMm (number, 0 = skin),
topLengthCm (number),
topStyle: one of "uniform","textured","slick-back","side-part","quiff","crop-fringe","mohawk-strip",
stripWidthCm (number, only for mohawk-strip, else omit),
back: one of "match-sides","tapered-neckline","blocked-neckline",
lineUp (boolean),
beard: object {style: one of "keep","clean","stubble","short","full","goatee","mustache", guardMm (number), sharpLines (boolean)}; use style "keep" unless the client asks about the beard,
notes (string, English, anything the fields cannot express).`;

export async function POST(req: Request) {
  const { text, current } = (await req.json()) as { text: string; current: HaircutSpec };
  if (!text?.trim()) return NextResponse.json({ spec: current, source: "basic" });

  if (hasKey()) {
    try {
      const out = await gemini(
        TEXT_MODEL,
        [
          {
            text: `You are a master barber. The client asked (possibly in Hebrew): "${text}".
Current haircut spec: ${JSON.stringify(current)}.
If the request is a tweak, change only what it asks and keep the rest. If it describes a new haircut, write a new spec.
${SCHEMA_HINT}`,
          },
        ],
        { responseMimeType: "application/json" },
      );
      const raw = out.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      const spec = { ...current, ...JSON.parse(raw) } as HaircutSpec;
      return NextResponse.json({ spec, source: "ai" });
    } catch {
      // fall through to the basic rules
    }
  }
  return NextResponse.json({ spec: basicParse(text, current), source: "basic" });
}

function basicParse(text: string, cur: HaircutSpec): HaircutSpec {
  const t = text.replace(/[״"']/g, "");
  const s: HaircutSpec = { ...cur };
  const has = (...w: string[]) => w.some((x) => t.includes(x));

  if (has("מוהיקן", "מוהוק")) Object.assign(s, { topStyle: "mohawk-strip", sides: "skin-zero-hard", sidesGuardMm: 0, stripWidthCm: 6, back: "blocked-neckline" });
  if (has("קצוץ", "באז", "מכונה על הכל")) Object.assign(s, { sides: "same-as-top", topStyle: "uniform", topLengthCm: 0.6, sidesGuardMm: 6, back: "match-sides" });
  if (has("פייד גבוה")) s.sides = "high-fade";
  else if (has("פייד נמוך")) s.sides = "low-fade";
  else if (has("פייד")) s.sides = "mid-fade";
  if (has("טייפר")) s.sides = "taper";
  if (has("בלי דירוג", "מדרגה", "על 0", "אפס")) Object.assign(s, { sides: "skin-zero-hard", sidesGuardMm: 0 });
  if (has("בלורית", "קוויף")) s.topStyle = s.topStyle === "mohawk-strip" ? "mohawk-strip" : "quiff";
  if (has("בלי זקן", "לגלח", "גילוח")) s.beard = { style: "clean", guardMm: 0, sharpLines: false };
  else if (has("זיפים")) s.beard = { style: "stubble", guardMm: 2, sharpLines: true };
  else if (has("זקן מלא", "זקן ארוך")) s.beard = { style: "full", guardMm: 20, sharpLines: true };
  else if (has("זקן קצר")) s.beard = { style: "short", guardMm: 6, sharpLines: true };
  else if (has("צרפתי")) s.beard = { style: "goatee", guardMm: 6, sharpLines: true };
  else if (has("שפם")) s.beard = { style: "mustache", guardMm: 0, sharpLines: true };
  if (has("שביל")) s.topStyle = "side-part";
  if (has("אחורה", "סליק")) s.topStyle = "slick-back";
  if (has("פוני", "קרופ")) s.topStyle = "crop-fringe";
  if (has("יותר קצר למעלה", "קצר יותר למעלה", "לקצר למעלה")) s.topLengthCm = Math.max(0.5, +(s.topLengthCm * 0.7).toFixed(1));
  if (has("יותר ארוך למעלה", "ארוך יותר למעלה", "להשאיר אורך")) s.topLengthCm = +(s.topLengthCm * 1.3).toFixed(1);
  const mm = t.match(/(\d+(?:\.\d+)?)\s*(?:מ"?מ|מילימטר|mm)/);
  if (mm) s.sidesGuardMm = Number(mm[1]);
  const cm = t.match(/(\d+(?:\.\d+)?)\s*(?:ס"?מ|סנטימטר|cm)/);
  if (cm) s.topLengthCm = Number(cm[1]);
  s.notes = [cur.notes, `Client request (Hebrew): ${text}`].filter(Boolean).join(" ");
  return s;
}
