import type { HaircutSpec } from "./types";

// Translates a haircut card into what the barber actually does: a clipper guard number per zone of the head.
// Standard guard sizes: number -> millimetres.
const GUARDS: [number, string][] = [
  [0, "0"], [1.5, "0.5"], [3, "1"], [4.5, "1.5"], [6, "2"], [10, "3"], [13, "4"], [16, "5"], [19, "6"], [22, "7"], [25, "8"],
];
const idx = (mm: number) => GUARDS.reduce((best, g, i) => (Math.abs(g[0] - mm) < Math.abs(GUARDS[best][0] - mm) ? i : best), 0);
const byIdx = (i: number) => GUARDS[Math.max(0, Math.min(GUARDS.length - 1, i))];

export const guardFor = (mm: number) => byIdx(idx(mm))[1];
export const stepGuardMm = (mm: number, steps: number) => byIdx(idx(mm) + steps)[0];

const num = (g: string) => (g === "0" ? "0 (על העור)" : `מס׳ ${g}`);
const cm = (v: number) => `${+v.toFixed(1)} ס״מ`;
/** A length as the barber says it: a guard number when clippers reach it, scissors otherwise. */
const length = (mm: number) => (mm <= 25 ? num(guardFor(mm)) : `מספריים, ${cm(mm / 10)}`);
/** The short mark drawn on the head map. */
const mark = (mm: number) => (mm <= 25 ? guardFor(mm) : "✂");

export type ZoneId = "top" | "upper" | "lower" | "nape" | "beard";
export type Zone = { id: ZoneId; label: string; value: string; mark: string; shade: number };
export type BarberPlan = { zones: Zone[]; fadeHeight: "none" | "low" | "mid" | "high"; hardStep: boolean; notes: string[] };

const TOP_NOTE: Record<HaircutSpec["topStyle"], string> = {
  uniform: "", textured: "טקסטורה, קדימה", "slick-back": "מסורק אחורה", "side-part": "שביל בצד",
  quiff: "בלורית למעלה ואחורה", "crop-fringe": "פוני קצר קדימה", "mohawk-strip": "פס באמצע",
};

export function barberPlan(spec: HaircutSpec): BarberPlan {
  const topMm = spec.topLengthCm * 10;
  const notes: string[] = [];
  let lowerMm: number;
  let upperMm: number;
  let upperText: string | null = null;
  let fadeHeight: BarberPlan["fadeHeight"] = "none";
  let hardStep = false;

  switch (spec.sides) {
    case "same-as-top":
      lowerMm = upperMm = topMm;
      break;
    case "skin-zero-hard":
      lowerMm = upperMm = 0;
      hardStep = true;
      notes.push("בלי דירוג: קו חד בין הצדדים לשיער למעלה.");
      break;
    case "taper":
      lowerMm = spec.sidesGuardMm || 6;
      upperMm = stepGuardMm(lowerMm, 2);
      notes.push("טייפר: מקצרים רק בתחתית, מעבר רך כלפי מעלה.");
      break;
    default: {
      fadeHeight = spec.sides === "low-fade" ? "low" : spec.sides === "mid-fade" ? "mid" : "high";
      lowerMm = spec.sidesGuardMm;
      upperMm = Math.min(stepGuardMm(lowerMm, 3), Math.max(6, topMm));
      upperText = `${num(guardFor(stepGuardMm(lowerMm, 1)))} עד ${guardFor(upperMm)}, דירוג`;
      const where = { low: "קצת מעל האוזן", mid: "בגובה הרקה", high: "גבוה, ליד קו הקודקוד" }[fadeHeight];
      notes.push(`הפייד מתחיל ${where}.`);
    }
  }

  const napeText =
    spec.back === "blocked-neckline" ? "קו ישר" : spec.back === "tapered-neckline" ? "מדורג עד 0" : length(lowerMm);
  const zones: Zone[] = [
    { id: "top", label: "למעלה", value: [length(topMm), TOP_NOTE[spec.topStyle]].filter(Boolean).join(", "), mark: mark(topMm), shade: 1 },
    { id: "upper", label: "צדדים, חלק עליון", value: upperText ?? length(upperMm), mark: mark(upperMm), shade: hardStep ? 0.18 : 0.6 },
    { id: "lower", label: "צדדים, חלק תחתון", value: length(lowerMm), mark: mark(lowerMm), shade: lowerMm === 0 ? 0.18 : 0.35 },
    { id: "nape", label: "עורף", value: napeText, mark: spec.back === "match-sides" ? mark(lowerMm) : spec.back === "blocked-neckline" ? "▬" : "0", shade: 0.25 },
  ];
  if (spec.topStyle === "mohawk-strip") notes.push(`פס ברוחב ${cm(spec.stripWidthCm ?? 6)} מהמצח עד הקודקוד.`);
  notes.push(spec.lineUp ? "קווים חדים בקו השיער ומסביב לאוזניים." : "קו שיער טבעי, בלי קווים.");

  const b = spec.beard;
  if (b && b.style !== "keep") {
    const lines = b.sharpLines ? ", קווים חדים" : "";
    const v: Record<string, [string, string]> = {
      clean: ["גילוח מלא", "0"],
      stubble: [`זיפים, ${num(guardFor(b.guardMm || 2))}${lines}`, guardFor(b.guardMm || 2)],
      short: [`זקן קצר, ${num(guardFor(b.guardMm || 6))}${lines}`, guardFor(b.guardMm || 6)],
      full: [`זקן מלא, ${length(b.guardMm || 20)}${lines}`, mark(b.guardMm || 20)],
      goatee: ["זקן צרפתי, לחיים מגולחות", "✂"],
      mustache: ["שפם בלבד, השאר מגולח", "✂"],
    };
    zones.push({ id: "beard", label: "זקן", value: v[b.style][0], mark: v[b.style][1], shade: b.style === "clean" ? 0.12 : 0.5 });
  } else {
    zones.push({ id: "beard", label: "זקן", value: "נשאר כמו שהוא", mark: "=", shade: 0.12 });
  }
  if (spec.notes && /[֐-׿]/.test(spec.notes)) notes.push(spec.notes);
  return { zones, fadeHeight, hardStep, notes };
}
