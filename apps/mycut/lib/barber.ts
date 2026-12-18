import { W_BANGS_HE, W_COLOR_HE, W_LENGTH_HE, W_PART_HE, W_SHAPE_HE, W_TEXTURE_HE } from "./catalog";
import type { HaircutSpec, WomenSpec } from "./types";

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

export type ZoneId = "top" | "upper" | "lower" | "nape" | "beard" | "length" | "shape" | "bangs" | "color" | "style";
export type Zone = { id: ZoneId; label: string; value: string; mark: string; shade: number };
export type BarberPlan = {
  zones: Zone[];
  fadeHeight: "none" | "low" | "mid" | "high";
  hardStep: boolean;
  notes: string[];
  steps: string[]; // the order of work, kept short
  map: boolean; // whether the head map with clipper numbers applies
};

function womenPlan(w: WomenSpec, spec: HaircutSpec): BarberPlan {
  const zones: Zone[] = [
    { id: "length", label: "אורך", value: W_LENGTH_HE[w.length], mark: "1", shade: 0 },
    { id: "shape", label: "צורה", value: W_SHAPE_HE[w.shape], mark: "2", shade: 0 },
    { id: "bangs", label: "פוני", value: W_BANGS_HE[w.bangs], mark: "3", shade: 0 },
    { id: "color", label: "צבע", value: W_COLOR_HE[w.color], mark: "4", shade: 0 },
    { id: "style", label: "עיצוב", value: `${W_TEXTURE_HE[w.texture]}, ${W_PART_HE[w.part]}`, mark: "5", shade: 0 },
  ];
  const steps: string[] = [];
  if (!["keep", "highlights", "balayage"].includes(w.color)) steps.push(`צבע: ${W_COLOR_HE[w.color]} על כל השיער, לפני החיתוך.`);
  if (w.color === "highlights" || w.color === "balayage") steps.push(`${W_COLOR_HE[w.color]}: מבהירים לפני החיתוך, שורש נשאר טבעי.`);
  steps.push(w.length === "keep" ? "מחלקים לאזורים ומקצצים רק את הקצוות, 1 עד 2 ס״מ." : `מחלקים לאזורים וחותכים קו בסיס: ${W_LENGTH_HE[w.length]}.`);
  const shape: Record<WomenSpec["shape"], string> = {
    "one-length": "שומרים על קו ישר ואחיד, בלי שכבות.",
    layers: "שכבות: מרימים קווצות ב-90 מעלות, השכבה הקצרה מסגרת את הפנים.",
    bob: "קארה: קו ישר ונקי, מדייקים מול המראה משני הצדדים.",
    lob: "לונג בוב: מעט ארוך יותר מלפנים, עורף נקי.",
    shag: "שאג: שכבות קצרות בקודקוד, קצוות מדוללים בסכין או במספרי דילול.",
    pixie: "פיקסי: צדדים ועורף קצרים במספריים על מסרק, למעלה 4 עד 6 ס״מ.",
  };
  steps.push(shape[w.shape]);
  if (w.bangs !== "none") steps.push({ curtain: "פוני וילון: חותכים משולש קדמי, קצר באמצע ומתארך לצדדים.", straight: "פוני ישר: חותכים על שיער יבש, קצת מעל הגבות.", side: "פוני לצד: חותכים באלכסון, מהגבה עד עצם הלחי." }[w.bangs]);
  steps.push(`ייבוש ועיצוב: ${W_TEXTURE_HE[w.texture]}, ${W_PART_HE[w.part]}.`);
  const notes = spec.notes && /[\u0590-\u05FF]/.test(spec.notes) ? [spec.notes] : [];
  return { zones, fadeHeight: "none", hardStep: false, notes, steps, map: false };
}

const TOP_NOTE: Record<HaircutSpec["topStyle"], string> = {
  uniform: "", textured: "טקסטורה, קדימה", "slick-back": "מסורק אחורה", "side-part": "שביל בצד",
  quiff: "בלורית למעלה ואחורה", "crop-fringe": "פוני קצר קדימה", "mohawk-strip": "פס באמצע",
};

export function barberPlan(spec: HaircutSpec): BarberPlan {
  if (spec.women) return womenPlan(spec.women, spec);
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

  // The order of work, in a few short lines.
  const steps: string[] = [];
  const lower = length(lowerMm);
  if (spec.sides === "same-as-top") steps.push(`מכונה ${lower} על כל הראש, נגד כיוון הצמיחה.`);
  else if (hardStep) steps.push(`מסמנים את קו ${spec.topStyle === "mohawk-strip" ? "הפס" : "המעבר"} ומורידים את הצדדים והעורף ל-${lower}. בלי טשטוש.`);
  else if (fadeHeight !== "none") steps.push(`פייד: ${lower} בתחתית, עולים מספר אחרי מספר עד ${guardFor(upperMm)}, ומטשטשים את הקווים.`);
  else steps.push(`צדדים ועורף: ${lower} בתחתית, עולים בהדרגה ל-${guardFor(upperMm)}.`);
  if (spec.sides !== "same-as-top") {
    steps.push(`למעלה: ${length(topMm)}${TOP_NOTE[spec.topStyle] ? `, ${TOP_NOTE[spec.topStyle]}` : ""}.`);
    if (!hardStep) steps.push("מחברים בין הצדדים ללמעלה במספריים על מסרק.");
  }
  steps.push(`עורף: ${napeText}. ${spec.lineUp ? "קווים חדים במכונת גימור." : "קו שיער טבעי."}`);
  if (b && b.style !== "keep") steps.push(`זקן: ${zones[zones.length - 1].value}.`);
  return { zones, fadeHeight, hardStep, notes: notes.filter((n) => !n.startsWith("קווים חדים") && !n.startsWith("קו שיער טבעי")), steps, map: true };
}
